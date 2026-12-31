/**
 * Nocturne 2027 — Supabase REST Client (v2).
 * Uses publishable key strictly via `apikey` header on `public.ny2027_dedications`.
 * Auto-appends a 6-character random hash to every custom URL.
 */

import { composeUniqueSlug, generateShortHash } from './config.js';

const SUPABASE_URL = 'https://goegjuglstapjwcckawp.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_m2CqJ9Hb_X1DKwQqqtpFYw_IkdANL6a';

function baseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    ...extra,
  };
}

export function isValidSlug(slug) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 4 && slug.length <= 64;
}

export async function fetchDedicationBySlug(slug) {
  const clean = String(slug || '').trim().toLowerCase();
  if (!isValidSlug(clean)) return null;

  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/ny2027_read`, {
    method: 'POST',
    headers: baseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ p_slug: clean }),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error('No se pudo cargar la dedicatoria.');
  return res.json();
}

function sanitizeWishes(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((w) => String(w || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 140))
    .filter(Boolean)
    .slice(0, 10);
}

async function insertRow(body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/ny2027_create`, {
    method: 'POST',
    headers: baseHeaders({
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify({ p_card: body }),
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => null);
  return { res, data };
}

export async function createDedication(payload) {
  const slugBase = payload.slugBase || payload.recipient_name || 'para-ti';
  let slug = payload.slug && isValidSlug(payload.slug)
    ? payload.slug
    : composeUniqueSlug(slugBase, payload.hash || generateShortHash(6));

  const baseBody = {
    recipient_name: String(payload.recipient_name || '').trim().slice(0, 40),
    sender_name: String(payload.sender_name || '').trim().slice(0, 40),
    relationship: payload.relationship || 'novios',
    pre_greeting: String(payload.pre_greeting || 'Feliz Año Nuevo anticipado').trim().slice(0, 70),
    headline: String(payload.headline || 'Feliz Año Nuevo 2027').trim().slice(0, 80),
    letter_body: String(payload.letter_body || '').trim().slice(0, 2000),
    wishes: sanitizeWishes(payload.wishes),
    theme: payload.theme || 'electric',
    horizon: payload.horizon || 'citadel',
    open_now: payload.open_now === true,
  };

  let { res, data } = await insertRow({ ...baseBody, slug });

  // Automatic collision recovery: regenerate a fresh 6-char hash once if slug already exists
  if (!res.ok && (res.status === 409 || (data && data.code === '23505'))) {
    slug = composeUniqueSlug(slugBase, generateShortHash(6));
    ({ res, data } = await insertRow({ ...baseBody, slug }));
  }

  if (!res.ok) {
    throw new Error(res.status === 429 ? 'Espera unos minutos antes de crear otra carta.' : 'No se pudo guardar la dedicatoria.');
  }

  return { ...baseBody, slug: data.slug };
}

export async function sendDedicationHeart(slug) {
  const clean = String(slug || '').trim().toLowerCase();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/ny2027_add_heart`, {
    method: 'POST',
    headers: baseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ p_slug: clean }),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error('No se pudo registrar tu corazón.');
  }
  const count = await res.json();
  return typeof count === 'number' ? count : Number(count) || 0;
}
