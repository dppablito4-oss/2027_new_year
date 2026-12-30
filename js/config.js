/**
 * Nocturne 2027 — Configuration, palettes, horizons, world cities & URL state.
 */

export const PALETTES = {
  champagne: {
    id: 'champagne',
    name: 'Champagne',
    wish: '#FFF6EF',
    year: '#FFCF68',
    dedication: '#FFE4A8',
    accent: '#FFCF68',
    secondary: '#5CE6FF',
    sparks: ['#FFCF68', '#FFF6EF', '#FFE099', '#FF9F4A', '#5CE6FF', '#C4A5FF'],
    promenade: '#FFCF68',
    clockGlow: '#FFCF68',
    windowWarm: '#FFE1A3',
    windowCool: '#5CE6FF',
  },
  aurora: {
    id: 'aurora',
    name: 'Aurora',
    wish: '#E8FBFF',
    year: '#5CE6FF',
    dedication: '#A7FFE8',
    accent: '#5CE6FF',
    secondary: '#34F5C5',
    sparks: ['#5CE6FF', '#34F5C5', '#FFF6EF', '#7AA7FF', '#A7FFE8'],
    promenade: '#5CE6FF',
    clockGlow: '#7DEEFF',
    windowWarm: '#D6FAFF',
    windowCool: '#34F5C5',
  },
  ember: {
    id: 'ember',
    name: 'Ámbar',
    wish: '#FFF3E6',
    year: '#FF7A45',
    dedication: '#FFD166',
    accent: '#FF7A45',
    secondary: '#FFD166',
    sparks: ['#FF5E62', '#FFCF68', '#FF9966', '#FFF6EF', '#FFD166'],
    promenade: '#FF8A3D',
    clockGlow: '#FFA25A',
    windowWarm: '#FFD18A',
    windowCool: '#FF7A45',
  },
  emerald: {
    id: 'emerald',
    name: 'Esmeralda',
    wish: '#EEFFF9',
    year: '#34F5C5',
    dedication: '#FFCF68',
    accent: '#34F5C5',
    secondary: '#FFCF68',
    sparks: ['#34F5C5', '#FFCF68', '#5CE6FF', '#FFF6EF', '#7BFFB2'],
    promenade: '#34F5C5',
    clockGlow: '#52F7CE',
    windowWarm: '#FFF2C2',
    windowCool: '#34F5C5',
  },
  prism: {
    id: 'prism',
    name: 'Prisma',
    wish: '#FFF6EF',
    year: '#FFCF68',
    dedication: '#5CE6FF',
    accent: '#FFCF68',
    secondary: '#FF6B9D',
    sparks: ['#FFCF68', '#5CE6FF', '#FF6B9D', '#34F5C5', '#FFA94D', '#FFF6EF'],
    promenade: '#FFCF68',
    clockGlow: '#FFE199',
    windowWarm: '#FFE3B0',
    windowCool: '#5CE6FF',
  },
};

export const HORIZONS = {
  citadel: {
    id: 'citadel',
    name: 'Ciudadela',
    short: 'Torre Reloj',
  },
  lima: {
    id: 'lima',
    name: 'Costa Verde',
    short: 'Lima',
  },
  orbital: {
    id: 'orbital',
    name: 'Orbital',
    short: 'Anillo 2027',
  },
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
  theme: 'champagne',
  horizon: 'citadel',
  cityId: 'lima',
};

function sanitizeText(value, maxLen, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

export function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  const themeParam = params.get('theme');
  const horizonParam = params.get('horizon');
  const cityParam = params.get('city');

  return {
    wish: sanitizeText(params.get('wish'), 28, DEFAULT_STATE.wish),
    year: sanitizeText(params.get('year'), 8, DEFAULT_STATE.year),
    to: sanitizeText(params.get('to'), 26, DEFAULT_STATE.to),
    theme: themeParam && PALETTES[themeParam] ? themeParam : DEFAULT_STATE.theme,
    horizon: horizonParam && HORIZONS[horizonParam] ? horizonParam : DEFAULT_STATE.horizon,
    cityId: WORLD_CITIES.some((c) => c.id === cityParam) ? cityParam : DEFAULT_STATE.cityId,
  };
}

export function buildShareUrl(state) {
  const url = new URL(window.location.href);
  url.search = '';
  if (state.wish && state.wish !== DEFAULT_STATE.wish) url.searchParams.set('wish', state.wish);
  if (state.year && state.year !== DEFAULT_STATE.year) url.searchParams.set('year', state.year);
  if (state.to) url.searchParams.set('to', state.to);
  if (state.theme && state.theme !== DEFAULT_STATE.theme) url.searchParams.set('theme', state.theme);
  if (state.horizon && state.horizon !== DEFAULT_STATE.horizon) url.searchParams.set('horizon', state.horizon);
  if (state.cityId && state.cityId !== DEFAULT_STATE.cityId) url.searchParams.set('city', state.cityId);
  return url.toString();
}

export function detectDeviceTier(width = window.innerWidth) {
  const isMobile = width < 768;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    isMobile,
    dpr,
    reducedMotion,
    maxParticles: isMobile ? 2000 : 3800,
    textStride: isMobile ? 2 : 3,
    textMaxParticles: isMobile ? 2100 : 3200,
    stripHeight: isMobile ? 4 : 3,
    starCount: isMobile ? 55 : 105,
  };
}
