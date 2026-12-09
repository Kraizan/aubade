import {
  Album,
  AlbumItem,
  DateEvent,
  MeetupItem,
  PartnerCheatSheet,
  PartnerFact,
  RolePreset,
  SavedLinkItem,
  WishItem,
} from '../types/app';

export const STORAGE_KEYS = {
  PROFILE: 'aubade_profile_v1',
  CHEAT_SHEET: 'aubade_cheatsheet_v1',
  DATES: 'aubade_dates_v1',
  MESSAGES: 'aubade_messages_v1',
  ALBUMS: 'aubade_albums_v1',
  ALBUM_ITEMS: 'aubade_album_items_v1',
  GIFTS: 'aubade_gifts_v1',
  DAILY_Q: 'aubade_daily_q_v1',
  SQUEEZE: 'aubade_squeeze_v1',
  PHOTO_DROP: 'aubade_photo_drop_v1',
  MEETUP_LIST: 'aubade_meetup_list_v1',
  PARTNER_FACTS: 'aubade_partner_facts_v1',
  SAVED_LINKS: 'aubade_saved_links_v1',
  WISH_LIST: 'aubade_wish_list_v1',
  PROMPT_HISTORY: 'aubade_prompt_history_v1',
} as const;

export const DEFAULT_PARTNER_FACTS: PartnerFact[] = [
  {
    id: 'pf-1',
    category: 'size',
    label: 'Shoe Size',
    value: 'UK 6',
    sourceQuote: 'My shoe size is 6 btw',
    savedAt: 'Saved by AI',
  },
  {
    id: 'pf-2',
    category: 'food',
    label: 'Favorite Drink',
    value: 'Iced vanilla oat latte (less ice)',
    sourceQuote: 'I always order iced vanilla oat latte less ice',
    savedAt: 'Saved by AI',
  },
];

export const DEFAULT_SAVED_LINKS: SavedLinkItem[] = [
  {
    id: 'sl-0',
    title: 'Late-night drive & momos',
    listName: 'When We Meet',
    itemType: 'place',
    category: 'place',
    done: false,
    createdAt: 'Saved',
  },
  {
    id: 'sl-0b',
    title: 'Try that iced oat latte spot',
    listName: 'When We Meet',
    itemType: 'place',
    category: 'place',
    done: true,
    createdAt: 'Saved',
  },
  {
    id: 'sl-1',
    title: 'Past Lives — FaceTime movie night',
    url: 'https://www.netflix.com',
    listName: 'Watch Together',
    itemType: 'watch',
    category: 'watch',
    done: false,
    createdAt: 'Saved',
  },
  {
    id: 'sl-2',
    title: 'Our late-night drive playlist',
    url: 'https://open.spotify.com',
    listName: 'Songs',
    itemType: 'song',
    category: 'song',
    done: false,
    createdAt: 'Saved',
  },
  {
    id: 'sl-3',
    title: 'Rooftop ramen spot in Bandra',
    notes: 'Go around sunset on a weekday',
    listName: 'Date Spots',
    itemType: 'place',
    category: 'place',
    done: false,
    createdAt: 'Saved',
  },
  {
    id: 'sl-4',
    title: 'Crispy chili oil noodles',
    url: 'https://cooking.nytimes.com',
    listName: 'Recipes',
    itemType: 'link',
    category: 'link',
    done: false,
    createdAt: 'Saved',
  },
  {
    id: 'sl-5',
    title: 'Severance Season 2',
    notes: 'Save episode 1 for Sunday night',
    listName: 'Watch Together',
    itemType: 'watch',
    category: 'watch',
    done: false,
    createdAt: 'Saved',
  },
  {
    id: 'sl-6',
    title: 'Tomorrow, and Tomorrow, and Tomorrow',
    notes: 'Read together on flights',
    listName: 'Books',
    itemType: 'watch',
    category: 'watch',
    done: false,
    createdAt: 'Saved',
  },
];

export const DAILY_PROMPTS = [
  "What's a small thing I did recently that made your day better?",
  'If we had 3 free hours tonight in the same room, what are we doing first?',
  'What song reminds you of us right now?',
  'What is something you’ve been overthinking that I can help carry?',
  'Pick our next mini-tradition for when we finally close the distance.',
];

export const DEFAULT_MEETUP_ITEMS: MeetupItem[] = [
  { id: 'mu-1', title: 'Watch Past Lives together', done: false, category: 'cozy', priority: true, notes: 'Blanket + popcorn', addedBy: 'partner' },
  { id: 'mu-2', title: 'Late-night drive & momos', done: false, category: 'food', addedBy: 'me' },
  { id: 'mu-3', title: 'Try that iced oat latte spot', done: true, category: 'food', addedBy: 'partner' },
];

