/**
 * Nocturne 2027 — Configuration, palettes (with neon tube CSS variables),
 * horizons, world cities, and hash-based private share links.
 */

export const PALETTES = {
  neon: {
    id: 'neon',
    name: 'Neón',
    wish: '#FFFFFF',
    year: '#FFCF68',
    dedication: '#5CE6FF',
    accent: '#5CE6FF',
    secondary: '#BC13FE',
    neonA: '#5271ff',
    neonB: '#bc13fe',
    promenade: '#5271ff',
    clockGlow: '#9EC5FF',
    windowWarm: '#D7E7FF',
    windowCool: '#BC13FE',
    fwPalette: [0, 3, 6, 4, 1, 5],
    wishColorIdx: [1, 0],
    yearColorIdx: [2, 0],
  },
  champagne: {
    id: 'champagne',
    name: 'Champagne',
    wish: '#FFF6EF',
    year: '#FFCF68',
    dedication: '#FFE4A8',
    accent: '#FFCF68',
    secondary: '#5CE6FF',
    neonA: '#5271ff',
    neonB: '#bc13fe',
    promenade: '#FFCF68',
    clockGlow: '#FFCF68',
    windowWarm: '#FFE1A3',
    windowCool: '#5CE6FF',
    fwPalette: [0, 1, 7, 3, 4, 2],
    wishColorIdx: [1, 0],
    yearColorIdx: [0],
  },
  aurora: {
    id: 'aurora',
    name: 'Aurora',
    wish: '#E8FBFF',
    year: '#5CE6FF',
    dedication: '#A7FFE8',
    accent: '#5CE6FF',
    secondary: '#34F5C5',
    neonA: '#0099ff',
    neonB: '#34f5c5',
    promenade: '#5CE6FF',
    clockGlow: '#7DEEFF',
    windowWarm: '#D6FAFF',
    windowCool: '#34F5C5',
    fwPalette: [3, 5, 1, 6, 0],
    wishColorIdx: [1, 3],
    yearColorIdx: [5],
  },
  ember: {
    id: 'ember',
    name: 'Ámbar',
    wish: '#FFF3E6',
    year: '#FF7A45',
    dedication: '#FFD166',
    accent: '#FF7A45',
    secondary: '#FFD166',
    neonA: '#ff4b5c',
    neonB: '#ff9a3c',
    promenade: '#FF8A3D',
    clockGlow: '#FFA25A',
    windowWarm: '#FFD18A',
    windowCool: '#FF7A45',
    fwPalette: [2, 7, 0, 4, 1],
    wishColorIdx: [1, 7],
    yearColorIdx: [2],
  },
  emerald: {
    id: 'emerald',
    name: 'Esmeralda',
    wish: '#EEFFF9',
    year: '#34F5C5',
    dedication: '#FFCF68',
    accent: '#34F5C5',
    secondary: '#FFCF68',
    neonA: '#00c99d',
    neonB: '#5271ff',
    promenade: '#34F5C5',
    clockGlow: '#52F7CE',
    windowWarm: '#FFF2C2',
    windowCool: '#34F5C5',
    fwPalette: [5, 0, 3, 1, 4],
    wishColorIdx: [1, 5],
    yearColorIdx: [0],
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

export const DEFAULT_STATE = {
  wish: 'Happy New Year',
  year: '2027',
  to: '',
  from: '',
  theme: 'neon',
  horizon: 'citadel',
  cityId: 'lima',
  isSharedEnvelope: false,
};

function sanitizeText(value, maxLen, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

export function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  const hashStr = window.location.hash.replace(/^#/, '');
  const hash = new URLSearchParams(hashStr);

  const hashTo = hash.get('to');
  const hashFrom = hash.get('from');
  const hashMsg = hash.get('m') || hash.get('wish');
  const isSharedEnvelope = Boolean(
    (hashTo && hashTo.trim()) || (hashFrom && hashFrom.trim()) || (hashMsg && hashMsg.trim())
  );

  const themeParam = hash.get('theme') || params.get('theme');
  const horizonParam = hash.get('horizon') || params.get('horizon');
  const cityParam = hash.get('city') || params.get('city');

  return {
    wish: sanitizeText(hashMsg || params.get('wish'), 44, DEFAULT_STATE.wish),
    year: sanitizeText(hash.get('year') || params.get('year'), 8, DEFAULT_STATE.year),
    to: sanitizeText(hashTo || params.get('to'), 24, DEFAULT_STATE.to),
    from: sanitizeText(hashFrom || params.get('from'), 24, DEFAULT_STATE.from),
    theme: themeParam && PALETTES[themeParam] ? themeParam : DEFAULT_STATE.theme,
    horizon: horizonParam && HORIZONS[horizonParam] ? horizonParam : DEFAULT_STATE.horizon,
    cityId: WORLD_CITIES.some((c) => c.id === cityParam) ? cityParam : DEFAULT_STATE.cityId,
    isSharedEnvelope,
  };
}

export function buildShareUrl(state) {
  const base = window.location.href.split(/[?#]/)[0];
  const q = new URLSearchParams();
  if (state.theme && state.theme !== DEFAULT_STATE.theme) q.set('theme', state.theme);
  if (state.horizon && state.horizon !== DEFAULT_STATE.horizon) q.set('horizon', state.horizon);
  if (state.cityId && state.cityId !== DEFAULT_STATE.cityId) q.set('city', state.cityId);

  const h = new URLSearchParams();
  if (state.to) h.set('to', state.to);
  if (state.from) h.set('from', state.from);
  if (state.wish && state.wish !== DEFAULT_STATE.wish) h.set('m', state.wish);
  if (state.year && state.year !== DEFAULT_STATE.year) h.set('year', state.year);
  if (!h.has('to') && !h.has('from') && !h.has('m')) {
    h.set('m', state.wish || DEFAULT_STATE.wish);
  }

  const query = q.toString();
  const hash = h.toString().replace(/\+/g, '%20');
  return `${base}${query ? `?${query}` : ''}${hash ? `#${hash}` : ''}`;
}

export function buildWhatsAppUrl(state) {
  const url = buildShareUrl(state);
  const intro = state.from
    ? `${state.from} te envió fuegos artificiales de Año Nuevo ${state.year || '2027'} 🎆`
    : `Te enviaron fuegos artificiales de Año Nuevo ${state.year || '2027'} 🎆`;
  return `https://wa.me/?text=${encodeURIComponent(`${intro} ${url}`)}`;
}

export function detectDeviceTier(width = window.innerWidth) {
  const isMobile = width < 768;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
