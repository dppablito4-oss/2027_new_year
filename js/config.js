/**
 * Nocturne 2027 — Configuration, 7 high-contrast AMOLED color themes,
 * horizons, world cities, hash router, and unique slug hash generator.
 */

export const PALETTES = {
  electric: {
    id: 'electric',
    name: 'Azul',
    wish: '#FFFFFF',
    year: '#66B2FF',
    dedication: '#5CE6FF',
    accent: '#4D94FF',
    secondary: '#5CE6FF',
    neonA: '#2563ff',
    neonB: '#5ce6ff',
    promenade: '#2563ff',
    clockGlow: '#93C5FD',
    windowWarm: '#DBEAFE',
    windowCool: '#5CE6FF',
    fwPalette: [3, 1, 0, 6, 5],
    wishColorIdx: [1, 3],
    yearColorIdx: [3, 1],
  },
  sky: {
    id: 'sky',
    name: 'Celeste',
    wish: '#F0FDFF',
    year: '#5CE6FF',
    dedication: '#A7FFE8',
    accent: '#5CE6FF',
    secondary: '#7DF9FF',
    neonA: '#00c8ff',
    neonB: '#7df9ff',
    promenade: '#00c8ff',
    clockGlow: '#A5F3FC',
    windowWarm: '#E0F7FF',
    windowCool: '#5CE6FF',
    fwPalette: [3, 5, 1, 0],
    wishColorIdx: [1, 3],
    yearColorIdx: [3],
  },
  purple: {
    id: 'purple',
    name: 'Morado',
    wish: '#FFFFFF',
    year: '#D8B4FE',
    dedication: '#C084FC',
    accent: '#C084FC',
    secondary: '#BC13FE',
    neonA: '#7c3aed',
    neonB: '#bc13fe',
    promenade: '#9333ea',
    clockGlow: '#DDD6FE',
    windowWarm: '#F3E8FF',
    windowCool: '#BC13FE',
    fwPalette: [6, 4, 1, 3, 0],
    wishColorIdx: [1, 6],
    yearColorIdx: [6],
  },
  pink: {
    id: 'pink',
    name: 'Rosado',
    wish: '#FFF5F8',
    year: '#FF85C0',
    dedication: '#FFA6D0',
    accent: '#FF6B9D',
    secondary: '#FF85C0',
    neonA: '#ff4d94',
    neonB: '#ff85c0',
    promenade: '#ff4d94',
    clockGlow: '#FBCFE8',
    windowWarm: '#FFE4EF',
    windowCool: '#FF85C0',
    fwPalette: [4, 2, 1, 0, 6],
    wishColorIdx: [1, 4],
    yearColorIdx: [4],
  },
  gold: {
    id: 'gold',
    name: 'Dorado',
    wish: '#FFF6EF',
    year: '#FFCF68',
    dedication: '#FFE4A8',
    accent: '#FFCF68',
    secondary: '#F59E0B',
    neonA: '#f59e0b',
    neonB: '#ffcf68',
    promenade: '#FFCF68',
    clockGlow: '#FFCF68',
    windowWarm: '#FFE1A3',
    windowCool: '#F59E0B',
    fwPalette: [0, 1, 7, 2],
    wishColorIdx: [1, 0],
    yearColorIdx: [0],
  },
  emerald: {
    id: 'emerald',
    name: 'Esmeralda',
    wish: '#EEFFF9',
    year: '#34F5C5',
    dedication: '#A7F3D0',
    accent: '#34F5C5',
    secondary: '#10B981',
    neonA: '#10b981',
    neonB: '#34f5c5',
    promenade: '#10b981',
    clockGlow: '#6EE7B7',
    windowWarm: '#D1FAE5',
    windowCool: '#34F5C5',
    fwPalette: [5, 0, 3, 1],
    wishColorIdx: [1, 5],
    yearColorIdx: [5],
  },
  crimson: {
    id: 'crimson',
    name: 'Rojo',
    wish: '#FFF2F4',
    year: '#FF6B81',
    dedication: '#FF99AA',
    accent: '#FF4D6D',
    secondary: '#FF5E7E',
    neonA: '#e11d48',
    neonB: '#ff5e7e',
    promenade: '#e11d48',
    clockGlow: '#FECDD3',
    windowWarm: '#FFE4E6',
    windowCool: '#FF5E7E',
    fwPalette: [2, 4, 0, 1],
    wishColorIdx: [1, 2],
    yearColorIdx: [2],
  },
};

export const HORIZONS = {
  citadel: { id: 'citadel', name: 'Ciudadela' },
  lima: { id: 'lima', name: 'Costa Verde' },
  orbital: { id: 'orbital', name: 'Orbital' },
};

export const WORLD_CITIES = [
  { id: 'sydney', name: 'Sídney', short: 'SÍDNEY', tz: 'Australia/Sydney', region: 'AU' },
  { id: 'tokyo', name: 'Tokio', short: 'TOKIO', tz: 'Asia/Tokyo', region: 'JP' },
  { id: 'paris', name: 'París', short: 'PARÍS', tz: 'Europe/Paris', region: 'FR' },
  { id: 'london', name: 'Londres', short: 'LONDRES', tz: 'Europe/London', region: 'UK' },
  { id: 'lima', name: 'Lima', short: 'LIMA', tz: 'America/Lima', region: 'PE' },
  { id: 'newyork', name: 'Nueva York', short: 'NYC', tz: 'America/New_York', region: 'US' },
  { id: 'losangeles', name: 'Los Ángeles', short: 'LA', tz: 'America/Los_Angeles', region: 'US' },
];

