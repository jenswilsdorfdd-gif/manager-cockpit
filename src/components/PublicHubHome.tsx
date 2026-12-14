// src/components/PublicHubHome.tsx
// Öffentliche Hauptseite (sonar-hub.de):
// - Praxis-Trust (inkl. abmahnsicherer §-5-UWG-Einordnung), technische Vertrauens-Siegel,
//   einheitlicher B2B-Preis- & Laufzeit-Baukasten (Stand Block C, 14.12.2026),
//   EU-Datenschutz, EU-KI-VO & Umweltverantwortung sowie direkte Verlinkung auf die 3 Unterseiten
// - Barrierearm nach BFSG / BITV 2.0 / WCAG 2.1 AA (Landmark-Semantik, Tastaturfokus & Zoom-Sicherheit)

import { type MouseEvent } from 'react';
import PublicLayout, {
  PublicAccessForm,
  SonarTrustSeals,
  SONAR_PALETTE,
  type PublicRoute,
} from './PublicLayout';

interface PublicHubHomeProps {
  onNavigate: (target: PublicRoute, anchorId?: string) => void;
}

interface HubToolCard {
  id: 'cockpit' | 'foerdercockpit' | 'managercockpit';
  href: string;
  badge: string;
  title: string;
  summary: string;
  bullets: string[];
  ctaText: string;
}

const HUB_TOOLS: HubToolCard[] = [
  {
    id: 'cockpit',
    href: '/cockpit',
    badge: 'Akten, Fristen & Versand',
    title: 'SONAR Cockpit',
    summary:
      'Behördenpost, Verträge, Fristen, KI-Tiefenläufe sowie direkter E-Mail- und Fax-Versand mit Sendebericht sauber an einem Platz.',
    bullets: [
      'Kein Systemwechsel: Mitarbeiter scannen oder leiten einfach weiter',
      'Alle Eingänge, Akten, Fristen & Sendeberichte sofort im Blick',
      'Ab 125 €/Mon. im Startvorteil (regulär ab 250 € • Top-10-Beta: 0 € Setup)',
    ],
    ctaText: 'Zum SONAR Cockpit',
  },
  {
    id: 'foerdercockpit',
    href: '/foerdercockpit',
    badge: 'Zuschüsse & Nachweise',
    title: 'SONAR Fördercockpit',
    summary:
      'Beratungs- und Digitalisierungsförderung strukturiert abwickeln – mit festen Schritten, Fristenradar und geordneten Nachweisen.',
    bullets: [
      'Klare Schrittfolge vom Antrag bis zum Verwendungsnachweis',
      'Unterlagen zentral gebündelt statt E-Mail-Pingpong',
      'Einheitlicher Baukasten ab 250 €/Mon. (-50 % Frühbucher bis 15.01.2027)',
    ],
    ctaText: 'Zum SONAR Fördercockpit',
  },
  {
    id: 'managercockpit',
    href: '/managercockpit',
    badge: 'Aufgaben, Zahlen & Team',
    title: 'SONAR Managercockpit',
    summary:
      'Tagesgeschäft, offene Wiedervorlagen, ZUGFeRD-E-Rechnungen (EN16931), Prüfbelege und Team-Abstimmung in einer Zentrale.',
    bullets: [
      'Aufgaben, Fristen & Zuständigkeiten ohne Reibungsverluste',
      'Einnahmen, Ausgaben & ZUGFeRD-Abrechnung auf einen Blick',
      'Als Kombi-Tool (+1.500 € Setup) volle 12 Monate -50 % Lizenzvorteil',
    ],
    ctaText: 'Zum SONAR Managercockpit',
  },
];

interface TrustCase {
  tag: string;
  result: string;
  title: string;
  detail: string;
}

