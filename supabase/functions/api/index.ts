import { Pool } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const dbUrl = Deno.env.get("SUPABASE_DB_URL");
if (!dbUrl) {
  throw new Error("SUPABASE_DB_URL is not set");
}

const pool = new Pool(dbUrl, 3, true);

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const jwtSecret = Deno.env.get("SUPABASE_JWT_SECRET") ?? "";
const jwks = supabaseUrl
  ? createRemoteJWKSet(new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`))
  : null;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function getUserId(req: Request): Promise<string | null> {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice(7);

  if (jwtSecret) {
    try {
      const { payload } = await jwtVerify(
        token,
        new TextEncoder().encode(jwtSecret)
      );
      if (payload.sub) return payload.sub;
    } catch {
      // Fallback to JWKS
    }
  }
  if (jwks) {
    try {
      const { payload } = await jwtVerify(token, jwks);
      if (payload.sub) return payload.sub;
    } catch {
      return null;
    }
  }
  return null;
}

async function assertRoomMember(
  client: Awaited<ReturnType<typeof pool.connect>>,
  roomId: string,
  userId: string
): Promise<boolean> {
  const res = await client.queryObject`
    select 1 from public.room_members
    where room_id = ${roomId}::uuid and user_id = ${userId}::uuid
  `;
  return res.rows.length > 0;
}

type StealthEvent = "message" | "heartbeat" | "click" | "daily_prompt";

function getDiscreetPushCopy(
  event: StealthEvent,
  disguiseTheme: string,
  stealthEnabled: boolean
): { title: string; body: string } {
  if (!stealthEnabled) {
    const map: Record<StealthEvent, string> = {
      message: "New encrypted message from your partner",
      heartbeat: "Your partner sent you a heartbeat",
      click: "Your partner shared a new moment",
      daily_prompt: "Today’s couple question is ready",
    };
    return { title: "Aubade", body: map[event] };
  }
  if (disguiseTheme === "notes") {
    const map: Record<StealthEvent, string> = {
      message: "Synced 1 quick note",
      heartbeat: "Reminder updated",
      click: "Attachment saved to notebook",
      daily_prompt: "Daily note prompt ready",
    };
    return { title: "Quick Notes", body: map[event] };
  }
  if (disguiseTheme === "study") {
    const map: Record<StealthEvent, string> = {
      message: "Focus session check-in",
      heartbeat: "Break timer reminder",
      click: "Flashcard deck updated",
      daily_prompt: "Daily review question ready",
    };
    return { title: "Study Timer", body: map[event] };
  }
  const map: Record<StealthEvent, string> = {
    message: "Your daily board is ready",
    heartbeat: "New score milestone tip",
    click: "Board snapshot saved",
    daily_prompt: "Daily puzzle challenge ready",
  };
  return { title: "2048", body: map[event] };
}

async function notifyPartnerDiscreetly(
  client: Awaited<ReturnType<typeof pool.connect>>,
  roomId: string,
  senderUserId: string,
  event: StealthEvent
): Promise<void> {
  try {
    const res = await client.queryObject<{
      push_token: string | null;
      disguise_theme: string;
      parents_around: boolean;
      stealth_enabled: boolean;
    }>`
      select push_token, disguise_theme, parents_around, stealth_enabled
      from public.room_members
      where room_id = ${roomId}::uuid and user_id <> ${senderUserId}::uuid
      limit 1
    `;
    const partner = res.rows[0];
    if (!partner?.push_token || partner.parents_around) return;

    const { title, body } = getDiscreetPushCopy(
      event,
      partner.disguise_theme || "puzzle",
      Boolean(partner.stealth_enabled)
    );
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        to: partner.push_token,
        title,
        body,
        sound: "default",
        data: { event },
      }),
    });
  } catch {
    // Non-fatal push failure
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const url = new URL(req.url);
  // Strip function prefix (/functions/v1/api or /api)
  const path = url.pathname
    .replace(/^\/functions\/v1\/api/, "")
    .replace(/^\/api/, "") || "/";

  if (req.method === "GET" && path === "/health") {
    const client = await pool.connect();
    try {
      await client.queryObject`select 1`;
      return json({ ok: true, db: "postgres-direct-edge" });
    } finally {
      client.release();
    }
  }

  const userId = await getUserId(req);
  if (!userId) {
    return json({ error: "Unauthorized" }, 401);
  }

  const client = await pool.connect();
  try {
    // POST /api/rooms
    if (req.method === "POST" && path === "/rooms") {
      const { inviteCode, rolePreset, disguiseTheme, publicKey } = await req.json();
      const tx = client.createTransaction("create_room");
      await tx.begin();
      try {
        const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();
        const roomRes = await tx.queryObject<{ id: string }>`
          insert into public.couple_rooms (invite_code, invite_expires_at)
          values (${String(inviteCode).toUpperCase()}, ${expiresAt}::timestamptz)
          returning id
        `;
        const roomId = roomRes.rows[0].id;
        await tx.queryObject`
          insert into public.room_members (room_id, user_id, role_preset, public_key, disguise_theme)
          values (${roomId}::uuid, ${userId}::uuid, ${rolePreset}, ${publicKey}, ${disguiseTheme})
        `;
        await tx.commit();
        return json({ roomId, userId }, 201);
      } catch (err) {
        await tx.rollback();
        return json({ error: String(err) }, 400);
      }
    }

    // POST /api/rooms/join
    if (req.method === "POST" && path === "/rooms/join") {
      const { inviteCode, rolePreset, disguiseTheme, publicKey } = await req.json();
      const roomRes = await client.queryObject<{ id: string; is_paired: boolean }>`
        select id, is_paired from public.couple_rooms
        where invite_code = ${String(inviteCode).toUpperCase()}
          and (invite_expires_at is null or invite_expires_at > now())
      `;
      const room = roomRes.rows[0];
      if (!room || room.is_paired) {
        return json({ error: "Invalid or already used partner code" }, 404);
      }
      await client.queryObject`
        insert into public.room_members (room_id, user_id, role_preset, public_key, disguise_theme)
        values (${room.id}::uuid, ${userId}::uuid, ${rolePreset}, ${publicKey}, ${disguiseTheme})
      `;
      return json({ roomId: room.id, userId });
    }

    // Room-scoped routes: /rooms/:roomId/...
    const match = path.match(/^\/rooms\/([^/]+)(\/.*)?$/);
    if (!match) {
      return json({ error: "Not found" }, 404);
    }

    const roomId = match[1];
    const subPath = match[2] ?? "";

    if (!(await assertRoomMember(client, roomId, userId))) {
      return json({ error: "Forbidden" }, 403);
    }

    if (req.method === "GET" && subPath === "/partner-key") {
      const res = await client.queryObject<{ user_id: string; public_key: string }>`
        select user_id, public_key from public.room_members
        where room_id = ${roomId}::uuid and user_id <> ${userId}::uuid
        limit 1
      `;
      return json({ partner: res.rows[0] ?? null });
    }

    if (req.method === "POST" && subPath === "/key-envelope") {
      const { recipientUserId, encryptedRoomKey, nonce } = await req.json();
      await client.queryObject`
        insert into public.room_key_envelopes
          (room_id, sender_user_id, recipient_user_id, encrypted_room_key, nonce)
        values (${roomId}::uuid, ${userId}::uuid, ${recipientUserId}::uuid, ${encryptedRoomKey}, ${nonce})
      `;
      return json({ ok: true }, 201);
    }

    if (req.method === "GET" && subPath === "/key-envelope") {
      const res = await client.queryObject`
        select e.encrypted_room_key, e.nonce, m.public_key as sender_public_key
        from public.room_key_envelopes e
        join public.room_members m
          on m.room_id = e.room_id and m.user_id = e.sender_user_id
        where e.room_id = ${roomId}::uuid and e.recipient_user_id = ${userId}::uuid
        order by e.created_at desc
        limit 1
      `;
      return json({ envelope: res.rows[0] ?? null });
    }

    if (req.method === "GET" && subPath === "/messages") {
      const res = await client.queryObject`
        select id, sender_id, message_type, ciphertext, nonce, is_view_once, viewed_at, created_at
        from public.messages
        where room_id = ${roomId}::uuid
        order by created_at asc
        limit 100
      `;
      return json({ messages: res.rows });
    }

    if (req.method === "POST" && subPath === "/messages") {
      const { messageType, ciphertext, nonce, isViewOnce } = await req.json();
      const res = await client.queryObject`
        insert into public.messages (room_id, sender_id, message_type, ciphertext, nonce, is_view_once)
        values (${roomId}::uuid, ${userId}::uuid, ${messageType || "text"}, ${ciphertext}, ${nonce}, ${Boolean(isViewOnce)})
        returning id, created_at
      `;
      await notifyPartnerDiscreetly(client, roomId, userId, "message");
      return json(res.rows[0], 201);
    }

    const msgMatch = subPath.match(/^\/messages\/([0-9a-fA-F-]+)$/);
    if (req.method === "PATCH" && msgMatch) {
      const msgId = msgMatch[1];
      const { ciphertext, nonce, markViewed } = await req.json();
      if (markViewed) {
        await client.queryObject`
          update public.messages
          set viewed_at = coalesce(viewed_at, now())
          where id = ${msgId}::uuid and room_id = ${roomId}::uuid
        `;
      }
      if (ciphertext && nonce) {
        await client.queryObject`
          update public.messages
          set ciphertext = ${ciphertext}, nonce = ${nonce}
          where id = ${msgId}::uuid and room_id = ${roomId}::uuid
        `;
      }
      return json({ ok: true });
    }

    if (req.method === "DELETE" && msgMatch) {
      const msgId = msgMatch[1];
      await client.queryObject`
        delete from public.messages
        where id = ${msgId}::uuid and room_id = ${roomId}::uuid and sender_id = ${userId}::uuid
      `;
      return json({ ok: true });
    }

    if (req.method === "GET" && subPath === "/records") {
      const res = await client.queryObject`
        select id, owner_id, record_type, is_private_to_owner, ciphertext, nonce, updated_at
        from public.encrypted_records
        where room_id = ${roomId}::uuid
          and (is_private_to_owner = false or owner_id = ${userId}::uuid)
        order by updated_at desc
        limit 50
      `;
      return json({ records: res.rows });
    }

    if (req.method === "POST" && subPath === "/records") {
      const { recordType, isPrivateToOwner, ciphertext, nonce } = await req.json();
      const res = await client.queryObject`
        insert into public.encrypted_records (room_id, owner_id, record_type, is_private_to_owner, ciphertext, nonce)
        values (${roomId}::uuid, ${userId}::uuid, ${recordType}, ${Boolean(isPrivateToOwner)}, ${ciphertext}, ${nonce})
        returning id
      `;
      if (!isPrivateToOwner) {
        if (recordType === "squeeze") {
          await notifyPartnerDiscreetly(client, roomId, userId, "heartbeat");
        } else if (recordType === "photo_drop" || recordType === "glimpses") {
          await notifyPartnerDiscreetly(client, roomId, userId, "click");
        } else if (recordType === "daily_q" || recordType === "daily_question") {
          await notifyPartnerDiscreetly(client, roomId, userId, "daily_prompt");
        }
      }
      return json(res.rows[0], 201);
    }

    if ((req.method === "POST" || req.method === "PATCH") && subPath === "/push-token") {
      const { pushToken, clearPushToken, parentsAround, disguiseTheme, stealthEnabled } = await req.json();
      await client.queryObject`
        update public.room_members
        set
          push_token = case
            when ${Boolean(clearPushToken)} then null
            else coalesce(${pushToken ?? null}, push_token)
          end,
          parents_around = coalesce(${typeof parentsAround === "boolean" ? parentsAround : null}, parents_around),
          disguise_theme = coalesce(${disguiseTheme ?? null}, disguise_theme),
          stealth_enabled = coalesce(${typeof stealthEnabled === "boolean" ? stealthEnabled : null}, stealth_enabled)
        where room_id = ${roomId}::uuid and user_id = ${userId}::uuid
      `;
      return json({ ok: true });
    }

    if (req.method === "GET" && subPath === "/album-media") {
      const res = await client.queryObject`
        select id, album_id, uploader_id, storage_path, size_bytes, encrypted_meta, nonce, created_at
        from public.album_media
        where room_id = ${roomId}::uuid
        order by created_at desc
        limit 100
      `;
      return json({ media: res.rows });
    }

    if (req.method === "POST" && subPath === "/album-media") {
      const { albumId, storagePath, sizeBytes, encryptedMeta, nonce } = await req.json();
      // Ensure album row exists for foreign key
      await client.queryObject`
        insert into public.albums (id, room_id, created_by, encrypted_meta, nonce)
        values (${albumId}::uuid, ${roomId}::uuid, ${userId}::uuid, ${encryptedMeta}, ${nonce})
        on conflict (id) do nothing
      `;
      const res = await client.queryObject`
        insert into public.album_media (room_id, album_id, uploader_id, storage_path, size_bytes, encrypted_meta, nonce)
        values (${roomId}::uuid, ${albumId}::uuid, ${userId}::uuid, ${storagePath}, ${Number(sizeBytes || 0)}, ${encryptedMeta}, ${nonce})
        returning id, created_at
      `;
      return json(res.rows[0], 201);
    }

    if (req.method === "POST" && subPath === "/recovery-backup") {
      const { wrappedRoomKey, salt, nonce } = await req.json();
      await client.queryObject`
        insert into public.recovery_backups (user_id, room_id, wrapped_room_key, salt, nonce)
        values (${userId}::uuid, ${roomId}::uuid, ${wrappedRoomKey}, ${salt}, ${nonce})
        on conflict (user_id) do update
          set wrapped_room_key = excluded.wrapped_room_key,
              salt = excluded.salt,
              nonce = excluded.nonce,
              updated_at = now()
      `;
      return json({ ok: true }, 201);
    }

    if (req.method === "DELETE" && subPath === "") {
      await client.queryObject`
        delete from public.couple_rooms where id = ${roomId}::uuid
      `;
      return json({ ok: true });
    }

    return json({ error: "Not found" }, 404);
  } finally {
    client.release();
  }
});
