export const NEIGHBOURHOOD_PRESETS = [
  {
    id: 'rv-coliving-pg',
    label: 'RV Coliving PG · Mailsandra',
    apartmentDefault: 'Room 204 · RV Coliving PG',
    neighbourhoodName: 'Mailsandra, Bengaluru',
    latitude: 12.923365,
    longitude: 77.501078,
    hint: 'RV Coliving PG, Mailsandra',
  },
  {
    id: 'rv-block-b',
    label: 'Block B · Global City Rd, Mailsandra',
    apartmentDefault: 'Block B 112 · Global City Rd',
    neighbourhoodName: 'Mailsandra, Bengaluru',
    latitude: 12.922820,
    longitude: 77.501750,
    hint: '95 m from RV Coliving PG',
  },
  {
    id: 'mailsandra-enclave',
    label: 'Mailsandra Enclave',
    apartmentDefault: 'Flat 401 · Mailsandra Enclave',
    neighbourhoodName: 'Mailsandra, Bengaluru',
    latitude: 12.924450,
    longitude: 77.499850,
    hint: '180 m from RV Coliving PG',
  },
  {
    id: 'pattanagere-metro',
    label: 'Near Pattanagere Metro Gate',
    apartmentDefault: 'Near Pattanagere Metro Gate',
    neighbourhoodName: 'Pattanagere, Bengaluru',
    latitude: 12.927800,
    longitude: 77.504200,
    hint: '600 m away (outside 300 m circle)',
  },
];

export const DEMO_RESIDENTS = [
  {
    name: 'Ananya Sharma',
    email: 'ananya.rvpg@padosi.local',
    apartment: 'Room 204 · RV Coliving PG',
    badge: 'RV Coliving PG',
  },
  {
    name: 'Rohan Kulkarni',
    email: 'rohan.rvpg@padosi.local',
    apartment: 'Room 308 · RV Coliving PG',
    badge: '10 m away',
  },
  {
    name: 'Meera Nair',
    email: 'meera.rvpg@padosi.local',
    apartment: 'Block B 112 · Mailsandra',
    badge: '95 m away',
  },
  {
    name: 'Kabir Verma',
    email: 'kabir.rvpg@padosi.local',
    apartment: 'Flat 401 · Mailsandra Enclave',
    badge: '180 m away',
  },
];

export const QUICK_ADD_STAPLES = [
  { itemName: 'Nandini Toned Milk (1 L)', unitPrice: 54, notes: 'Blue pack' },
  { itemName: 'Maggi Masala 4-Pack', unitPrice: 56, notes: '' },
  { itemName: 'Whole Wheat Bread', unitPrice: 48, notes: '' },
  { itemName: 'Farm Eggs (6 pcs)', unitPrice: 58, notes: '' },
  { itemName: 'Amul Masti Curd (400 g)', unitPrice: 35, notes: '' },
  { itemName: 'Malai Paneer (200 g)', unitPrice: 92, notes: '' },
  { itemName: 'Robusta Bananas (6 pcs)', unitPrice: 45, notes: 'Semi-ripe' },
  { itemName: 'Nescafe Iced Coffee', unitPrice: 45, notes: 'Chilled' },
];

export const PLATFORM_STYLES = {
  BLINKIT: {
    name: 'Blinkit',
    short: 'B',
    badgeBg: 'bg-yellow-100 text-yellow-950 border-yellow-300',
    dot: 'bg-yellow-500',
    accent: '#EAB308',
  },
  ZEPTO: {
    name: 'Zepto',
    short: 'Z',
    badgeBg: 'bg-purple-100 text-purple-950 border-purple-200',
    dot: 'bg-purple-600',
    accent: '#7C3AED',
  },
  INSTAMART: {
    name: 'Swiggy Instamart',
    short: 'SI',
    badgeBg: 'bg-orange-100 text-orange-950 border-orange-200',
    dot: 'bg-orange-500',
    accent: '#EA580C',
  },
  BIGBASKET_NOW: {
    name: 'BigBasket Now',
    short: 'BB',
    badgeBg: 'bg-amber-100 text-amber-950 border-amber-300',
    dot: 'bg-amber-600',
    accent: '#D97706',
  },
};

export const STATUS_META = {
  OPEN: {
    label: 'Taking requests',
    pill: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  THRESHOLD_MET: {
    label: 'Free delivery unlocked!',
    pill: 'bg-yellow-300 text-stone-950 border-yellow-400',
  },
  LOCKED: {
    label: 'Bag locked',
    pill: 'bg-stone-100 text-stone-700 border-stone-200',
  },
  ORDERED: {
    label: 'Order placed',
    pill: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  DELIVERED: {
    label: 'Ready for pickup',
    pill: 'bg-yellow-200 text-stone-950 border-yellow-400',
  },
  EXPIRED: {
    label: "Time's up",
    pill: 'bg-stone-100 text-stone-500 border-stone-200',
  },
  CANCELLED: {
    label: 'Cancelled',
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const ITEM_HOST_STATUS_META = {
  REQUESTED: {
    label: 'Asked host to add',
    pill: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  ADDED_BY_HOST: {
    label: 'Added by host',
    pill: 'bg-yellow-300 text-stone-950 border-yellow-400',
  },
  UNAVAILABLE: {
    label: 'Unavailable',
    pill: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};

export const RADIUS_OPTIONS = [10, 50, 150, 250, 300, 500];