const TRUST_CASES: TrustCase[] = [
  {
    tag: 'Steuerkonto & Schätzungen',
    result: 'Über 10.000 € Luft-Zuschläge abgewehrt',
    title: 'Überzogene Schätzungen gegen echte Zahlen gestellt',
    detail:
      'Maschinelle Kontoauszüge mit real eingereichten Zahlen und Zahlungen abgeglichen, unbillige Säumniszuschläge angegriffen und das Konto bereinigt.',
  },
  {
    tag: 'Unzulässige Verrechnung',
    result: 'Einbehaltene Guthaben ausgezahlt',
    title: 'Vermischung getrennter Konten sofort gestoppt',
    detail:
      'Unberechtigte Umbuchungen zwischen verschiedenen Steuerkonten fristgerecht angefochten und die direkte Rücküberweisung durchgesetzt.',
  },
  {
    tag: 'Haftungsabwehr im Betrieb',
    result: 'Über 17.000 € Forderung entkräftet',
    title: 'Lückenlose Tilgungsnachweise aus der Akte geliefert',
    detail:
      'Fehlerhafte Aktenlagen einer Stelle durch lückenlos sortierte Zahlungsbelege und Quotenberechnungen Punkt für Punkt widerlegt.',
  },
  {
    tag: 'Inkasso, Banken & Kassen',
    result: 'Doppelbescheide & unberechtigte Forderungen geklärt',
    title: 'Titel, Gebühren & doppelte Registrierungen sauber geprüft',
    detail:
      'Vermischte Beitragsbescheide, überhöhte Nebenforderungen und unklare Bankvorgänge strukturiert aufgearbeitet und schriftlich bereinigt.',
  },
  {
    tag: 'Fristen & Zustellnachweise',
    result: 'Null versäumte Fristen im Echtbetrieb',
    title: 'Jeder Ausgang mit Sendebericht in Sekunden griffbereit',
    detail:
      'Ob Behördenfax, Einschreiben-Beleg oder E-Mail: Jeder Vorgang liegt chronologisch mit Nachweis in der Akte – ohne Wochenend-Sucherei.',
  },
  {
    tag: 'Förderung & Beschlüsse',
    result: 'Prüfungsfeste Unterlagen auf Abruf',
    title: 'Anträge, Protokolle & Nachweise ohne Zettelwirtschaft',
    detail:
      'Pflichtangaben, Fristen und Projektschritte im laufenden Betrieb sauber vorbereitet, bevor Rückfragen oder Verzögerungen entstehen.',
  },
];

const BAUKASTEN_TIERS = [
  {
    name: 'Bronze',
    seats: '1 Zugang inklusive',
    regular: '250 €',
    promo: '125 €',
    detail: 'Ideal für Einzelunternehmen, Geschäftsführer & kompakte KMU.',
  },
  {
    name: 'Silber',
    seats: 'bis 3 Zugänge inklusive',
    regular: '450 €',
    promo: '225 €',
    detail: 'Für Wachstumsbetriebe, Verwaltungen & eingespielte Büroteams.',
  },
  {
    name: 'Gold',
    seats: 'bis 10 Zugänge inklusive',
    regular: '750 €',
    promo: '375 €',
    detail: 'Für Unternehmensgruppen, Kanzleien & größere Organisationen.',
  },
];

const STANDARDS_ITEMS = [
  {
    badge: 'EU-Datenschutz & DSGVO',
    title: 'Datenschutzkonform nach strengem EU-Standard',
    text: 'Klare Verarbeitung nach europäischem Datenschutzrecht – ohne Werbe-Tracker, ohne Datenverkauf und ohne verstecktes Nutzer-Profiling.',
  },
  {
    badge: 'Mandantentrennung & Zero-Access',
    title: 'Geschützte Betriebs- & Geschäftsdaten',
    text: 'Jeder Betrieb arbeitet in seinem technisch isolierten Bereich; Support-Einblick ist ausschließlich über Ihre aktive 60-Minuten-Freigabe möglich.',
  },
  {
    badge: 'Lokale Vorab-Schwärzung & EU-KI-VO',
    title: 'Stammdaten-Schutzschild & menschliche Freigabe',
    text: 'Sensible Identifikations-, Steuer- und Kontodaten werden im Cockpit vorab maskiert; sämtliche Entwürfe stehen unter Ihrer eigenen Endkontrolle (Art. 50 KI-VO).',
  },
  {
    badge: 'Barrierearm nach WCAG 2.1 AA',
    title: 'Zugänglich per Tastatur, Kontrast & Skalierung',
    text: 'Durchgängige Tastaturbedienbarkeit, hohe Kontraste, anpassbare Schriftgrößen (bis 125 %) und saubere Screenreader-Struktur gemäß EN 301 549 / BITV 2.0.',
  },
  {
    badge: 'Grün & papierlos arbeiten',
    title: 'Ressourcenschonend ohne Papier- und Ordnerberge',
    text: 'Digitale Fallakten, Online-Unterschrift sowie direkter E-Mail- und Cloud-Fax-Versand sparen tausende Blatt Papier, Toner und physische Postwege.',
  },
  {
    badge: 'E-Rechnung & EU Data Act',
    title: 'ZUGFeRD EN16931 ab Werk & 1-Klick-Datenexport',
    text: 'Monatliche Abrechnung nachträglich per strukturierter ZUGFeRD-E-Rechnung ohne Kreditkarten-Zwang – plus jederzeitiger vollständiger ZIP-Datenexport.',
  },
];

