import * as FileSystem from 'expo-file-system/legacy';
import { AISensitivity, ConflictAnalysis, PartnerFact } from '../types/app';

/**
 * Opt-In On-Device LLM Interface & Entitlement Bridge (Pro Feature)
 *
 * Free tier runs with zero AI overhead. When a user upgrades to Pro and
 * opts into downloading the local Small Language Model (~850 MB, e.g. via
 * llama.rn or react-native-executorch in an EAS native build), the native
 * adapter registers itself here so all E2EE messages stay 100% on-device.
 */

export const LOCAL_MODEL_FILENAME = 'aubade-slm-q4.gguf';
export const DEFAULT_MODEL_URL =
  process.env.EXPO_PUBLIC_LOCAL_AI_MODEL_URL || '';

export interface ExtractedChatInsights {
  giftHint: string | null;
  partnerFact: {
    category: PartnerFact['category'];
    label: string;
    value: string;
  } | null;
  meetupIdea: {
    title: string;
    category: 'date' | 'food' | 'trip' | 'cozy' | 'other';
  } | null;
}

export interface LocalLLMProvider {
  isReady: () => boolean;
  loadModel?: (localPath: string) => Promise<void>;
  analyzeTone: (
    text: string,
    sensitivity: AISensitivity
  ) => Promise<ConflictAnalysis>;
  extractInsights: (
    text: string,
    sender: 'me' | 'partner'
  ) => Promise<ExtractedChatInsights>;
  answerFactQuery: (
    query: string,
    facts: Pick<PartnerFact, 'label' | 'value' | 'sourceQuote'>[]
  ) => Promise<string | null>;
}

export interface EntitlementProvider {
  isProActive: () => Promise<boolean>;
  purchasePro: () => Promise<boolean>;
  restorePurchases: () => Promise<boolean>;
}

let activeProvider: LocalLLMProvider | null = null;
let activeEntitlementProvider: EntitlementProvider | null = null;

export function registerLocalLLMProvider(provider: LocalLLMProvider | null) {
  activeProvider = provider;
}

export function registerEntitlementProvider(provider: EntitlementProvider | null) {
  activeEntitlementProvider = provider;
}

export function isLocalLLMReady(): boolean {
  return Boolean(activeProvider?.isReady());
}

export function getLocalModelPath(): string {
  const dir = FileSystem.documentDirectory ?? '';
  return `${dir}${LOCAL_MODEL_FILENAME}`;
}

export async function isLocalModelDownloadedAsync(): Promise<boolean> {
  try {
    const path = getLocalModelPath();
    if (!path) return false;
    const info = await FileSystem.getInfoAsync(path);
    return info.exists;
  } catch {
    return false;
  }
}

export async function downloadLocalModelAsync(
  onProgress?: (pct: number) => void,
  modelUrl: string = DEFAULT_MODEL_URL
): Promise<{ ok: boolean; path?: string; error?: string }> {
  if (!modelUrl) {
    // No remote model URL configured in env; allow native adapter or dev preview
    onProgress?.(1);
    return { ok: true, path: getLocalModelPath() };
  }
  try {
    const dest = getLocalModelPath();
    const resumable = FileSystem.createDownloadResumable(
      modelUrl,
      dest,
      {},
      (prog) => {
        if (prog.totalBytesExpectedToWrite > 0) {
          onProgress?.(
            Math.min(1, prog.totalBytesWritten / prog.totalBytesExpectedToWrite)
          );
        }
      }
    );
    const result = await resumable.downloadAsync();
    if (!result?.uri) {
      return { ok: false, error: 'Model download did not complete.' };
    }
    if (activeProvider?.loadModel) {
      await activeProvider.loadModel(result.uri);
    }
    onProgress?.(1);
    return { ok: true, path: result.uri };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export async function deleteLocalModelAsync(): Promise<void> {
  try {
    const path = getLocalModelPath();
    if (!path) return;
    const info = await FileSystem.getInfoAsync(path);
    if (info.exists) {
      await FileSystem.deleteAsync(path, { idempotent: true });
    }
  } catch {
    // ignore
  }
}

export async function purchaseProEntitlementAsync(): Promise<{
  ok: boolean;
  message?: string;
}> {
  if (activeEntitlementProvider) {
    const ok = await activeEntitlementProvider.purchasePro();
    return { ok };
  }
  if (__DEV__) {
    return { ok: true };
  }
  return {
    ok: false,
    message: 'In-app purchases are not configured for this build yet.',
  };
}

export async function restoreProEntitlementAsync(): Promise<{
  ok: boolean;
  message?: string;
}> {
  if (activeEntitlementProvider) {
    const ok = await activeEntitlementProvider.restorePurchases();
    return { ok, message: ok ? 'Pro restored.' : 'No active Pro subscription found.' };
  }
  return {
    ok: false,
    message: 'No previous purchase found for this account.',
  };
}

export async function analyzeMessageToneAsync(
  rawText: string,
  sensitivity: AISensitivity,
  entitled: boolean
): Promise<ConflictAnalysis> {
  if (!entitled || !activeProvider?.isReady()) {
    return { shouldNudge: false, severity: 'none', reason: '', rewrites: [] };
  }
  return activeProvider.analyzeTone(rawText, sensitivity);
}

export async function extractChatInsightsAsync(
  rawText: string,
  sender: 'me' | 'partner',
  entitled: boolean
): Promise<ExtractedChatInsights> {
  if (!entitled || !activeProvider?.isReady()) {
    return { giftHint: null, partnerFact: null, meetupIdea: null };
  }
  return activeProvider.extractInsights(rawText, sender);
}

export async function answerPartnerFactQueryAsync(
  query: string,
  facts: Pick<PartnerFact, 'label' | 'value' | 'sourceQuote'>[],
  entitled: boolean
): Promise<string | null> {
  const q = query.trim().toLowerCase();
  if (!q || facts.length === 0) return null;

  if (entitled && activeProvider?.isReady()) {
    return activeProvider.answerFactQuery(query, facts);
  }

  // Free tier: simple direct substring search across saved notes (no AI)
  const hit = facts.find(
    (f) =>
      f.label.toLowerCase().includes(q) ||
      f.value.toLowerCase().includes(q) ||
      f.sourceQuote.toLowerCase().includes(q)
  );
  return hit ? `${hit.label}: ${hit.value}` : null;
}
