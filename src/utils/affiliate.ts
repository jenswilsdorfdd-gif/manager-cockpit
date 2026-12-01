// src/utils/affiliate.ts
// Leichtgewichtiges 30-Tage-Partner-/Affiliate-Tracking (?ref=... / ?partner=...) & zentrale Ökosystem-Konstanten

const REF_STORAGE_KEY = 'sonar_affiliate_ref';
const REF_EXPIRY_KEY = 'sonar_affiliate_ref_exp';
const REF_COOKIE_NAME = 'sonar_ref';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// Zentrale Ziel-URL für das produktive SONAR Cockpit:
// Sobald der DNS-CNAME für cockpit.sonar-hub.de auf Vercel aktiv ist, hier einfach auf 'https://cockpit.sonar-hub.de' stellen
export const COCKPIT_APP_URL = 'https://cockpit.sonar-hub.de';
export const COCKPIT_FALLBACK_VERCEL_URL = 'https://sonar-loop.vercel.app';

// Zentrale Betreiber- & Impressumsdaten für den Außenauftritt (analog zum SONAR Cockpit)
export const LEGAL_OPERATOR = {
  company: 'Unternehmensberatung Nicolas Luca Afritsch',
  owner: 'Nicolas Luca Afritsch',
  street: 'Am Teich 1',
  zipCity: '22941 Delingsdorf',
  country: 'Deutschland',
  email: 'mail@agenturbooster.de',
  brandName: 'SONAR Hub'
};

function sanitizeRefCode(raw: string | null): string {
  if (!raw) return '';
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

// Liest beim Seitenaufruf ?ref= oder ?partner= aus der URL und speichert den Code 30 Tage lang
export function captureAffiliateRefFromUrl(): string | null {
  if (typeof window === 'undefined') return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const incoming = sanitizeRefCode(params.get('ref') || params.get('partner') || params.get('aff'));