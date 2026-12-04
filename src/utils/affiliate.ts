// src/utils/affiliate.ts
// Leichtgewichtiges 30-Tage-Partner-/Affiliate-Tracking (?ref=... / ?partner=...) & zentrale Ökosystem-Konstanten

const REF_STORAGE_KEY = 'sonar_affiliate_ref';
const REF_EXPIRY_KEY = 'sonar_affiliate_ref_exp';
const REF_COOKIE_NAME = 'sonar_ref';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// Zentrale Ziel-Subdomains für die produktiven SONAR-Anwendungen
export const COCKPIT_APP_URL = 'https://cockpit.sonar-hub.de';
export const COCKPIT_FALLBACK_VERCEL_URL = 'https://sonar-loop.vercel.app';
export const FOERDER_APP_URL = 'https://foerder.sonar-hub.de';
export const MANAGEMENT_APP_URL = 'https://management.sonar-hub.de';

// Zentrale Betreiber- & Impressumsdaten für den Außenauftritt (analog zum SONAR Cockpit)
export const LEGAL_OPERATOR = {
  company: 'Unternehmensberatung Nicolas Luca Afritsch',
  owner: 'Nicolas Luca Afritsch',
  street: 'Am Teich 1',
  zipCity: '22941 Delingsdorf',
  country: 'Deutschland',
  email: 'mail@agenturbooster.de',
  brandName: 'SONAR Hub',
  jurisdictionCity: 'Ahrensburg',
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
    const incoming = sanitizeRefCode(
      params.get('ref') || params.get('partner') || params.get('aff')
    );

    if (incoming) {
      const expiresAt = Date.now() + THIRTY_DAYS_MS;
      window.localStorage.setItem(REF_STORAGE_KEY, incoming);
      window.localStorage.setItem(REF_EXPIRY_KEY, String(expiresAt));

      const cookieDate = new Date(expiresAt).toUTCString();
      document.cookie = `${REF_COOKIE_NAME}=${encodeURIComponent(
        incoming
      )}; expires=${cookieDate}; path=/; SameSite=Lax`;
      return incoming;
    }
  } catch (_err) {
    // Storage ggf. im Privatmodus eingeschränkt
  }

  return getActiveAffiliateRef();
}

// Gibt den aktuell gültigen Affiliate-/Empfehlungscode zurück (falls vorhanden und nicht abgelaufen)
export function getActiveAffiliateRef(): string | null {
  if (typeof window === 'undefined') return null;

  try {
    const savedRef = sanitizeRefCode(window.localStorage.getItem(REF_STORAGE_KEY));
    const savedExp = Number(window.localStorage.getItem(REF_EXPIRY_KEY) || '0');

    if (savedRef && savedExp > Date.now()) {
      return savedRef;
    }

    if (savedRef && savedExp <= Date.now()) {
      window.localStorage.removeItem(REF_STORAGE_KEY);
      window.localStorage.removeItem(REF_EXPIRY_KEY);
    }

    const match = document.cookie.match(
      new RegExp('(?:^|; )' + REF_COOKIE_NAME + '=([^;]*)')
    );
    if (match && match[1]) {
      return sanitizeRefCode(decodeURIComponent(match[1]));
    }
  } catch (_err) {
    // Fallback ignorieren
  }

  return null;
}

// Hängt einen aktiven Partner-Code sauber an ausgehende Cockpit-/Login-URLs an
export function buildCockpitAppUrl(mode?: 'login' | 'request'): string {
  const ref = getActiveAffiliateRef();
  const base = COCKPIT_APP_URL;
  const params = new URLSearchParams();
  if (mode === 'request') params.set('mode', 'request');
  if (ref) params.set('ref', ref);
  const query = params.toString();
  return query ? `${base}/?${query}` : base;
}

// Baut Ziel-URLs für alle drei produktiven Programm-Subdomains inkl. optionalem Partner-Code
export function buildSubdomainAppUrl(
  app: 'cockpit' | 'foerder' | 'management',
  mode?: 'login' | 'request'
): string {
  if (app === 'cockpit') return buildCockpitAppUrl(mode);
  const base = app === 'foerder' ? FOERDER_APP_URL : MANAGEMENT_APP_URL;
  const ref = getActiveAffiliateRef();
  return ref ? `${base}/?ref=${encodeURIComponent(ref)}` : base;
}