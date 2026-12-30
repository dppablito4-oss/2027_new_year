/**
 * Nocturne 2027 — Minimal Supabase REST Client.
 * Uses the project's publishable key strictly via the `apikey` header.
 * Isolated exclusively to `public.ny2027_dedications` and `public.ny2027_add_heart`.
 */

const SUPABASE_URL = 'https://goegjuglstapjwcckawp.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_m2CqJ9Hb_X1DKwQqqtpFYw_IkdANL6a';

function baseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    ...extra,
  };
}

export function slugify(input = '') {
  return String(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function isValidSlug(slug) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 2 && slug.length <= 48;
}

export async function checkSlugAvailable(slug) {
  const clean = slugify(slug);
  if (!isValidSlug(clean)) return { valid: false, available: false, slug: clean };

  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/ny2027_dedications?select=slug&slug=eq.${encodeURIComponent(clean)}&limit=1`,
    { headers: baseHeaders() }
  );
  if (!res.ok) {
    throw new Error('No se pudo verificar la disponibilidad de la URL.');
  }
  const rows = await res.json();
  return {
    valid: true,
    available: Array.isArray(rows) && rows.length === 0,
    slug: clean,
  };
}

export async function fetchDedicationBySlug(slug) {
  const clean = slugify(slug);
  if (!isValidSlug(clean)) return null;

  const cols = 'slug,recipient_name,sender_name,pre_greeting,headline,letter_body,theme,horizon,unlock_at,hearts,created_at';
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/ny2027_dedications?select=${cols}&slug=eq.${encodeURIComponent(clean)}&limit=1`,
    { headers: baseHeaders() }
  );
  if (!res.ok) {
    throw new Error('No se pudo cargar la dedicatoria.');
  }
  const rows = await res.json();
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

export async function createDedication(payload) {
  const cleanSlug = slugify(payload.slug);
  if (!isValidSlug(cleanSlug)) {
    const err = new Error('La URL personalizada debe tener al menos 2 letras o números.');
    err.code = 'INVALID_SLUG';
    throw err;
  }

  const body = {
    slug: cleanSlug,
    recipient_name: String(payload.recipient_name || '').trim().slice(0, 40),
    sender_name: String(payload.sender_name || '').trim().slice(0, 40),
    pre_greeting: String(payload.pre_greeting || '¡Felices Fiestas!').trim().slice(0, 60),
    headline: String(payload.headline || 'Feliz Año Nuevo 2027').trim().slice(0, 80),
    letter_body: String(payload.letter_body || '').trim().slice(0, 1800),
    theme: payload.theme || 'neon',
    horizon: payload.horizon || 'citadel',
    unlock_at: payload.unlock_at || '2027-01-01T05:00:00Z',
  };

  const res = await fetch(`${SUPABASE_URL}/rest/v1/ny2027_dedications`, {
    method: 'POST',
    headers: baseHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    }),
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 409 || (data && data.code === '23505')) {
      const err = new Error('Esa URL personalizada ya está en uso. Prueba con otra.');
      err.code = 'SLUG_TAKEN';
      throw err;
    }
    throw new Error((data && data.message) || 'No se pudo guardar la dedicatoria.');
  }

  return Array.isArray(data) ? data[0] : data;
}

export async function sendDedicationHeart(slug) {
  const clean = slugify(slug);
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/ny2027_add_heart`, {
    method: 'POST',
    headers: baseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ p_slug: clean }),
  });
  if (!res.ok) {
    throw new Error('No se pudo registrar tu corazón.');
  }
  const count = await res.json();
  return typeof count === 'number' ? count : Number(count) || 0;
}
