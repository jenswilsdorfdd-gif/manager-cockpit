// src/components/PublicLayout.tsx
// Zentrales Layout: Unterseiten-Navigation oben & im oberen Footer, Anfrage-Sprung auf #zugang-anfragen, Logins nur ganz unten neben Copyright

import {
    useState,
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
    | 'management';
  
  export type InquiryArea = 'cockpit' | 'foerdercockpit' | 'managercockpit';
  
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
  
  const ROUTE_HREFS: Record<PublicRoute, string> = {
    home: '/',
    cockpit: '/cockpit',
    foerdercockpit: '/foerdercockpit',
    managercockpit: '/managercockpit',
    impressum: '/impressum',
    datenschutz: '/datenschutz',
    rechtliches: '/rechtliches',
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
    }
    .sh-root *, .sh-root *::before, .sh-root *::after {
      box-sizing: border-box;
    }
    .sh-root h1, .sh-root h2, .sh-root h3, .sh-root h4, .sh-root p {
      margin: 0;
      color: #0B1329;
      letter-spacing: -0.02em;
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
      padding: 0;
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
    .sh-input, .sh-select {
      width: 100%;
      height: 44px;
      padding: 0 13px;
      border-radius: 9px;
      border: 1px solid #94A3B8;
      background-color: #F8FAFC;
      color: #0B1329;
      font-size: 14.5px;
      font-weight: 600;
      outline: none;
    }
    .sh-input::placeholder {
      color: #1E293B;
      opacity: 0.65;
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
      outline: none;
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
      border: none;
      box-shadow: none;
      cursor: pointer;
    }
    .sh-slider::-moz-range-thumb {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #C2410C;
      border: none;
      box-shadow: none;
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
  `;
  
  export function SonarSignalLogo({ size = 28 }: { size?: number }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={SONAR_PALETTE.sky}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <circle cx="12" cy="12" r="2.2" fill={SONAR_PALETTE.sky} stroke="none" />
        <path d="M5 19a10 10 0 0 1 0-14" />
        <path d="M19 5a10 10 0 0 1 0 14" />
        <path d="M8 16a6 6 0 0 1 0-8" />
        <path d="M16 8a6 6 0 0 1 0 8" />
      </svg>
    );
  }
  
  interface PublicAccessFormProps {
    defaultArea?: InquiryArea;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onNavigate: (target: any, anchorId?: string) => void;
    title?: string;
    subtitle?: string;
  }
  
  const AREA_LABELS: Record<InquiryArea, string> = {
    cockpit: 'SONAR Cockpit (ab 250 € netto / Monat)',
    foerdercockpit: 'SONAR Fördercockpit',
    managercockpit: 'SONAR Managercockpit',
  };
  
  export function PublicAccessForm({
    defaultArea = 'cockpit',
    onNavigate,
    title = 'Zugang & unverbindlichen Einblick anfordern',
    subtitle = 'Wählen Sie den gewünschten Bereich aus und tragen Sie Ihre Kontaktdaten ein – wir melden uns direkt mit den nächsten Schritten.',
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
      <section id="zugang-anfragen" className="sh-card">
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
  
          <h2 style={{ fontSize: '26px', fontWeight: 800, marginBottom: '8px' }}>
            {title}
          </h2>
          <p
            style={{
              fontSize: '15.5px',
              fontWeight: 600,
              color: SONAR_PALETTE.navyMid,
              marginBottom: '20px',
            }}
          >
            {subtitle}
          </p>
  
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
            <div className="sh-grid-2" style={{ gap: '12px' }}>
              <label style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
                Gewünschter Bereich *
                <select
                  className="sh-select"
                  value={area}
                  onChange={(e) => setArea(e.target.value as InquiryArea)}
                >
                  <option value="cockpit">{AREA_LABELS.cockpit}</option>
                  <option value="foerdercockpit">{AREA_LABELS.foerdercockpit}</option>
                  <option value="managercockpit">{AREA_LABELS.managercockpit}</option>
                </select>
              </label>
  
              <label style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
                Betrieb / Firma *
                <input
                  type="text"
                  required
                  className="sh-input"
                  placeholder="z. B. Meisterbetrieb Müller"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </label>
  
              <label style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
                Vor- & Nachname *
                <input
                  type="text"
                  required
                  className="sh-input"
                  placeholder="Max Mustermann"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
  
              <label style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
                Geschäftliche E-Mail *
                <input
                  type="email"
                  required
                  className="sh-input"
                  placeholder="name@betrieb.de"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
  
              <label style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
                Telefonnummer für Rückfragen *
                <input
                  type="tel"
                  required
                  className="sh-input"
                  placeholder="z. B. 0171 1234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </label>
  
              <label style={{ display: 'grid', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
                Webseite (optional)
                <input
                  type="text"
                  className="sh-input"
                  placeholder="z. B. www.ihr-betrieb.de"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </label>
            </div>
  
            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                fontSize: '13.5px',
                fontWeight: 600,
                color: SONAR_PALETTE.navyMid,
                cursor: 'pointer',
                paddingTop: '4px',
              }}
            >
              <input
                type="checkbox"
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
                ).
              </span>
            </label>
  
            {errorMsg && (
              <div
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
                style={{
                  backgroundColor: SONAR_PALETTE.skySoft,
                  border: `1.5px solid ${SONAR_PALETTE.skyBorder}`,
                  borderRadius: '10px',
                  padding: '14px 16px',
                  color: SONAR_PALETTE.navy,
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
    children: ReactNode;
  }
  
  export default function PublicLayout({
    activeRoute,
    onNavigate,
    children,
  }: PublicLayoutProps) {
    const handleLinkClick = (
      e: MouseEvent<HTMLAnchorElement>,
      target: PublicRoute
    ) => {
      e.preventDefault();
      onNavigate(target);
    };
  
    const scrollToInquiryForm = () => {
      const formEl = document.getElementById('zugang-anfragen');
      if (formEl) {
        formEl.scrollIntoView({ behavior: 'smooth' });
      } else {
        onNavigate('home', 'zugang-anfragen');
      }
    };
  
    return (
      <div className="sh-root">
        <style>{PUBLIC_THEME_CSS}</style>
  
        {/* HEADER: NUR UNTERSEITEN + ZUGANG ANFRAGEN */}
        <header className="sh-header">
          <div className="sh-container sh-header-inner">
            <a
              href={ROUTE_HREFS.home}
              className="sh-brand"
              onClick={(e) => handleLinkClick(e, 'home')}
            >
              <SonarSignalLogo size={28} />
              <span>SONAR HUB</span>
            </a>
  
            <nav className="sh-nav" aria-label="Hauptnavigation">
              <a
                href={ROUTE_HREFS.home}
                onClick={(e) => handleLinkClick(e, 'home')}
                className={`sh-nav-link ${activeRoute === 'home' ? 'sh-nav-link-active' : ''}`}
              >
                Start
              </a>
              <a
                href={ROUTE_HREFS.cockpit}
                onClick={(e) => handleLinkClick(e, 'cockpit')}
                className={`sh-nav-link ${activeRoute === 'cockpit' ? 'sh-nav-link-active' : ''}`}
              >
                Cockpit
              </a>
              <a
                href={ROUTE_HREFS.foerdercockpit}
                onClick={(e) => handleLinkClick(e, 'foerdercockpit')}
                className={`sh-nav-link ${activeRoute === 'foerdercockpit' ? 'sh-nav-link-active' : ''}`}
              >
                Förder-Cockpit
              </a>
              <a
                href={ROUTE_HREFS.managercockpit}
                onClick={(e) => handleLinkClick(e, 'managercockpit')}
                className={`sh-nav-link ${activeRoute === 'managercockpit' ? 'sh-nav-link-active' : ''}`}
              >
                Manager-Cockpit
              </a>
            </nav>
  
            <button
              type="button"
              onClick={scrollToInquiryForm}
              className="sh-btn-primary"
              style={{ height: '42px', padding: '0 18px', fontSize: '14px' }}
            >
              Zugang anfragen
            </button>
          </div>
        </header>
  
        <main style={{ flex: '1 0 auto' }}>{children}</main>
  
        <footer className="sh-footer">
          <div className="sh-container" style={{ display: 'grid', gap: '18px' }}>
            {/* FOOTER ZEILE 1: MARKE + IM VERTRIEB DER | UNTERSEITEN | RECHTLICHE UNTERSEITEN */}
            <div
              style={{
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
                <SonarSignalLogo size={22} />
                <span>SONAR HUB</span>
                <span
                  style={{
                    fontWeight: 600,
                    fontSize: '13px',
                    color: SONAR_PALETTE.navyMid,
                  }}
                >
                  • im Vertrieb der {LEGAL_OPERATOR.company}
                </span>
              </div>
  
              <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
                <a
                  href={ROUTE_HREFS.cockpit}
                  onClick={(e) => handleLinkClick(e, 'cockpit')}
                  className="sh-nav-link"
                >
                  SONAR Cockpit
                </a>
                <a
                  href={ROUTE_HREFS.foerdercockpit}
                  onClick={(e) => handleLinkClick(e, 'foerdercockpit')}
                  className="sh-nav-link"
                >
                  SONAR Fördercockpit
                </a>
                <a
                  href={ROUTE_HREFS.managercockpit}
                  onClick={(e) => handleLinkClick(e, 'managercockpit')}
                  className="sh-nav-link"
                >
                  SONAR Managercockpit
                </a>
              </div>
  
              <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
                <a
                  href={ROUTE_HREFS.impressum}
                  onClick={(e) => handleLinkClick(e, 'impressum')}
                  className="sh-nav-link"
                >
                  Impressum
                </a>
                <a
                  href={ROUTE_HREFS.datenschutz}
                  onClick={(e) => handleLinkClick(e, 'datenschutz')}
                  className="sh-nav-link"
                >
                  Datenschutz
                </a>
                <a
                  href={ROUTE_HREFS.rechtliches}
                  onClick={(e) => handleLinkClick(e, 'rechtliches')}
                  className="sh-nav-link"
                >
                  Rechtliches
                </a>
              </div>
            </div>
  
            {/* LETZTE FOOTER-ZEILE NEBEN COPYRIGHT: EXPLIZITE LOGINS ZU DEN DREI SUBDOMAINS */}
            <div
              style={{
                borderTop: `1px solid ${SONAR_PALETTE.line}`,
                paddingTop: '14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                fontSize: '12.5px',
                fontWeight: 600,
                color: SONAR_PALETTE.navyMid,
              }}
            >
              <span>
                © 2026 {LEGAL_OPERATOR.brandName} • Alle Schutz- und Urheberrechte vorbehalten.
              </span>
  
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 800, color: SONAR_PALETTE.navy }}>Login:</span>
                <a
                  href={buildSubdomainAppUrl('cockpit', 'login')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sh-login-link"
                >
                  cockpit.sonar-hub.de
                </a>
                <a
                  href={buildSubdomainAppUrl('foerder')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sh-login-link"
                >
                  foerder.sonar-hub.de
                </a>
                <a
                  href={buildSubdomainAppUrl('management')}
                  target="_blank"
                  rel="noopener noreferrer"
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