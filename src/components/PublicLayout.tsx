// src/components/PublicLayout.tsx
// Zentrales Layout für sonar-hub.de:
// - Unterseiten-Navigation oben & im oberen Footer + Anfrage-Sprung auf #zugang-anfragen
// - Stufe 3.4: Dediziertes Grün + SONAR-Orange (#C2410C) Farbschema exklusiv für /foerdercockpit (alle anderen Seiten bleiben unverändert)
// - BFSG / BITV 2.0 / WCAG 2.1 AA Barrierefreiheits-Leiste (Schriftgröße 100/112/125%, Hochkontrast, Link-Unterstreichung, Bewegungs-Stopp)
// - Direkter Sprunglink zum Hauptinhalt (Skip-Link) & durchgängige :focus-visible Tastatur-Fokusringe
// - Stufe 6.6e: Offene, freistehende eigene SONAR Trust- & Qualitäts-Siegel (SONAR EIGENSTANDARD, § 5 UWG konform – 1-zeiliger Titel, exakt 3 Faktenzeilen, volle Höhe, keine Doppellinien)
// - Subdomain-Logins dezent ganz unten neben dem Copyright

import {
  useState,
  useEffect,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { supabase } from '../supabase';
import {
  buildSubdomainAppUrl,
  getActiveAffiliateRef,
  LEGAL_OPERATOR,
} from '../utils/affiliate';

export type PublicRoute =
  | 'home'
  | 'cockpit'
  | 'foerdercockpit'
  | 'managercockpit'
  | 'impressum'
  | 'datenschutz'
  | 'rechtliches'
  | 'barrierefreiheit'
  | 'management';

export type InquiryArea = 'cockpit' | 'foerdercockpit' | 'managercockpit';

type FontScaleOption = '100' | '112' | '125';

const A11Y_KEYS = {
  fontScale: 'sonar_a11y_font_scale',
  highContrast: 'sonar_a11y_high_contrast',
  underlineLinks: 'sonar_a11y_underline_links',
  reduceMotion: 'sonar_a11y_reduce_motion',
} as const;

export const SONAR_PALETTE = {
  navy: '#0B1329',
  navyMid: '#1E293B',
  sky: '#00E5FF',
  skySoft: '#E0F7FF',
  skyBorder: '#38BDF8',
  ochre: '#C2410C',
  ochreHover: '#9A3412',
  ochreSoft: '#FFF7ED',
  ochreBorder: '#FDBA74',
  surface: '#F8FAFC',
  card: '#FFFFFF',
  line: '#CBD5E1',
} as const;

// Stufe 3.4: Exklusives Farbschema für sonar-hub.de/foerdercockpit (Grün der 06:30-Uhr-Technik-Checkmail + SONAR-Orange #C2410C)
export const FOERDER_PALETTE = {
  greenDark: '#064E3B',
  greenPrimary: '#15803D',
  greenText: '#14532D',
  greenMid: '#1E3A2F',
  greenSignal: '#16A34A',
  greenSoft: '#ECFDF5',
  greenBorder: '#86EFAC',
  greenSurface: '#F3FBF6',
  greenLine: '#BBF7D0',
  ochre: '#C2410C',
  ochreHover: '#9A3412',
  ochreSoft: '#FFF7ED',
  ochreBorder: '#FDBA74',
  card: '#FFFFFF',
} as const;

const ROUTE_HREFS: Record<PublicRoute, string> = {
  home: '/',
  cockpit: '/cockpit',
  foerdercockpit: '/foerdercockpit',
  managercockpit: '/managercockpit',
  impressum: '/impressum',
  datenschutz: '/datenschutz',
  rechtliches: '/rechtliches',
  barrierefreiheit: '/barrierefreiheit',
  management: '/management',
};

const PUBLIC_THEME_CSS = `
  .sh-root {
    min-height: 100vh;
    background-color: #F8FAFC;
    color: #0B1329;
    color-scheme: light;
    font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    line-height: 1.55;
    display: flex;
    flex-direction: column;
    overflow-x: clip;
  }
  .sh-root *, .sh-root *::before, .sh-root *::after {
    box-sizing: border-box;
  }
  .sh-root h1, .sh-root h2, .sh-root h3, .sh-root h4, .sh-root p {
    margin: 0;
    color: #0B1329;
    letter-spacing: -0.02em;
  }

  /* WCAG 2.4.1 Skip-Link (erscheint sofort bei Tab-Fokus am oberen Bildschirmrand) */
  .sh-skip-link {
    position: fixed;
    top: -120px;
    left: 16px;
    z-index: 999;
    background-color: #0B1329;
    color: #FFFFFF !important;
    padding: 12px 18px;
    border-radius: 10px;
    border: 2px solid #00E5FF;
    font-size: 14.5px;
    font-weight: 800;
    text-decoration: none;
    box-shadow: 0 10px 25px rgba(11, 19, 41, 0.35);
    transition: top 0.15s ease;
  }
  .sh-skip-link:focus,
  .sh-skip-link:focus-visible {
    top: 12px;
    outline: 3px solid #C2410C;
    outline-offset: 2px;
  }

  /* Durchgängig sichtbare Tastatur-Fokusringe nach WCAG 2.4.7 / 2.4.11 */
  .sh-root a:focus-visible,
  .sh-root button:focus-visible,
  .sh-root input:focus-visible,
  .sh-root select:focus-visible,
  .sh-root textarea:focus-visible,
  .sh-root [tabindex]:focus-visible {
    outline: 3px solid #0B1329;
    outline-offset: 3px;
  }
  .sh-btn-primary:focus-visible {
    outline: 3px solid #0B1329;
    outline-offset: 3px;
    box-shadow: 0 0 0 2px #FFFFFF, 0 0 0 5px #0B1329;
  }

  .sh-container {
    width: 100%;
    max-width: 1160px;
    margin: 0 auto;
    padding: 0 20px;
  }
  .sh-header {
    position: sticky;
    top: 0;
    z-index: 40;
    background-color: #FFFFFF;
    border-bottom: 1px solid #CBD5E1;
  }
  .sh-header-inner {
    min-height: 72px;
    padding-top: 12px;
    padding-bottom: 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }
  .sh-brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    background: none;
    border: none;
    padding: 4px 2px;
    border-radius: 6px;
    cursor: pointer;
    color: #0B1329;
    font-size: 20px;
    font-weight: 800;
    letter-spacing: 0.02em;
    text-decoration: none;
  }
  .sh-nav {
    display: flex;
    align-items: center;
    gap: 20px;
    flex-wrap: wrap;
  }
  .sh-nav-link {
    background: none;
    border: none;
    border-bottom: 2px solid transparent;
    padding: 6px 2px;
    cursor: pointer;
    font-size: 14.5px;
    font-weight: 700;
    color: #0B1329;
    text-decoration: none;
    transition: color 0.15s ease, border-color 0.15s ease;
  }
  .sh-nav-link:hover {
    color: #C2410C;
  }
  .sh-nav-link-active {
    color: #C2410C;
    border-bottom-color: #C2410C;
  }
  .sh-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 46px;
    padding: 0 22px;
    background-color: #C2410C;
    color: #FFFFFF;
    border: none;
    border-radius: 10px;
    font-size: 15px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
    transition: background-color 0.15s ease;
    text-align: center;
  }
  .sh-btn-primary:hover {
    background-color: #9A3412;
  }
  .sh-btn-primary:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
  .sh-btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 46px;
    padding: 0 20px;
    background-color: #E0F7FF;
    color: #0B1329;
    border: 1px solid #38BDF8;
    border-radius: 10px;
    font-size: 15px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
    transition: background-color 0.15s ease;
    text-align: center;
  }
  .sh-btn-secondary:hover {
    background-color: #BAE6FD;
  }
  .sh-btn-outline {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 42px;
    padding: 0 16px;
    background-color: #FFFFFF;
    color: #0B1329;
    border: 1px solid #CBD5E1;
    border-radius: 9px;
    font-size: 13.5px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
  }
  .sh-btn-outline:hover {
    border-color: #0B1329;
  }
  .sh-a11y-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 42px;
    padding: 0 13px;
    background-color: #F8FAFC;
    color: #0B1329;
    border: 1px solid #94A3B8;
    border-radius: 9px;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    transition: border-color 0.15s ease, background-color 0.15s ease;
  }
  .sh-a11y-toggle:hover {
    border-color: #0B1329;
    background-color: #FFFFFF;
  }
  .sh-a11y-toggle-active {
    border: 2px solid #0B1329;
    background-color: #E0F7FF;
  }
  .sh-a11y-bar {
    background-color: #F8FAFC;
    border-top: 1px solid #CBD5E1;
    padding: 12px 0;
  }
  .sh-a11y-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 36px;
    padding: 4px 12px;
    border-radius: 8px;
    border: 1px solid #94A3B8;
    background-color: #FFFFFF;
    color: #0B1329;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }
  .sh-a11y-chip[aria-pressed="true"] {
    background-color: #0B1329;
    color: #FFFFFF;
    border-color: #0B1329;
  }
  .sh-card {
    background-color: #FFFFFF;
    border: 1px solid #CBD5E1;
    border-radius: 16px;
    padding: 28px;
  }
  .sh-badge-sky {
    display: inline-block;
    background-color: #E0F7FF;
    border: 1px solid #38BDF8;
    color: #0B1329;
    font-size: 12.5px;
    font-weight: 800;
    padding: 5px 12px;
    border-radius: 999px;
  }
  .sh-badge-ochre {
    display: inline-block;
    background-color: #FFF7ED;
    border: 1px solid #FDBA74;
    color: #C2410C;
    font-size: 12.5px;
    font-weight: 800;
    padding: 5px 12px;
    border-radius: 8px;
  }
  .sh-grid-2 {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 22px;
  }
  .sh-grid-3 {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
    gap: 20px;
    align-items: stretch;
  }

  /* --- STUFE 6.6e: OFFENE, FREISTEHENDE SONAR SIEGEL (KEINE DOPPELLINIE, EXAKT 1 TITEL- & 3 FAKTENZEILEN) --- */
  .sh-trust-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    padding-top: 4px;
    border-top: none;
  }
  .sh-trust-grid-compact {
    gap: 16px;
    padding-top: 2px;
  }
  @media (max-width: 1120px) {
    .sh-trust-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px 24px;
    }
    .sh-trust-grid-compact {
      gap: 16px 20px;
    }
  }
  @media (max-width: 560px) {
    .sh-trust-grid,
    .sh-trust-grid-compact {
      grid-template-columns: 1fr;
      gap: 16px;
    }
  }
  .sh-trust-seal {
    display: flex;
    align-items: stretch;
    gap: 10px;
    padding: 2px 0;
    background: transparent;
    border: none;
  }
  .sh-trust-seal-compact {
    gap: 10px;
  }
  .sh-trust-emblem {
    position: relative;
    width: 56px;
    flex-shrink: 0;
    color: #0B1329;
  }
  .sh-trust-seal-compact .sh-trust-emblem {
    width: 54px;
  }
  .sh-trust-emblem svg {
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: 0;
    right: 0;
    width: 100%;
    height: calc(100% - 6px);
    display: block;
  }
  .sh-trust-body {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
  }
  .sh-trust-kicker {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 9.5px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #C2410C;
    line-height: 1.2;
    margin-bottom: 3px;
    white-space: nowrap;
  }
  .sh-trust-kicker-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background-color: #C2410C;
    flex-shrink: 0;
  }
  .sh-trust-title {
    font-size: 13px;
    font-weight: 800;
    line-height: 1.25;
    letter-spacing: -0.02em;
    margin-bottom: 3px;
    white-space: nowrap;
  }
  .sh-trust-seal-compact .sh-trust-title {
    font-size: 12.5px;
    margin-bottom: 3px;
  }
  .sh-trust-facts {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 1px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.38;
  }
  .sh-trust-facts li {
    white-space: nowrap;
  }
  .sh-trust-seal-compact .sh-trust-facts {
    font-size: 11px;
    line-height: 1.35;
  }
  @media (max-width: 560px) {
    .sh-trust-kicker,
    .sh-trust-title,
    .sh-trust-facts li {
      white-space: normal;
    }
  }

  .sh-input, .sh-select {
    width: 100%;
    height: 44px;
    padding: 0 13px;
    border-radius: 9px;
    border: 1px solid #64748B;
    background-color: #F8FAFC;
    color: #0B1329;
    font-size: 14.5px;
    font-weight: 600;
  }
  .sh-input::placeholder {
    color: #334155;
    opacity: 0.85;
  }
  .sh-input:focus, .sh-select:focus {
    border-color: #0B1329;
    background-color: #FFFFFF;
  }
  .sh-slider {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 8px;
    border-radius: 999px;
    background: #CBD5E1;
    box-shadow: none;
    cursor: pointer;
  }
  .sh-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #C2410C;
    border: 2px solid #FFFFFF;
    box-shadow: 0 0 0 1px #0B1329;
    cursor: pointer;
  }
  .sh-slider::-moz-range-thumb {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #C2410C;
    border: 2px solid #FFFFFF;
    box-shadow: 0 0 0 1px #0B1329;
    cursor: pointer;
  }
  .sh-footer {
    margin-top: auto;
    background-color: #FFFFFF;
    border-top: 1px solid #CBD5E1;
    padding: 28px 0;
  }
  .sh-login-link {
    color: #0B1329;
    font-weight: 700;
    font-size: 12.5px;
    text-decoration: none;
  }
  .sh-login-link:hover {
    color: #C2410C;
    text-decoration: underline;
  }

  /* --- STUFE 3.4: EXKLUSIVES GRÜN + SONAR-ORANGE (#C2410C) FARBSCHEMA FÜR /foerdercockpit --- */
  .sh-theme-foerder {
    background-color: #F3FBF6;
    color: #064E3B;
  }
  .sh-theme-foerder h1,
  .sh-theme-foerder h2,
  .sh-theme-foerder h3,
  .sh-theme-foerder h4,
  .sh-theme-foerder p {
    color: #064E3B;
  }
  .sh-theme-foerder .sh-skip-link {
    background-color: #064E3B;
    border-color: #86EFAC;
  }
  .sh-theme-foerder a:focus-visible,
  .sh-theme-foerder button:focus-visible,
  .sh-theme-foerder input:focus-visible,
  .sh-theme-foerder select:focus-visible,
  .sh-theme-foerder textarea:focus-visible,
  .sh-theme-foerder [tabindex]:focus-visible {
    outline: 3px solid #064E3B;
    outline-offset: 3px;
  }
  .sh-theme-foerder .sh-btn-primary:focus-visible {
    outline: 3px solid #064E3B;
    box-shadow: 0 0 0 2px #FFFFFF, 0 0 0 5px #064E3B;
  }
  .sh-theme-foerder .sh-header {
    background-color: #FFFFFF;
    border-bottom: 2px solid #86EFAC;
  }
  .sh-theme-foerder .sh-brand {
    color: #064E3B;
  }
  .sh-theme-foerder .sh-nav-link {
    color: #064E3B;
  }
  .sh-theme-foerder .sh-nav-link:hover {
    color: #C2410C;
  }
  .sh-theme-foerder .sh-nav-link-active {
    color: #C2410C;
    border-bottom-color: #C2410C;
  }
  .sh-theme-foerder .sh-card {
    background-color: #FFFFFF;
    border-color: #BBF7D0;
  }
  .sh-theme-foerder .sh-badge-sky {
    background-color: #ECFDF5;
    border-color: #86EFAC;
    color: #14532D;
  }
  .sh-theme-foerder .sh-btn-secondary {
    background-color: #ECFDF5;
    color: #14532D;
    border-color: #16A34A;
  }
  .sh-theme-foerder .sh-btn-secondary:hover {
    background-color: #DCFCE7;
  }
  .sh-theme-foerder .sh-btn-outline {
    color: #064E3B;
    border-color: #86EFAC;
  }
  .sh-theme-foerder .sh-btn-outline:hover {
    border-color: #064E3B;
    background-color: #ECFDF5;
  }
  .sh-theme-foerder .sh-a11y-toggle {
    background-color: #F3FBF6;
    color: #064E3B;
    border-color: #86EFAC;
  }
  .sh-theme-foerder .sh-a11y-toggle:hover {
    border-color: #064E3B;
    background-color: #FFFFFF;
  }
  .sh-theme-foerder .sh-a11y-toggle-active {
    border: 2px solid #064E3B;
    background-color: #ECFDF5;
  }
  .sh-theme-foerder .sh-a11y-bar {
    background-color: #F3FBF6;
    border-top-color: #BBF7D0;
  }
  .sh-theme-foerder .sh-a11y-chip {
    border-color: #86EFAC;
    color: #064E3B;
  }
  .sh-theme-foerder .sh-a11y-chip[aria-pressed="true"] {
    background-color: #064E3B;
    color: #FFFFFF;
    border-color: #064E3B;
  }
  .sh-theme-foerder .sh-trust-emblem {
    color: #15803D;
  }
  .sh-theme-foerder .sh-input,
  .sh-theme-foerder .sh-select {
    border-color: #15803D;
    background-color: #F3FBF6;
    color: #064E3B;
  }
  .sh-theme-foerder .sh-input::placeholder {
    color: #1E3A2F;
    opacity: 0.78;
  }
  .sh-theme-foerder .sh-input:focus,
  .sh-theme-foerder .sh-select:focus {
    border-color: #064E3B;
    background-color: #FFFFFF;
  }
  .sh-theme-foerder .sh-footer {
    background-color: #FFFFFF;
    border-top: 2px solid #86EFAC;
  }
  .sh-theme-foerder .sh-login-link {
    color: #064E3B;
  }
  .sh-theme-foerder .sh-login-link:hover {
    color: #C2410C;
  }

  /* --- BARRIEREFREIHEITS-MODI (SCHRIFTSKALIERUNG, HOCHKONTRAST, UNTERSTREICHUNG, RUHEMODUS) --- */
  .sh-scale-112 .sh-zoom-scope {
    zoom: 1.12;
  }
  .sh-scale-125 .sh-zoom-scope {
    zoom: 1.25;
  }
  @supports not (zoom: 1.12) {
    .sh-scale-112 { font-size: 112.5%; }
    .sh-scale-125 { font-size: 125%; }
  }

  .sh-high-contrast {
    background-color: #FFFFFF !important;
    color: #000000 !important;
  }
  .sh-high-contrast h1,
  .sh-high-contrast h2,
  .sh-high-contrast h3,
  .sh-high-contrast h4,
  .sh-high-contrast p,
  .sh-high-contrast label,
  .sh-high-contrast span,
  .sh-high-contrast li {
    color: #000000;
  }
  .sh-high-contrast .sh-header,
  .sh-high-contrast .sh-footer,
  .sh-high-contrast .sh-card {
    background-color: #FFFFFF !important;
    border-color: #000000 !important;
    border-width: 2px !important;
  }
  .sh-high-contrast .sh-trust-emblem {
    color: #000000 !important;
  }
  .sh-high-contrast .sh-trust-kicker-dot {
    background-color: #000000 !important;
  }
  .sh-high-contrast .sh-input,
  .sh-high-contrast .sh-select,
  .sh-high-contrast .sh-btn-outline,
  .sh-high-contrast .sh-btn-secondary {
    background-color: #FFFFFF !important;
    color: #000000 !important;
    border: 2px solid #000000 !important;
  }
  .sh-high-contrast .sh-btn-primary {
    background-color: #7C2D12 !important;
    color: #FFFFFF !important;
    border: 2px solid #000000 !important;
  }
  .sh-high-contrast .sh-btn-primary * {
    color: #FFFFFF !important;
  }
  .sh-high-contrast .sh-a11y-chip[aria-pressed="true"] {
    background-color: #000000 !important;
    color: #FFFFFF !important;
  }
  .sh-high-contrast .sh-a11y-chip[aria-pressed="true"] * {
    color: #FFFFFF !important;
  }

  .sh-underline-links a,
  .sh-underline-links .sh-nav-link,
  .sh-underline-links .sh-login-link {
    text-decoration: underline !important;
    text-underline-offset: 3px;
  }

  .sh-reduce-motion *,
  .sh-reduce-motion *::before,
  .sh-reduce-motion *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
    scroll-behavior: auto !important;
  }
  @media (prefers-reduced-motion: reduce) {
    .sh-root *,
    .sh-root *::before,
    .sh-root *::after {
      animation-duration: 0.001ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.001ms !important;
      scroll-behavior: auto !important;
    }
  }
`;

export function SonarSignalLogo({
  size = 28,
  color = SONAR_PALETTE.sky,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="2.2" fill={color} stroke="none" />
      <path d="M5 19a10 10 0 0 1 0-14" />
      <path d="M19 5a10 10 0 0 1 0 14" />
      <path d="M8 16a6 6 0 0 1 0-8" />
      <path d="M16 8a6 6 0 0 1 0 8" />
    </svg>
  );
}

// Stufe 6.6e: Offene, freistehende eigene SONAR Trust- & Qualitäts-Siegel (SONAR EIGENSTANDARD, § 5 UWG konform – 1 Titelzeile + exakt 3 Faktenzeilen)
export function SonarTrustSeals({
  compact = false,
  variant = 'default',
}: {
  compact?: boolean;
  variant?: 'default' | 'foerder';
}) {
  const titleColor =
    variant === 'foerder' ? FOERDER_PALETTE.greenDark : SONAR_PALETTE.navy;
  const detailColor =
    variant === 'foerder' ? FOERDER_PALETTE.greenMid : SONAR_PALETTE.navyMid;
  const accentColor = SONAR_PALETTE.ochre;

  // Schlichter, einliniger SONAR-Fineline-Siegelring (ohne Doppellinien, ohne Fremdstempel-Optik)
  const renderSealRing = () => (
    <>
      <circle
        cx="26"
        cy="26"
        r="23"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeOpacity="0.32"
      />
      <circle cx="26" cy="3" r="1.9" fill={accentColor} stroke="none" />
    </>
  );

  const items = [
    {
      kicker: 'SONAR EIGENSTANDARD',
      title: 'Sicherheitsarchitektur',
      facts: [
        'EU-Datenbank (DE)',
        'Zero-Standing-Access',
        '2FA & Notfall-Lockdown',
      ],
      emblem: (
        <svg
          viewBox="0 0 52 52"
          preserveAspectRatio="xMidYMid meet"
          fill="none"
          aria-hidden="true"
        >
          {renderSealRing()}
          <path
            d="M26 12.5 36.5 16.5v8.2c0 6.8-4.5 11.7-10.5 13.8-6-2.1-10.5-7-10.5-13.8v-8.2L26 12.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="m21.5 25.5 3 3.1 6.3-6.5"
            stroke={accentColor}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      kicker: 'SONAR EIGENSTANDARD',
      title: 'QM- & Prüfstandard',
      facts: [
        'QM- & ISMS-Handbuch',
        'Wöchentliche Kontrollen',
        'Tägliches Live-Monitoring',
      ],
      emblem: (
        <svg
          viewBox="0 0 52 52"
          preserveAspectRatio="xMidYMid meet"
          fill="none"
          aria-hidden="true"
        >
          {renderSealRing()}
          <rect
            x="16"
            y="14"
            width="20"
            height="24"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M21 20.5h10M21 25.5h6.5M21 30.5h4"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="m28.5 31 2.1 2.1 4.6-4.8"
            stroke={accentColor}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      kicker: 'SONAR EIGENSTANDARD',
      title: 'Daten- & KI-Schutz',
      facts: [
        'Lokale Vorab-Schwärzung',
        'Kein KI-Modelltraining',
        'EU-Datenverarbeitung',
      ],
      emblem: (
        <svg
          viewBox="0 0 52 52"
          preserveAspectRatio="xMidYMid meet"
          fill="none"
          aria-hidden="true"
        >
          {renderSealRing()}
          <rect
            x="16.5"
            y="24"
            width="19"
            height="13.5"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M20.5 24v-4.2a5.5 5.5 0 0 1 11 0V24"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="26" cy="30.6" r="2.2" fill={accentColor} stroke="none" />
        </svg>
      ),
    },
    {
      kicker: 'SONAR EIGENSTANDARD',
      title: 'Business-Standards',
      facts: [
        'ZUGFeRD EN 16931',
        '1-Klick-ZIP-Export',
        'DE-Offsite-Backup',
      ],
      emblem: (
        <svg
          viewBox="0 0 52 52"
          preserveAspectRatio="xMidYMid meet"
          fill="none"
          aria-hidden="true"
        >
          {renderSealRing()}
          <ellipse
            cx="26"
            cy="17.5"
            rx="9.5"
            ry="3.4"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M16.5 17.5v7.5c0 1.9 4.3 3.4 9.5 3.4s9.5-1.5 9.5-3.4v-7.5"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M16.5 25v7.5c0 1.9 4.3 3.4 9.5 3.4s9.5-1.5 9.5-3.4V25"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle cx="33.5" cy="33.2" r="2.3" fill={accentColor} stroke="none" />
        </svg>
      ),
    },
  ];

  return (
    <div
      className={`sh-trust-grid ${compact ? 'sh-trust-grid-compact' : ''}`}
      role="region"
      aria-label="SONAR Eigenstandards für Sicherheit, Qualität, Datenschutz und Business-Daten"
    >
      {items.map((item) => (
        <div
          key={item.title}
          className={`sh-trust-seal ${compact ? 'sh-trust-seal-compact' : ''}`}
        >
          <span className="sh-trust-emblem">{item.emblem}</span>
          <div className="sh-trust-body">
            <span className="sh-trust-kicker">
              <span className="sh-trust-kicker-dot" aria-hidden="true" />
              {item.kicker}
            </span>
            <strong className="sh-trust-title" style={{ color: titleColor }}>
              {item.title}
            </strong>
            <ul className="sh-trust-facts" style={{ color: detailColor }}>
              {item.facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </div>
  );
}

interface PublicAccessFormProps {
  defaultArea?: InquiryArea;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onNavigate: (target: any, anchorId?: string) => void;
  title?: string;
  subtitle?: string;
  variant?: 'default' | 'foerder';
}

const AREA_LABELS: Record<InquiryArea, string> = {
  cockpit: 'SONAR Cockpit (ab 125 €/Mon. Startvorteil • regulär ab 250 €)',
  foerdercockpit: 'SONAR Fördercockpit (ab 125 €/Mon. Startvorteil • regulär ab 250 €)',
  managercockpit: 'SONAR Managercockpit (ab 125 €/Mon. Kombi • regulär ab 250 €)',
};

export function PublicAccessForm({
  defaultArea = 'cockpit',
  onNavigate,
  title = 'Zugang & unverbindlichen Einblick anfordern',
  subtitle = 'Wählen Sie den gewünschten Bereich aus und tragen Sie Ihre Kontaktdaten ein – wir melden uns direkt mit den nächsten Schritten.',
  variant = 'default',
}: PublicAccessFormProps) {
  const [area, setArea] = useState<InquiryArea>(defaultArea);
  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeRef = getActiveAffiliateRef();
  const isFoerder = variant === 'foerder';
  const mutedTextColor = isFoerder ? FOERDER_PALETTE.greenMid : SONAR_PALETTE.navyMid;
  const successBg = isFoerder ? FOERDER_PALETTE.greenSoft : SONAR_PALETTE.skySoft;
  const successBorder = isFoerder ? FOERDER_PALETTE.greenBorder : SONAR_PALETTE.skyBorder;
  const successText = isFoerder ? FOERDER_PALETTE.greenDark : SONAR_PALETTE.navy;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittedMsg(null);

    const cleanCompany = company.trim();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanWebsite = website.trim();

    if (!cleanCompany || !cleanName || !cleanEmail || !cleanPhone) {
      setErrorMsg(
        'Bitte füllen Sie alle Pflichtfelder (Betrieb, Name, geschäftliche E-Mail und Telefonnummer) aus.'
      );
      return;
    }

    if (!acceptedPrivacy) {
      setErrorMsg(
        'Bitte bestätigen Sie kurz die Hinweise zum Datenschutz für die Bearbeitung Ihrer Anfrage.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const areaTag = ` | Bereich: ${AREA_LABELS[area]}`;
      const siteSuffix = cleanWebsite ? ` | Web: ${cleanWebsite}` : '';
      const refSuffix = activeRef ? ` | Ref: ${activeRef}` : '';
      const composedName = `${cleanName}${areaTag}${siteSuffix}${refSuffix}`;

      const { error } = await supabase.rpc('check_or_request_demo_access', {
        p_email: cleanEmail,
        p_name: composedName,
        p_firma: cleanCompany,
        p_telefon: cleanPhone,
      });

      if (error) {
        throw new Error(error.message);
      }

      setSubmittedMsg(
        `Vielen Dank, ${cleanName}! Ihre Anfrage für „${cleanCompany}“ (${AREA_LABELS[area]}) ist eingegangen. Wir melden uns zeitnah bei Ihnen.`
      );
      setCompany('');
      setName('');
      setEmail('');
      setPhone('');
      setWebsite('');
      setAcceptedPrivacy(false);
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : 'Verbindung prüfen';
      setErrorMsg(
        `Anfrage konnte gerade nicht direkt übermittelt werden (${detail}). Schreiben Sie uns alternativ kurz an ${LEGAL_OPERATOR.email}.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="zugang-anfragen"
      aria-labelledby="sonar-inquiry-heading"
      className="sh-card"
    >
      <div style={{ maxWidth: '780px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '8px',
          }}
        >
          <span
            style={{
              fontSize: '13px',
              fontWeight: 800,
              color: SONAR_PALETTE.ochre,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            Direkter Einstieg
          </span>
          {activeRef && (
            <span className="sh-badge-sky">Partner-Code aktiv: {activeRef}</span>
          )}
        </div>

        <h2
          id="sonar-inquiry-heading"
          style={{ fontSize: '26px', fontWeight: 800, marginBottom: '8px' }}
        >
          {title}
        </h2>
        <p
          style={{
            fontSize: '15.5px',
            fontWeight: 600,
            color: mutedTextColor,
            marginBottom: '6px',
          }}
        >
          {subtitle}
        </p>
        <p
          style={{
            fontSize: '12.5px',
            fontWeight: 600,
            color: mutedTextColor,
            marginBottom: '18px',
          }}
        >
          Mit * gekennzeichnete Felder sind Pflichtangaben.
        </p>

        <form onSubmit={handleSubmit} noValidate style={{ display: 'grid', gap: '14px' }}>
          <div className="sh-grid-2" style={{ gap: '12px' }}>
            <label
              htmlFor="sonar-field-area"
              style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}
            >
              Gewünschter Bereich *
              <select
                id="sonar-field-area"
                name="area"
                aria-required="true"
                className="sh-select"
                value={area}
                onChange={(e) => setArea(e.target.value as InquiryArea)}
              >
                <option value="cockpit">{AREA_LABELS.cockpit}</option>
                <option value="foerdercockpit">{AREA_LABELS.foerdercockpit}</option>
                <option value="managercockpit">{AREA_LABELS.managercockpit}</option>
              </select>
            </label>

            <label
              htmlFor="sonar-field-company"
              style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}
            >
              Betrieb / Firma *
              <input
                id="sonar-field-company"
                name="company"
                type="text"
                autoComplete="organization"
                required
                aria-required="true"
                className="sh-input"
                placeholder="z. B. Meisterbetrieb Müller"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </label>

            <label
              htmlFor="sonar-field-name"
              style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}
            >
              Vor- &amp; Nachname *
              <input
                id="sonar-field-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                aria-required="true"
                className="sh-input"
                placeholder="Max Mustermann"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            <label
              htmlFor="sonar-field-email"
              style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}
            >
              Geschäftliche E-Mail *
              <input
                id="sonar-field-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                aria-required="true"
                className="sh-input"
                placeholder="name@betrieb.de"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label
              htmlFor="sonar-field-phone"
              style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}
            >
              Telefonnummer für Rückfragen *
              <input
                id="sonar-field-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                aria-required="true"
                className="sh-input"
                placeholder="z. B. 0171 1234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>

            <label
              htmlFor="sonar-field-website"
              style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}
            >
              Webseite (optional)
              <input
                id="sonar-field-website"
                name="website"
                type="url"
                autoComplete="url"
                className="sh-input"
                placeholder="z. B. www.ihr-betrieb.de"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </label>
          </div>

          <label
            htmlFor="sonar-field-privacy"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              fontSize: '13.5px',
              fontWeight: 600,
              color: mutedTextColor,
              cursor: 'pointer',
              paddingTop: '4px',
            }}
          >
            <input
              id="sonar-field-privacy"
              type="checkbox"
              aria-required="true"
              checked={acceptedPrivacy}
              onChange={(e) => setAcceptedPrivacy(e.target.checked)}
              style={{
                width: '18px',
                height: '18px',
                marginTop: '2px',
                accentColor: SONAR_PALETTE.ochre,
                flexShrink: 0,
                cursor: 'pointer',
              }}
            />
            <span>
              Ich stimme zu, dass meine Angaben zur Bearbeitung meiner Zugangsanfrage verarbeitet werden (Details unter{' '}
              <button
                type="button"
                onClick={() => onNavigate('datenschutz')}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: SONAR_PALETTE.ochre,
                  fontWeight: 800,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontSize: '13.5px',
                }}
              >
                Datenschutz
              </button>
              ). *
            </span>
          </label>

          {errorMsg && (
            <div
              role="alert"
              aria-live="assertive"
              style={{
                backgroundColor: SONAR_PALETTE.ochreSoft,
                border: `1.5px solid ${SONAR_PALETTE.ochre}`,
                borderRadius: '10px',
                padding: '12px 14px',
                color: SONAR_PALETTE.ochre,
                fontSize: '14px',
                fontWeight: 700,
              }}
            >
              {errorMsg}
            </div>
          )}

          {submittedMsg && (
            <div
              role="status"
              aria-live="polite"
              style={{
                backgroundColor: successBg,
                border: `1.5px solid ${successBorder}`,
                borderRadius: '10px',
                padding: '14px 16px',
                color: successText,
                fontSize: '14.5px',
                fontWeight: 700,
              }}
            >
              {submittedMsg}
            </div>
          )}

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', paddingTop: '4px' }}>
            <button type="submit" disabled={submitting} className="sh-btn-primary">
              {submitting ? 'Anfrage wird gesendet...' : 'Zugang jetzt anfordern'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

interface PublicLayoutProps {
  activeRoute: PublicRoute;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onNavigate: (target: any, anchorId?: string) => void;
  loginApp?: 'cockpit' | 'foerder' | 'management';
  loginLabel?: string;
  ctaLabel?: string;
  themeVariant?: 'default' | 'foerder';
  children: ReactNode;
}

export default function PublicLayout({
  activeRoute,
  onNavigate,
  ctaLabel = 'Zugang anfragen',
  themeVariant = 'default',
  children,
}: PublicLayoutProps) {
  const [a11yOpen, setA11yOpen] = useState(false);
  const [fontScale, setFontScale] = useState<FontScaleOption>('100');
  const [highContrast, setHighContrast] = useState(false);
  const [underlineLinks, setUnderlineLinks] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const isFoerderTheme = themeVariant === 'foerder';
  const signalLogoColor = isFoerderTheme
    ? FOERDER_PALETTE.greenSignal
    : SONAR_PALETTE.sky;

  // Lädt lokal gespeicherte Barrierefreiheits-Präferenzen ohne Drittanbieter-Cookies
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedScale = window.localStorage.getItem(A11Y_KEYS.fontScale);
      if (savedScale === '100' || savedScale === '112' || savedScale === '125') {
        setFontScale(savedScale);
      }
      setHighContrast(window.localStorage.getItem(A11Y_KEYS.highContrast) === '1');
      setUnderlineLinks(window.localStorage.getItem(A11Y_KEYS.underlineLinks) === '1');
      setReduceMotion(window.localStorage.getItem(A11Y_KEYS.reduceMotion) === '1');
    } catch (_e) {
      // Privatmodus ignorieren
    }
  }, []);

  // Schließt die Barrierefreiheits-Leiste komfortabel per Escape-Taste
  useEffect(() => {
    if (!a11yOpen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setA11yOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [a11yOpen]);

  const updateFontScale = (next: FontScaleOption) => {
    setFontScale(next);
    try {
      window.localStorage.setItem(A11Y_KEYS.fontScale, next);
    } catch (_e) {}
  };

  const toggleHighContrast = () => {
    setHighContrast((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(A11Y_KEYS.highContrast, next ? '1' : '0');
      } catch (_e) {}
      return next;
    });
  };

  const toggleUnderlineLinks = () => {
    setUnderlineLinks((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(A11Y_KEYS.underlineLinks, next ? '1' : '0');
      } catch (_e) {}
      return next;
    });
  };

  const toggleReduceMotion = () => {
    setReduceMotion((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(A11Y_KEYS.reduceMotion, next ? '1' : '0');
      } catch (_e) {}
      return next;
    });
  };

  const resetA11ySettings = () => {
    setFontScale('100');
    setHighContrast(false);
    setUnderlineLinks(false);
    setReduceMotion(false);
    try {
      window.localStorage.removeItem(A11Y_KEYS.fontScale);
      window.localStorage.removeItem(A11Y_KEYS.highContrast);
      window.localStorage.removeItem(A11Y_KEYS.underlineLinks);
      window.localStorage.removeItem(A11Y_KEYS.reduceMotion);
    } catch (_e) {}
  };

  const hasActiveA11yCustomizations =
    fontScale !== '100' || highContrast || underlineLinks || reduceMotion;

  const handleLinkClick = (
    e: MouseEvent<HTMLAnchorElement>,
    target: PublicRoute
  ) => {
    e.preventDefault();
    onNavigate(target);
  };

  const handleSkipToMain = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const mainEl = document.getElementById('hauptinhalt');
    if (mainEl) {
      mainEl.focus();
      mainEl.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  };

  const scrollToInquiryForm = () => {
    const formEl = document.getElementById('zugang-anfragen');
    if (formEl) {
      formEl.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      const firstSelect = document.getElementById('sonar-field-area');
      if (firstSelect) {
        firstSelect.focus({ preventScroll: true });
      }
    } else {
      onNavigate('home', 'zugang-anfragen');
    }
  };

  const rootClasses = [
    'sh-root',
    isFoerderTheme ? 'sh-theme-foerder' : '',
    fontScale === '112' ? 'sh-scale-112' : '',
    fontScale === '125' ? 'sh-scale-125' : '',
    highContrast ? 'sh-high-contrast' : '',
    underlineLinks ? 'sh-underline-links' : '',
    reduceMotion ? 'sh-reduce-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const dividerColor = isFoerderTheme
    ? FOERDER_PALETTE.greenLine
    : SONAR_PALETTE.line;
  const footerMutedColor = isFoerderTheme
    ? FOERDER_PALETTE.greenMid
    : SONAR_PALETTE.navyMid;
  const footerHeadingColor = isFoerderTheme
    ? FOERDER_PALETTE.greenDark
    : SONAR_PALETTE.navy;

  return (
    <div className={rootClasses}>
      <style>{PUBLIC_THEME_CSS}</style>

      {/* DIREKTER TASTATUR-SPRUNGLINK ZUM HAUPTINHALT (WCAG 2.4.1) */}
      <a
        href="#hauptinhalt"
        className="sh-skip-link"
        onClick={handleSkipToMain}
      >
        Zum Hauptinhalt springen
      </a>

      {/* HEADER: UNTERSEITEN + BARRIEREFREIHEITS-SCHALTER + ZUGANG ANFRAGEN */}
      <header className="sh-header">
        <div className="sh-container sh-header-inner">
          <a
            href={ROUTE_HREFS.home}
            className="sh-brand"
            aria-label="SONAR HUB – Zur Startseite"
            onClick={(e) => handleLinkClick(e, 'home')}
          >
            <SonarSignalLogo size={28} color={signalLogoColor} />
            <span>SONAR HUB</span>
          </a>

          <nav className="sh-nav" aria-label="Hauptnavigation">
            <a
              href={ROUTE_HREFS.home}
              aria-current={activeRoute === 'home' ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, 'home')}
              className={`sh-nav-link ${activeRoute === 'home' ? 'sh-nav-link-active' : ''}`}
            >
              Start
            </a>
            <a
              href={ROUTE_HREFS.cockpit}
              aria-current={activeRoute === 'cockpit' ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, 'cockpit')}
              className={`sh-nav-link ${activeRoute === 'cockpit' ? 'sh-nav-link-active' : ''}`}
            >
              Cockpit
            </a>
            <a
              href={ROUTE_HREFS.foerdercockpit}
              aria-current={activeRoute === 'foerdercockpit' ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, 'foerdercockpit')}
              className={`sh-nav-link ${activeRoute === 'foerdercockpit' ? 'sh-nav-link-active' : ''}`}
            >
              Förder-Cockpit
            </a>
            <a
              href={ROUTE_HREFS.managercockpit}
              aria-current={activeRoute === 'managercockpit' ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, 'managercockpit')}
              className={`sh-nav-link ${activeRoute === 'managercockpit' ? 'sh-nav-link-active' : ''}`}
            >
              Manager-Cockpit
            </a>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setA11yOpen((prev) => !prev)}
              aria-expanded={a11yOpen}
              aria-controls="sonar-a11y-toolbar"
              aria-label="Barrierefreiheits-Einstellungen ein- oder ausblenden"
              className={`sh-a11y-toggle ${hasActiveA11yCustomizations || a11yOpen ? 'sh-a11y-toggle-active' : ''}`}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="5" r="2" />
                <path d="M5 9h14" />
                <path d="M12 7v6" />
                <path d="m9 20 3-7 3 7" />
              </svg>
              <span>Barrierefrei</span>
              {hasActiveA11yCustomizations && (
                <span
                  aria-hidden="true"
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: SONAR_PALETTE.ochre,
                  }}
                />
              )}
            </button>

            <button
              type="button"
              onClick={scrollToInquiryForm}
              className="sh-btn-primary"
              style={{ height: '42px', padding: '0 18px', fontSize: '14px' }}
            >
              {ctaLabel}
            </button>
          </div>
        </div>

        {/* AUSKLAPPBARE BARRIEREFREIHEITS-BEDIENLEISTE (BFSG / WCAG 2.1 AA) */}
        {a11yOpen && (
          <div
            id="sonar-a11y-toolbar"
            role="region"
            aria-label="Anzeige- und Barrierefreiheits-Optionen"
            className="sh-a11y-bar"
          >
            <div
              className="sh-container"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 800, marginRight: '4px' }}>
                  Schriftgröße:
                </span>
                {(['100', '112', '125'] as const).map((scaleVal) => (
                  <button
                    key={scaleVal}
                    type="button"
                    aria-pressed={fontScale === scaleVal}
                    onClick={() => updateFontScale(scaleVal)}
                    className="sh-a11y-chip"
                  >
                    {scaleVal} %
                  </button>
                ))}

                <span
                  aria-hidden="true"
                  style={{ width: '1px', height: '22px', backgroundColor: dividerColor, margin: '0 4px' }}
                />

                <button
                  type="button"
                  aria-pressed={highContrast}
                  onClick={toggleHighContrast}
                  className="sh-a11y-chip"
                >
                  Kontrast+
                </button>

                <button
                  type="button"
                  aria-pressed={underlineLinks}
                  onClick={toggleUnderlineLinks}
                  className="sh-a11y-chip"
                >
                  Links unterstreichen
                </button>

                <button
                  type="button"
                  aria-pressed={reduceMotion}
                  onClick={toggleReduceMotion}
                  className="sh-a11y-chip"
                >
                  Animationen stoppen
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {hasActiveA11yCustomizations && (
                  <button
                    type="button"
                    onClick={resetA11ySettings}
                    className="sh-a11y-chip"
                  >
                    Zurücksetzen
                  </button>
                )}
                <a
                  href={ROUTE_HREFS.barrierefreiheit}
                  onClick={(e) => handleLinkClick(e, 'barrierefreiheit')}
                  className="sh-nav-link"
                  style={{ fontSize: '13px' }}
                >
                  Erklärung zur Barrierefreiheit →
                </a>
              </div>
            </div>
          </div>
        )}
      </header>

      <main
        id="hauptinhalt"
        tabIndex={-1}
        className="sh-zoom-scope"
        style={{ flex: '1 0 auto', outline: 'none' }}
      >
        {children}
      </main>

      <footer className="sh-footer sh-zoom-scope">
        <div className="sh-container" style={{ display: 'grid', gap: '20px' }}>
          {/* STUFE 6.6e: OFFENE, FREISTEHENDE SONAR TRUST- & QUALITÄTS-SIEGEL (§ 5 UWG KONFORM) */}
          <SonarTrustSeals compact variant={themeVariant} />

          {/* FOOTER ZEILE 1: MARKE + IM VERTRIEB DER | UNTERSEITEN | RECHTLICHE UNTERSEITEN */}
          <div
            style={{
              borderTop: `1px solid ${dividerColor}`,
              paddingTop: '18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                fontWeight: 800,
                fontSize: '15px',
              }}
            >
              <SonarSignalLogo size={22} color={signalLogoColor} />
              <span>SONAR HUB</span>
              <span
                style={{
                  fontWeight: 600,
                  fontSize: '13px',
                  color: footerMutedColor,
                }}
              >
                • im Vertrieb der {LEGAL_OPERATOR.company}
              </span>
            </div>

            <nav aria-label="Produktseiten im Footer" style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
              <a
                href={ROUTE_HREFS.cockpit}
                aria-current={activeRoute === 'cockpit' ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, 'cockpit')}
                className="sh-nav-link"
              >
                SONAR Cockpit
              </a>
              <a
                href={ROUTE_HREFS.foerdercockpit}
                aria-current={activeRoute === 'foerdercockpit' ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, 'foerdercockpit')}
                className="sh-nav-link"
              >
                SONAR Fördercockpit
              </a>
              <a
                href={ROUTE_HREFS.managercockpit}
                aria-current={activeRoute === 'managercockpit' ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, 'managercockpit')}
                className="sh-nav-link"
              >
                SONAR Managercockpit
              </a>
            </nav>

            <nav aria-label="Rechtliche Informationen und Barrierefreiheit" style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
              <a
                href={ROUTE_HREFS.impressum}
                aria-current={activeRoute === 'impressum' ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, 'impressum')}
                className="sh-nav-link"
              >
                Impressum
              </a>
              <a
                href={ROUTE_HREFS.datenschutz}
                aria-current={activeRoute === 'datenschutz' ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, 'datenschutz')}
                className="sh-nav-link"
              >
                Datenschutz
              </a>
              <a
                href={ROUTE_HREFS.rechtliches}
                aria-current={activeRoute === 'rechtliches' ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, 'rechtliches')}
                className="sh-nav-link"
              >
                Rechtliches
              </a>
              <a
                href={ROUTE_HREFS.barrierefreiheit}
                aria-current={activeRoute === 'barrierefreiheit' ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, 'barrierefreiheit')}
                className="sh-nav-link"
              >
                Barrierefreiheit
              </a>
            </nav>
          </div>

          {/* LETZTE FOOTER-ZEILE NEBEN COPYRIGHT: EXPLIZITE LOGINS ZU DEN DREI SUBDOMAINS */}
          <div
            style={{
              borderTop: `1px solid ${dividerColor}`,
              paddingTop: '14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: footerMutedColor,
            }}
          >
            <span>
              © 2026 {LEGAL_OPERATOR.brandName} • Alle Schutz- und Urheberrechte vorbehalten.
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 800, color: footerHeadingColor }}>Login:</span>
              <a
                href={buildSubdomainAppUrl('cockpit', 'login')}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Login SONAR Cockpit unter cockpit.sonar-hub.de (öffnet in neuem Tab)"
                className="sh-login-link"
              >
                cockpit.sonar-hub.de
              </a>
              <a
                href={buildSubdomainAppUrl('foerder')}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Login SONAR Fördercockpit unter foerder.sonar-hub.de (öffnet in neuem Tab)"
                className="sh-login-link"
              >
                foerder.sonar-hub.de
              </a>
              <a
                href={buildSubdomainAppUrl('management')}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Login SONAR Managercockpit unter management.sonar-hub.de (öffnet in neuem Tab)"
                className="sh-login-link"
              >
                management.sonar-hub.de
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