function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem('sonar_a11y_reduce_motion') === '1') return true;
  } catch (_e) {
    // Privatmodus ignorieren
  }
  return Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function PublicHubHome({ onNavigate }: PublicHubHomeProps) {
  const handleSubpageClick = (
    e: MouseEvent<HTMLAnchorElement>,
    target: PublicRoute
  ) => {
    e.preventDefault();
    onNavigate(target);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;

    const behavior: ScrollBehavior = prefersReducedMotionNow() ? 'auto' : 'smooth';
    el.scrollIntoView({ behavior });

    if (id === 'zugang-anfragen') {
      const firstInput = document.getElementById('sonar-field-area');
      if (firstInput) {
        firstInput.focus({ preventScroll: true });
        return;
      }
    }

    if (!el.hasAttribute('tabindex')) {
      el.setAttribute('tabindex', '-1');
    }
    el.focus({ preventScroll: true });
  };

  return (
    <PublicLayout activeRoute="home" onNavigate={onNavigate}>
      <div
        className="sh-container"
        style={{ paddingTop: '36px', paddingBottom: '64px', display: 'grid', gap: '40px' }}
      >
        {/* 1. HERO: EMPFANG, UNTERNEHMER-VORTEIL, EINFÜHRUNGS-SICHERHEIT & TRUST-SIEGEL */}
        <section
          aria-labelledby="sonar-home-hero-heading"
          className="sh-card"
          style={{ padding: '40px 32px' }}
        >
          <div className="sh-badge-sky" style={{ marginBottom: '16px' }}>
            Aus der Unternehmer-Praxis • Seit über 1 Jahr im täglichen Live-Betrieb
          </div>

          <h1
            id="sonar-home-hero-heading"
            style={{
              fontSize: 'clamp(30px, 4.2vw, 48px)',
              lineHeight: 1.12,
              fontWeight: 800,
              maxWidth: '880px',
              marginBottom: '16px',
            }}
          >
            Zeit gewinnen, unberechtigte Forderungen abwehren und jede Frist im Betrieb sicher beherrschen.
          </h1>

          <p
            style={{
              fontSize: '18px',
              lineHeight: 1.6,
              fontWeight: 600,
              color: SONAR_PALETTE.navyMid,
              maxWidth: '860px',
              marginBottom: '16px',
            }}
          >
            Entwickelt von aktiven Geschäftsführern gegen den täglichen Behörden-, Vertrags- und
            Papierkrieg – für spürbaren Haftungsschutz, saubere Liquidität und prüfungsfeste Akten.
          </p>

          <div
            style={{
              backgroundColor: SONAR_PALETTE.skySoft,
              border: `1px solid ${SONAR_PALETTE.skyBorder}`,
              borderRadius: '12px',
              padding: '14px 18px',
              marginBottom: '26px',
              maxWidth: '860px',
              fontSize: '15px',
              lineHeight: 1.55,
              fontWeight: 700,
              color: SONAR_PALETTE.navy,
            }}
          >
            Kein Systemwechsel nötig: SONAR läuft ab Tag 1 parallel zu Outlook, Gmail, Ihrem
            Steuerbüro und bestehenden Büro-Scannern mit – Ihre Mitarbeiter scannen Papierpost oder
            leiten E-Mails einfach weiter. In 10 Tagen schlüsselfertig eingerichtet.
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '28px' }}>
            <a
              href="/cockpit"
              onClick={(e) => handleSubpageClick(e, 'cockpit')}
              className="sh-btn-primary"
            >
              Zum SONAR Cockpit
            </a>

            <button
              type="button"
              onClick={() => scrollToSection('bereiche')}
              className="sh-btn-secondary"
            >
              Alle drei Tools entdecken
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('baukasten')}
              className="sh-btn-outline"
              style={{ minHeight: '46px', padding: '8px 20px', fontSize: '15px' }}
            >
              Preise &amp; Baukasten
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('zugang-anfragen')}
              className="sh-btn-outline"
              style={{ minHeight: '46px', padding: '8px 20px', fontSize: '15px' }}
            >
              Zugang anfragen
            </button>
          </div>

          <div
            style={{
              borderTop: `1px solid ${SONAR_PALETTE.line}`,
              paddingTop: '20px',
              marginBottom: '22px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '16px',
            }}
          >
            <div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: SONAR_PALETTE.ochre }}>
                100 % Praxiseinsatz
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Von aktiven Geschäftsführern im eigenen Tagesgeschäft gebaut und genutzt
              </div>
            </div>
            <div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                Glatter B2B-Baukasten
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Einheitliche Tarife ab 250 €/Mon. (-50 % Startvorteil) • Abrechnung nachträglich
              </div>
            </div>
            <div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                EU-datenschutzkonform
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                DSGVO-konforme Mandantentrennung, deutsche Backups &amp; null Werbe-Tracking
              </div>
            </div>
          </div>

          {/* ABMAHNSICHERE TECHNISCHE ARCHITEKTUR- & VERTRAUENS-SIEGEL DIREKT IM EINSTIEG */}
          <SonarTrustSeals />
        </section>

        {/* 2. TRUST-SEKTION: ECHTE ERGEBNISSE AUS DEM BETRIEBSALLTAG */}
        <section
          aria-labelledby="sonar-home-trust-heading"
          className="sh-card"
          style={{ padding: '34px 28px' }}
        >
          <div style={{ maxWidth: '820px', marginBottom: '24px' }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 800,
                color: SONAR_PALETTE.ochre,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '6px',
              }}
            >
              Aus der Praxis für die Praxis
            </div>
            <h2
              id="sonar-home-trust-heading"
              style={{ fontSize: '28px', fontWeight: 800, marginBottom: '8px' }}
            >
              Was passiert, wenn man Vorgänge und Zahlen im Betrieb selbst sauber gegenprüft
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Keine graue Theorie: Diese Ergebnisse stammen direkt aus dem laufenden Einsatz unserer
              Werkzeuge im eigenen Unternehmensalltag.
            </p>
          </div>

          <div className="sh-grid-3">
            {TRUST_CASES.map((item) => (
              <article
                key={item.title}
                style={{
                  backgroundColor: SONAR_PALETTE.surface,
                  border: `1px solid ${SONAR_PALETTE.line}`,
                  borderRadius: '14px',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: '12px',
                      fontWeight: 800,
                      color: SONAR_PALETTE.navyMid,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      marginBottom: '8px',
                    }}
                  >
                    {item.tag}
                  </div>

                  <div className="sh-badge-ochre" style={{ marginBottom: '12px' }}>
                    {item.result}
                  </div>

                  <h3 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '6px' }}>
                    {item.title}
                  </h3>

                  <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                    {item.detail}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <p
            style={{
              marginTop: '18px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: SONAR_PALETTE.navyMid,
              lineHeight: 1.5,
            }}
          >
            Hinweis zur Einordnung: Dokumentierte reale Vorgänge aus dem eigenen Geschäftsbetrieb.
            Ergebnisse im Einzelfall hängen stets von der jeweiligen Sach- und Aktenlage ab; die
            Werkzeuge ersetzen keine Rechts- oder Steuerberatung (§§ 2, 3 RDG / StBerG).
          </p>
        </section>

        {/* 3. DIE DREI TOOLS IM ÜBERBLICK – ALLE BUTTONS FÜHREN AUF DIE ERKLÄR-UNTERSEITEN */}
        <section id="bereiche" aria-labelledby="sonar-home-tools-heading">
          <div style={{ marginBottom: '20px', maxWidth: '780px' }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 800,
                color: SONAR_PALETTE.ochre,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '6px',
              }}
            >
              Drei Werkzeuge – ein Systemgedanke
            </div>
            <h2
              id="sonar-home-tools-heading"
              style={{ fontSize: '28px', fontWeight: 800, marginBottom: '6px' }}
            >
              Welche Bereiche Sie im SONAR Hub erwarten
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Ein Klick öffnet direkt die jeweilige Übersichtsseite mit allen Funktionen, Abläufen
              und Einstiegsmöglichkeiten.
            </p>
          </div>

          <div className="sh-grid-3">
            {HUB_TOOLS.map((tool) => (
              <article
                key={tool.id}
                className="sh-card"
                style={{
                  padding: '26px 24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '380px',
                }}
              >
                <div>
                  <div className="sh-badge-sky" style={{ marginBottom: '14px' }}>
                    {tool.badge}
                  </div>

                  <h3
                    style={{
                      fontSize: '23px',
                      fontWeight: 800,
                      marginBottom: '10px',
                      minHeight: '32px',
                    }}
                  >
                    {tool.title}
                  </h3>

                  <p
                    style={{
                      fontSize: '15px',
                      fontWeight: 600,
                      color: SONAR_PALETTE.navyMid,
                      minHeight: '74px',
                      marginBottom: '16px',
                    }}
                  >
                    {tool.summary}
                  </p>

                  <ul
                    style={{
                      margin: '0 0 24px',
                      paddingLeft: '18px',
                      display: 'grid',
                      gap: '8px',
                      fontSize: '14.5px',
                      fontWeight: 700,
                      color: SONAR_PALETTE.navy,
                      minHeight: '96px',
                    }}
                  >
                    {tool.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>

                <a
                  href={tool.href}
                  onClick={(e) => handleSubpageClick(e, tool.id)}
                  className="sh-btn-primary"
                  style={{
                    width: '100%',
                    height: 'auto',
                    minHeight: '46px',
                    padding: '10px 18px',
                    fontSize: '14.5px',
                  }}
                >
                  {tool.ctaText}
                </a>
              </article>
            ))}
          </div>
        </section>

        {/* 4. EINHEITLICHER SONAR-BAUKASTEN & KONDITIONEN (100 % GLATTE B2B-NETTOPREISE) */}
        <section
          id="baukasten"
          aria-labelledby="sonar-home-pricing-heading"
          className="sh-card"
          style={{ padding: '34px 28px' }}
        >
          <div style={{ maxWidth: '840px', marginBottom: '22px' }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 800,
                color: SONAR_PALETTE.ochre,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '6px',
              }}
            >
              Einheitlicher Baukasten für alle drei Werkzeuge • 100 % glatte B2B-Nettopreise
            </div>
            <h2
              id="sonar-home-pricing-heading"
              style={{ fontSize: '28px', fontWeight: 800, marginBottom: '8px' }}
            >
              Transparente Konditionen nach dem Hetzner-Prinzip – ohne versteckte Kostenfallen
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Einmal schlüsselfertig in 10 Tagen eingerichtet, monatlich erst nachträglich zum 1. des
              Folgemonats per strukturierter ZUGFeRD-E-Rechnung (EN16931) abgerechnet – ohne
              Kreditkarten- oder Lastschriftzwang.
            </p>
          </div>

          {/* MONATSLIZENZEN JE TOOL (BRONZE / SILBER / GOLD) */}
          <div className="sh-grid-3" style={{ marginBottom: '20px' }}>
            {BAUKASTEN_TIERS.map((tier) => (
              <article
                key={tier.name}
                style={{
                  backgroundColor: SONAR_PALETTE.surface,
                  border: `1px solid ${SONAR_PALETTE.line}`,
                  borderRadius: '14px',
                  padding: '22px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div>
                  <div className="sh-badge-sky" style={{ marginBottom: '10px' }}>
                    {tier.seats}
                  </div>
                  <h3 style={{ fontSize: '21px', fontWeight: 800, marginBottom: '6px' }}>
                    Tarif {tier.name}
                  </h3>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: '8px',
                      flexWrap: 'wrap',
                      marginBottom: '4px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '28px',
                        fontWeight: 800,
                        color: SONAR_PALETTE.ochre,
                      }}
                    >
                      ab {tier.promo}
                    </span>
                    <span
                      style={{
                        fontSize: '13.5px',
                        fontWeight: 700,
                        color: SONAR_PALETTE.navyMid,
                      }}
                    >
                      / Mon. im Startvorteil
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: '13.5px',
                      fontWeight: 700,
                      color: SONAR_PALETTE.navy,
                      marginBottom: '10px',
                    }}
                  >
                    Regulär {tier.regular} netto / Monat je Tool • +50 €/Mon. je Extra-Zugang
                  </div>
                  <p style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                    {tier.detail}
                  </p>
                </div>
              </article>
            ))}
          </div>

          {/* SETUP-BAUKASTEN & LAUFZEIT-/STARTVORTEILE */}
          <div className="sh-grid-2" style={{ marginBottom: '18px' }}>
            <div
              style={{
                backgroundColor: SONAR_PALETTE.surface,
                border: `1px solid ${SONAR_PALETTE.line}`,
                borderRadius: '14px',
                padding: '20px 22px',
              }}
            >
              <div className="sh-badge-sky" style={{ marginBottom: '10px' }}>
                Schlüsselfertiges 10-Tage-Setup (100 % Vorkasse)
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '8px' }}>
                Modularer Einrichtungs-Baukasten
              </h3>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: '18px',
                  display: 'grid',
                  gap: '6px',
                  fontSize: '14px',
                  fontWeight: 600,
                  color: SONAR_PALETTE.navyMid,
                }}
              >
                <li>
                  <strong style={{ color: SONAR_PALETTE.navy }}>1. SONAR-Tool (inkl. 1. Firma):</strong>{' '}
                  3.500 € einmalig (Domain-/Mail-Anbindung, Scanner, Fax &amp; Team-Einweisung)
                </li>
                <li>
                  <strong style={{ color: SONAR_PALETTE.navy }}>Jedes weitere SONAR-Tool:</strong>{' '}
                  +1.500 € (2 Tools = 5.000 € • alle 3 Tools = 6.500 €)
                </li>
                <li>
                  <strong style={{ color: SONAR_PALETTE.navy }}>Jede zusätzliche Firma:</strong>{' '}
                  +500 € einmalig • <strong style={{ color: SONAR_PALETTE.navy }}>Enterprise / Eigenbetrieb (BYOK):</strong> ab 24.000 €
                </li>
                <li>
                  <strong style={{ color: SONAR_PALETTE.navy }}>Flexible Zusatzpakete bei Spitzenlast:</strong>{' '}
                  +10 KI-Tiefenläufe = 40 € • +100 Fax-Seiten = 20 € • +100 KI-Scans = 15 €
                </li>
              </ul>
            </div>

            <div
              style={{
                backgroundColor: SONAR_PALETTE.surface,
                border: `1px solid ${SONAR_PALETTE.line}`,
                borderRadius: '14px',
                padding: '20px 22px',
              }}
            >
              <div className="sh-badge-ochre" style={{ marginBottom: '10px' }}>
                Startvorteile &amp; faire Kündigungsregeln
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '8px' }}>
                Volle Flexibilität oder 50 % Einführungsvorteil
              </h3>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: '18px',
                  display: 'grid',
                  gap: '6px',
                  fontSize: '14px',
                  fontWeight: 600,
                  color: SONAR_PALETTE.navyMid,
                }}
              >
                <li>
                  <strong style={{ color: SONAR_PALETTE.navy }}>Ohne Rabatt:</strong>{' '}
                  Ab Monat 1 jederzeit monatlich kündbar (1 Monat Frist zum Monatsende)
                </li>
                <li>
                  <strong style={{ color: SONAR_PALETTE.navy }}>Erste 10 Beta-Tester (SONAR Cockpit):</strong>{' '}
                  0 € Setup + -50 % in Monat 1–6 (12 Monate Mindestlaufzeit, ab Monat 13 monatlich kündbar)
                </li>
                <li>
                  <strong style={{ color: SONAR_PALETTE.navy }}>Frühbucher bis 15.01.2027:</strong>{' '}
                  3.500 € Setup + -50 % in Monat 1–6 (12 Monate Mindestlaufzeit, ab Monat 13 monatlich kündbar)
                </li>
                <li>
                  <strong style={{ color: SONAR_PALETTE.navy }}>Managercockpit-Kombi:</strong>{' '}
                  Mit Setup volle 12 Monate -50 % Lizenzvorteil (Monat 1–12; ab Monat 13 monatlich kündbar)
                </li>
              </ul>
            </div>
          </div>

          <p style={{ fontSize: '12.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid, margin: 0 }}>
            Alle Preisangaben verstehen sich als glatte B2B-Nettopreise zzgl. gesetzlicher
            Umsatzsteuer ausschließlich für gewerbliche Kunden, Freiberufler und juristische Personen
            (§ 14 BGB).
          </p>
        </section>

        {/* 5. EU-DATENSCHUTZ, BARRIEREFREIHEIT & UMWELTBEWUSST PAPIERLOS ARBEITEN */}
        <section
          aria-labelledby="sonar-home-standards-heading"
          className="sh-card"
          style={{ padding: '34px 28px' }}
        >
          <div style={{ maxWidth: '820px', marginBottom: '22px' }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 800,
                color: SONAR_PALETTE.ochre,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '6px',
              }}
            >
              EU-Datenschutz, Barrierefreiheit &amp; Umweltverantwortung
            </div>
            <h2
              id="sonar-home-standards-heading"
              style={{ fontSize: '28px', fontWeight: 800, marginBottom: '8px' }}
            >
              Rechtssicher nach EU-Maßstäben – zugänglich und konsequent papierlos im Betrieb
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Moderne Unternehmensführung bedeutet für uns dreierlei: kompromissloser Schutz
              sensibler Betriebsdaten, barrierearme Bedienbarkeit für jeden Arbeitsplatz und
              ressourcenschonendes Arbeiten ohne Papierverschwendung.
            </p>
          </div>

          <div className="sh-grid-2" style={{ marginBottom: '22px' }}>
            {STANDARDS_ITEMS.map((std) => (
              <div
                key={std.title}
                style={{
                  backgroundColor: SONAR_PALETTE.surface,
                  border: `1px solid ${SONAR_PALETTE.line}`,
                  borderRadius: '14px',
                  padding: '20px 22px',
                }}
              >
                <div className="sh-badge-sky" style={{ marginBottom: '10px' }}>
                  {std.badge}
                </div>
                <h3 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '6px' }}>
                  {std.title}
                </h3>
                <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                  {std.text}
                </p>
              </div>
            ))}
          </div>

          <div
            style={{
              backgroundColor: SONAR_PALETTE.skySoft,
              border: `1px solid ${SONAR_PALETTE.skyBorder}`,
              borderRadius: '12px',
              padding: '20px 24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <p
              style={{
                fontSize: '15px',
                fontWeight: 700,
                color: SONAR_PALETTE.navy,
                maxWidth: '680px',
              }}
            >
              Bereit, Ihren Betrieb ohne Systemwechsel, Papierstapel und Fristendruck neu zu ordnen?
            </p>
            <button
              type="button"
              onClick={() => scrollToSection('zugang-anfragen')}
              className="sh-btn-primary"
            >
              Zugang anfragen
            </button>
          </div>
        </section>

        {/* 6. ANFRAGEFORMULAR (ZIEL FÜR ALLE "ZUGANG ANFRAGEN"-BUTTONS) */}
        <PublicAccessForm defaultArea="cockpit" onNavigate={onNavigate} />
      </div>
    </PublicLayout>
  );
}