export const DEFAULT_WISH_LIST: WishItem[] = [
  {
    id: 'w-1',
    title: 'Glossier Lip Balm (Strawberry)',
    url: 'https://www.glossier.com',
    notes: 'Pocket size',
    owner: 'partner',
    isGot: false,
    createdAt: 'Saved',
  },
  {
    id: 'w-2',
    title: 'Oversized linen shirt (Sand)',
    notes: 'Size M',
    owner: 'me',
    isGot: false,
    createdAt: 'Saved',
  },
];

export function emptyCheatSheet(): PartnerCheatSheet {
  return {
    favoriteSnacks: '',
    favoriteFlowersOrGift: '',
    coffeeOrDrinkOrder: '',
    comfortWhenStressed: '',
    sizes: '',
    currentCraving: '',
    howToCheerUp: '',
  };
}

export function defaultCheatSheet(role: RolePreset): PartnerCheatSheet {
  if (role === 'boy') {
    return {
      favoriteSnacks: 'Dark chocolate, spicy momos, iced caramel latte',
      favoriteFlowersOrGift: 'Sunflowers, handwritten notes, silver hoops',
      coffeeOrDrinkOrder: 'Iced vanilla oat latte (less ice)',
      comfortWhenStressed: 'Listen first without fixing, remind her she is doing great',
      sizes: 'Top: S · Ring: 6 · Shoe: 38',
      currentCraving: 'Strawberry cheesecake & late-night voice notes',
      howToCheerUp: 'Send a goofy voice note + plan our next movie night',
    };
  }
  return {
    favoriteSnacks: 'Loaded fries, cold coffee, peanut butter cookies',
    favoriteFlowersOrGift: 'Hoodies, sneakers, handwritten letters',
    coffeeOrDrinkOrder: 'Cold brew black or hazelnut cold coffee',
    comfortWhenStressed: 'Give him 20 mins to unwind, then hype him up',
    sizes: 'Hoodie: L · Shoe: 43',
    currentCraving: 'Biryani & playing a match together tonight',
    howToCheerUp: 'Tell him you are proud of him + send a cute selfie',
  };
}

export function defaultDates(): DateEvent[] {
  const year = new Date().getFullYear();
  return [
    {
      id: 'd-meetup',
      title: 'Next Meetup Countdown',
      dateISO: new Date(Date.now() + 11 * 86400000).toISOString().slice(0, 10),
      category: 'meetup',
      recurringYearly: false,
      notes: 'Airport pickup + coffee stop',
    },
    {
      id: 'd-anniv',
      title: 'Our Anniversary',
      dateISO: `${year}-02-14`,
      category: 'anniversary',
      recurringYearly: true,
      notes: 'Plan 14 days early!',
    },
    {
      id: 'd-gf',
      title: 'National Girlfriend Day',
      dateISO: `${year}-08-01`,
      category: 'special_day',
      recurringYearly: true,
    },
    {
      id: 'd-bf',
      title: 'National Boyfriend Day',
      dateISO: `${year}-10-03`,
      category: 'special_day',
      recurringYearly: true,
    },
    {
      id: 'd-bday',
      title: "Partner's Birthday",
      dateISO: `${year}-12-20`,
      category: 'birthday',
      recurringYearly: true,
      notes: 'Check Secret Gift Radar before ordering',
    },
  ];
}

export const DEFAULT_ALBUMS: Album[] = [
  { id: 'alb-fav', title: 'Favorites', emoji: '❤️', itemCount: 2 },
  { id: 'alb-recent', title: 'Recent', emoji: '🕒', itemCount: 2 },
];

export const DEFAULT_ALBUM_ITEMS: AlbumItem[] = [
  {
    id: 'img-1',
    albumId: 'alb-fav',
    caption: 'Sunset walk before the train back',
    takenAt: 'Nov 18',
    mimeType: 'image/jpeg',
    originalSizeMB: 4.8,
    accentColor: '#F4A261',
    isCachedLocally: true,
  },
  {
    id: 'img-2',
    albumId: 'alb-fav',
    caption: 'Late night video call screenshot (4K)',
    takenAt: 'Nov 29',
    mimeType: 'image/jpeg',
    originalSizeMB: 3.2,
    accentColor: '#6C63FF',
    isCachedLocally: true,
  },
  {
    id: 'img-3',
    albumId: 'alb-recent',
    caption: 'Rainy café coffee date',
    takenAt: 'Oct 12',
    mimeType: 'video/mp4',
    originalSizeMB: 42.5,
    accentColor: '#2A9D8F',
    isCachedLocally: false,
  },
  {
    id: 'img-4',
    albumId: 'alb-recent',
    caption: 'Hill station sunrise',
    takenAt: 'Sep 04',
    mimeType: 'image/jpeg',
    originalSizeMB: 6.1,
    accentColor: '#E76F51',
    isCachedLocally: true,
  },
];
