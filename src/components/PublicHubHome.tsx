// src/components/PublicHubHome.tsx
// Öffentliche Hauptseite (sonar-hub.de):
// - Praxis-Trust (inkl. abmahnsicherer §-5-UWG-Einordnung), technische Vertrauens-Siegel,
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
      'Behördenpost, Verträge, Fristen sowie direkter E-Mail- und Fax-Versand mit Sendebericht sauber an einem Platz.',
    bullets: [
      'Alle Eingänge, Akten & Fristen sofort im Blick',
      'Schreiben vorbereiten & direkt mit Nachweis versenden',
      'Klare Monatspakete ab 250 € netto (0 € Einrichtung)',
    ],
    ctaText: 'Zum SONAR Cockpit',
  },
  {
    id: 'foerdercockpit',
    href: '/foerdercockpit',
    badge: 'Zuschüsse & Nachweise',
    title: 'SONAR Fördercockpit',
    summary:
      'Beratungs- und Digitalisierungsförderung strukturiert abwickeln – mit festen Schritten, Fristen und geordneten Nachweisen.',
    bullets: [
      'Klare Schrittfolge vom Antrag bis zum Verwendungsnachweis',
      'Unterlagen zentral gebündelt statt E-Mail-Pingpong',
      'Saubere Zusammenarbeit zwischen Betrieb und Beratung',
    ],
    ctaText: 'Zum SONAR Fördercockpit',
  },
  {
    id: 'managercockpit',
    href: '/managercockpit',
    badge: 'Aufgaben, Zahlen & Team',
    title: 'SONAR Managercockpit',
    summary:
      'Tagesgeschäft, offene Wiedervorlagen, Zahlungsflüsse und interne Team-Abstimmung übersichtlich in einer Zentrale.',
    bullets: [
      'Aufgaben & Zuständigkeiten ohne Reibungsverluste',
      'Einnahmen, Ausgaben & Projektstände auf einen Blick',
      'Direkte Abstimmung im Team ohne Tool-Chaos',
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
    tag: 'Kassen & Berufsgenossenschaft',
    result: 'Doppelbescheide schriftlich aufgehoben',
    title: 'Doppelte Registrierungen im System aufgedeckt',
    detail:
      'Doppelt vergebene Unternehmensnummern und vermischte Beitragsbescheide sauber geordnet und überzählige Bescheide aufheben lassen.',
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

const STANDARDS_ITEMS = [
  {
    badge: 'EU-Datenschutz & DSGVO',
    title: 'Datenschutzkonform nach strengem EU-Standard',
    text: 'Klare Verarbeitung nach europäischem Datenschutzrecht – ohne Werbe-Tracker, ohne Datenverkauf und ohne verstecktes Nutzer-Profiling.',
  },
  {
    badge: 'Mandantentrennung',
    title: 'Geschützte Betriebs- & Geschäftsdaten',
    text: 'Jeder Betrieb arbeitet in seinem klar abgetrennten Bereich; vertrauliche Stammdaten werden vor externen Prüfschritten automatisch geschützt.',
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
    text: 'Digitale Fallakten, Online-Unterschrift sowie direkter E-Mail- und E-Fax-Versand sparen tausende Blatt Papier, Toner und physische Postwege.',
  },
  {
    badge: 'Saubere Architektur',
    title: 'Schlanke Abläufe statt aufgeblähter Systeme',
    text: 'Kurze digitale Wege, schnelle Ladezeiten und gebündelte Werkzeuge sparen im Betriebsalltag spürbar Zeit, Energie und unnötige Fahrten.',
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
        {/* 1. HERO: EMPFANG, ÜBERBLICK & TECHNISCHE VERTRAUENS-SIEGEL */}
        <section
          aria-labelledby="sonar-home-hero-heading"
          className="sh-card"
          style={{ padding: '40px 32px' }}
        >
          <div className="sh-badge-sky" style={{ marginBottom: '16px' }}>
            Aus der Unternehmer-Praxis • Seit über 1 Jahr im Live-Betrieb
          </div>

          <h1
            id="sonar-home-hero-heading"
            style={{
              fontSize: 'clamp(30px, 4.2vw, 48px)',
              lineHeight: 1.12,
              fontWeight: 800,
              maxWidth: '860px',
              marginBottom: '16px',
            }}
          >
            Schluss mit Papierkrieg, Fristendruck und teurem Blindflug im Betrieb.
          </h1>

          <p
            style={{
              fontSize: '18px',
              lineHeight: 1.6,
              fontWeight: 600,
              color: SONAR_PALETTE.navyMid,
              maxWidth: '840px',
              marginBottom: '26px',
            }}
          >
            Entwickelt von Geschäftsführer-Unternehmern für den eigenen Alltag im Betrieb – klar
            strukturiert, praxistauglich und direkt über den SONAR Hub gebündelt.
          </p>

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
                Von aktiven Geschäftsführern im eigenen Tagesgeschäft genutzt
              </div>
            </div>
            <div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                EU-datenschutzkonform
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                DSGVO-konforme Struktur, Mandantentrennung &amp; null Werbe-Tracking
              </div>
            </div>
            <div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                Papierlos &amp; sauber
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Ressourcenschonend digital arbeiten ohne Akten- und Druckerschlacht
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
                  minHeight: '370px',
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

        {/* 4. EU-DATENSCHUTZ, BARRIEREFREIHEIT & UMWELTBEWUSST PAPIERLOS ARBEITEN */}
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
              Bereit, Ihren Betrieb ohne Papierstapel und Fristendruck neu zu ordnen?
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

        {/* 5. ANFRAGEFORMULAR (ZIEL FÜR ALLE "ZUGANG ANFRAGEN"-BUTTONS) */}
        <PublicAccessForm defaultArea="cockpit" onNavigate={onNavigate} />
      </div>
    </PublicLayout>
  );
}