export const PERU_2027_ISO = '2027-01-01T05:00:00Z';

export const DEFAULT_STATE = {
  wish: 'Happy New Year',
  year: '2027',
  to: '',
  from: '',
  theme: 'electric',
  horizon: 'citadel',
  cityId: 'lima',
};

const HASH_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function generateShortHash(len = 6) {
  const arr = new Uint8Array(len);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < len; i++) {
    out += HASH_ALPHABET[arr[i] % HASH_ALPHABET.length];
  }
  return out;
}

export function cleanSlugBase(input = '') {
  return String(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 52);
}

export function composeUniqueSlug(baseInput, hash = generateShortHash(6)) {
  const base = cleanSlugBase(baseInput) || 'para-ti';
  const cleanHash = String(hash || generateShortHash(6))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8);
  const trimmedBase = base.slice(0, Math.max(2, 64 - 1 - cleanHash.length)).replace(/-+$/g, '');
  return `${trimmedBase}-${cleanHash}`;
}

function sanitizeText(value, maxLen, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

/**
 * Hash route parser:
 *  - `#/<slug>`                     -> Supabase dedication
 *  - `#/<slug>?vista=2027`          -> Force post-New-Year view (no countdown)
 *  - `#/<slug>?vista=anticipada`    -> Force anticipated view (with countdown)
 *  - `#/<slug>?abrir=1`             -> Same as `?vista=2027`
 *  - `#to=...&from=...&m=...`       -> Legacy stateless wish envelope
 *  - empty / `#/`                   -> Home giant neon countdown
 */
export function parseRoute() {
  const rawHash = window.location.hash || '';
  if (rawHash.startsWith('#/')) {
    const stripped = rawHash.slice(2);
    const [pathPart, queryPart = ''] = stripped.split('?');
    let decoded;
    try {
      decoded = decodeURIComponent(pathPart);
    } catch {
      return { type: 'invalid', slug: pathPart };
    }
    const slug = decoded.replace(/^\/+|\/+$/g, '').toLowerCase();
    if (!slug) return { type: 'home' };
    const qs = new URLSearchParams(queryPart);
    const vista = (qs.get('vista') || '').toLowerCase();
    return {
      type: 'dedication',
      slug,
      forcePost2027: vista === '2027' || qs.get('abrir') === '1' || qs.get('open') === '1',
      forceAnticipated: vista === 'anticipada',
    };
  }

  const hashParams = new URLSearchParams(rawHash.replace(/^#/, ''));
  const hasLegacy =
    (hashParams.get('to') || '').trim() ||
    (hashParams.get('from') || '').trim() ||
    (hashParams.get('m') || '').trim();

  if (hasLegacy) {
    return {
      type: 'legacy-wish',
      to: sanitizeText(hashParams.get('to'), 40, ''),
      from: sanitizeText(hashParams.get('from'), 40, ''),
      wish: sanitizeText(hashParams.get('m'), 60, DEFAULT_STATE.wish),
      year: sanitizeText(hashParams.get('year'), 8, DEFAULT_STATE.year),
    };
  }

  return { type: 'home' };
}

export function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  const themeParam = params.get('theme');
  const horizonParam = params.get('horizon');
  const cityParam = params.get('city');
  return {
    ...DEFAULT_STATE,
    theme: themeParam && PALETTES[themeParam] ? themeParam : DEFAULT_STATE.theme,
    horizon: horizonParam && HORIZONS[horizonParam] ? horizonParam : DEFAULT_STATE.horizon,
    cityId: WORLD_CITIES.some((c) => c.id === cityParam) ? cityParam : DEFAULT_STATE.cityId,
  };
}

export function buildDedicationUrl(slug, vista = '') {
  const base = `${window.location.origin}${window.location.pathname}`;
  const clean = encodeURIComponent(String(slug || '').trim().toLowerCase());
  return `${base}#/${clean}${vista ? `?vista=${encodeURIComponent(vista)}` : ''}`;
}

export function buildDedicationWhatsAppUrl(dedication, isAnticipatedOpen = false) {
  const url = buildDedicationUrl(dedication.slug);
  const recipient = dedication.recipient_name ? ` ${dedication.recipient_name}` : '';
  const msg = isAnticipatedOpen
    ? `Feliz Año Nuevo anticipado${recipient} ✨ Te dejé una cartita y unos deseos para el 2027: ${url}`
    : `¡Feliz Año Nuevo anticipado${recipient}! 🎆 Preparé una sorpresa para ti, ábrela aquí: ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function detectDeviceTier(width = window.innerWidth) {
  const isMobile = width < 768;
  // The sky and effects buffers are already rendered at CSS pixel resolution.
  const dpr = 1;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    isMobile,
    dpr,
    reducedMotion,
    maxSparks: isMobile ? 1900 : 2800,
    starCount: isMobile ? 55 : 105,
    stripHeight: isMobile ? 12 : 16,
  };
}
