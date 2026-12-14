// src/utils/affiliate.ts
// Leichtgewichtiges 30-Tage-Partner-/Affiliate-Tracking (?ref=... / ?partner=...)
// inkl. Subdomain-übergreifendem .sonar-hub.de-First-Party-Cookie & zentralen Betreiber-Stammdaten (Stand: 14.12.2026, v1.0)

const REF_STORAGE_KEY = 'sonar_affiliate_ref';
const REF_PARTNER_STORAGE_KEY = 'sonar_partner_ref';
const REF_EXPIRY_KEY = 'sonar_affiliate_ref_exp';
const REF_COOKIE_NAME = 'sonar_ref';
const REF_PARTNER_COOKIE_NAME = 'sonar_partner_ref';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// Zentrale Ziel-Subdomains für die produktiven SONAR-Anwendungen
export const COCKPIT_APP_URL = 'https://cockpit.sonar-hub.de';
export const COCKPIT_FALLBACK_VERCEL_URL = 'https://sonar-loop.vercel.app';
export const FOERDER_APP_URL = 'https://foerder.sonar-hub.de';
export const MANAGEMENT_APP_URL = 'https://management.sonar-hub.de';

// Verbindliche Betreiber- & Impressumsdaten für den Außenauftritt (Master-Impressum § 5 DDG v1.0, Stand 14.12.2026, ohne USt-IdNr.)
export const LEGAL_OPERATOR = {
  company: 'Unternehmensberatung Nicolas Luca Afritsch',
  owner: 'Nicolas Luca Afritsch',
  legalFormNote: 'Einzelunternehmen',
  street: 'Am Teich 1',
  zipCity: '22941 Delingsdorf',
  country: 'Deutschland',
  email: 'mail@agenturbooster.de',
  phone: '+49 176 81559491',
  website: 'https://sonar-hub.de',
  bafaId: '225965',
  brandName: 'SONAR Hub',
  jurisdictionCity: 'Ahrensburg',
} as const;

function sanitizeRefCode(raw: string | null): string {
  if (!raw) return '';
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function readCookieValue(cookieName: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(
    new RegExp('(?:^|; )' + cookieName + '=([^;]*)')
  );
  if (match && match[1]) {
    return sanitizeRefCode(decodeURIComponent(match[1]));
  }
  return '';
}

function writePartnerCookies(code: string, expiresAt: number): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const encoded = encodeURIComponent(code);
  const cookieDate = new Date(expiresAt).toUTCString();
  const host = window.location.hostname.toLowerCase();
  const isSecure = window.location.protocol === 'https:';
  const secureFlag = isSecure ? '; Secure' : '';

  // Host-Cookie (funktioniert auch lokal / in StackBlitz / auf Vercel-Previews)
  document.cookie = `${REF_COOKIE_NAME}=${encoded}; expires=${cookieDate}; path=/; SameSite=Lax${secureFlag}`;
  document.cookie = `${REF_PARTNER_COOKIE_NAME}=${encoded}; expires=${cookieDate}; path=/; SameSite=Lax${secureFlag}`;

  // Subdomain-übergreifendes First-Party-Cookie für sonar-hub.de -> cockpit., foerder., management.sonar-hub.de
  if (host === 'sonar-hub.de' || host.endsWith('.sonar-hub.de')) {
    document.cookie = `${REF_COOKIE_NAME}=${encoded}; expires=${cookieDate}; domain=.sonar-hub.de; path=/; SameSite=Lax; Secure`;
    document.cookie = `${REF_PARTNER_COOKIE_NAME}=${encoded}; expires=${cookieDate}; domain=.sonar-hub.de; path=/; SameSite=Lax; Secure`;
  }
}

// Liest beim Seitenaufruf ?ref=, ?partner= oder ?aff= aus der URL und speichert den Code 30 Tage lang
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
      window.localStorage.setItem(REF_PARTNER_STORAGE_KEY, incoming);
      window.localStorage.setItem(REF_EXPIRY_KEY, String(expiresAt));
      writePartnerCookies(incoming, expiresAt);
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
    const savedRef = sanitizeRefCode(
      window.localStorage.getItem(REF_STORAGE_KEY) ||
        window.localStorage.getItem(REF_PARTNER_STORAGE_KEY)
    );
    const savedExp = Number(window.localStorage.getItem(REF_EXPIRY_KEY) || '0');

    if (savedRef && (savedExp === 0 || savedExp > Date.now())) {
      return savedRef;
    }

    if (savedRef && savedExp > 0 && savedExp <= Date.now()) {
      window.localStorage.removeItem(REF_STORAGE_KEY);
      window.localStorage.removeItem(REF_PARTNER_STORAGE_KEY);
      window.localStorage.removeItem(REF_EXPIRY_KEY);
    }

    const cookieRef =
      readCookieValue(REF_COOKIE_NAME) || readCookieValue(REF_PARTNER_COOKIE_NAME);
    if (cookieRef) {
      return cookieRef;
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
