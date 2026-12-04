// src/components/PublicManagerPage.tsx
// Öffentliche Produkt-Unterseite für das SONAR Managercockpit (sonar-hub.de/managercockpit):
// - Klares 3-Farben-Design inkl. 6 Führungs-Bausteinen, 3-Schritte-Start & Zugangsformular
// - Abmahnsichere technische Architektur- & Vertrauens-Siegel (§ 5 UWG & B2B § 14 BGB konform)
// - Barrierearm nach BFSG / BITV 2.0 / WCAG 2.1 AA (Landmark-Semantik, Tastaturfokus, Bewegungs-Stopp & Zoom-Schutz)

import PublicLayout, {
  PublicAccessForm,
  SonarTrustSeals,
  SONAR_PALETTE,
  type PublicRoute,
} from './PublicLayout';

interface PublicManagerPageProps {
  onNavigate: (target: PublicRoute, anchorId?: string) => void;
}

const MANAGER_FEATURES = [
  {
    title: '1. Aufgaben & Wiedervorlagen im Griff',
    text: 'Klare Zuständigkeiten und Fälligkeiten für Geschäftsführung und Team – überfällige Punkte fallen sofort auf, bevor etwas anbrennt.',
  },
  {
    title: '2. Einnahmen, Ausgaben & Zahlenfluss',
    text: 'Umsätze, laufende Ausgaben und erwartete Zuflüsse übersichtlich an einer Stelle verfolgen, ohne erst auf Monatsauswertungen zu warten.',
  },
  {
    title: '3. Direkter Team-Chat ohne Handy-Ablenkung',
    text: 'Schnelle Nachrichten an das gesamte Team oder vertraulich 1-zu-1 im Betrieb – sauber getrennt von privaten Messenger-Gruppen.',
  },
  {
    title: '4. Klare Wochen-Prioritäten für Chefs',
    text: 'Statt fünf offener Tabellen sehen Sie morgens mit einem Blick, welche Aufgaben und Zahlungen heute Vorrang haben.',
  },
  {
    title: '5. Feste Rollen im Kernteam',
    text: 'Jedes Teammitglied arbeitet im geschützten Bereich mit klarem Namen und klaren Aufgaben – ohne fremde Einblicke.',
  },
  {
    title: '6. Perfekte Ergänzung im SONAR-Verbund',
    text: 'Während das SONAR Cockpit Akten & Post regelt und das Fördercockpit Zuschüsse begleitet, hält das Managercockpit intern den Laden zusammen.',
  },
];

const MANAGER_STEPS = [
  {
    step: 'Schritt 1',
    title: 'Kernteam & Bereiche festlegen',
    text: 'Geschäftsführung und wichtige Schlüsselpersonen erhalten ihren festen Zugang zur gemeinsamen Schaltzentrale.',
  },
  {
    step: 'Schritt 2',
    title: 'Offene Punkte & Zahlen bündeln',
    text: 'Laufende Aufgaben, Termine und wichtige Zahlungsbewegungen wandern aus losen Notizen in eine klare Übersicht.',
  },
  {
    step: 'Schritt 3',
    title: 'Täglich in Minuten statt Stunden steuern',
    text: 'Kurzer Blick ins Dashboard, direkte Rückfrage im Team-Kanal – und jeder weiß genau, was zu tun ist.',
  },
];

function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem('sonar_a11y_reduce_motion') === '1') return true;
  } catch (_e) {
    // Privatmodus ignorieren
  }
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export default function PublicManagerPage({ onNavigate }: PublicManagerPageProps) {
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;

    const behavior: ScrollBehavior = prefersReducedMotionNow() ? 'auto' : 'smooth';
    el.scrollIntoView({ behavior });

    if (id === 'zugang-anfragen') {
      const firstSelect = document.getElementById('sonar-field-area');
      if (firstSelect) {
        firstSelect.focus({ preventScroll: true });
        return;
      }
    }

    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  };

  return (
    <PublicLayout activeRoute="managercockpit" onNavigate={onNavigate}>
      <div
        className="sh-container"
        style={{ paddingTop: '36px', paddingBottom: '64px', display: 'grid', gap: '40px' }}
      >
        {/* HERO INKL. TECHNISCHER VERTRAUENS-SIEGEL */}
        <section aria-labelledby="sonar-manager-hero-heading" className="sh-card" style={{ padding: '38px 30px' }}>
          <div className="sh-badge-sky" style={{ marginBottom: '16px' }}>
            Interne Schaltzentrale für Inhaber, Geschäftsführer &amp; Kernteams
          </div>

          <h1
            id="sonar-manager-hero-heading"
            style={{
              fontSize: 'clamp(28px, 4vw, 44px)',
              lineHeight: 1.13,
              fontWeight: 800,
              maxWidth: '860px',
              marginBottom: '14px',
            }}
          >
            Aufgaben, Zahlen und Team-Absprachen klar an einem Platz – statt verstreut in zehn Chats.
          </h1>

          <p
            style={{
              fontSize: '17px',
              fontWeight: 600,
              color: SONAR_PALETTE.navyMid,
              maxWidth: '840px',
              marginBottom: '26px',
            }}
          >
            Im stressigen Tagesgeschäft gehen wichtige Aufgaben oft zwischen Zurufen, Zetteln und
            Handy-Nachrichten unter. Das{' '}
            <strong style={{ color: SONAR_PALETTE.navy }}>SONAR Managercockpit</strong> bündelt
            offene Punkte, Zahlungsüberblick und direkte Team-Kommunikation in einer schlanken
            Oberfläche ohne überflüssigen Ballast.
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '24px' }}>
            <button
              type="button"
              onClick={() => scrollToSection('zugang-anfragen')}
              className="sh-btn-primary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 22px' }}
            >
              Zugang anfragen
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('funktionen')}
              className="sh-btn-secondary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 20px' }}
            >
              Funktionen im Überblick
            </button>
          </div>

          <div
            style={{
              borderTop: `1px solid ${SONAR_PALETTE.line}`,
              paddingTop: '18px',
              marginBottom: '22px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px',
            }}
          >
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: SONAR_PALETTE.ochre }}>
                Null Tool-Wildwuchs
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Aufgaben, Zahlen &amp; Team-Chat sauber unter einem Dach
              </div>
            </div>
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                Für Macher gebaut
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                In 2 Minuten verstanden – ohne Schulungs-Marathon fürs Team
              </div>
            </div>
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                Klare Abgrenzung
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Eigener geschützter Team-Bereich ohne Ablenkung von außen
              </div>
            </div>
          </div>

          {/* ABMAHNSICHERE TECHNISCHE ARCHITEKTUR- & VERTRAUENS-SIEGEL (§ 5 UWG KONFORM) */}
          <div style={{ borderTop: `1px solid ${SONAR_PALETTE.line}`, paddingTop: '20px' }}>
            <SonarTrustSeals />
          </div>
        </section>

        {/* 6 BAUSTEINE + ZWISCHEN-CTA */}
        <section id="funktionen" aria-labelledby="sonar-manager-features-heading">
          <div style={{ maxWidth: '780px', marginBottom: '22px' }}>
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
              Überblick im Tagesgeschäft
            </div>
            <h2 id="sonar-manager-features-heading" style={{ fontSize: '28px', fontWeight: 800, marginBottom: '6px' }}>
              Wie das SONAR Managercockpit Ihren Führungsalltag entlastet
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Reduziert auf genau die Dinge, die ein Geschäftsführer im laufenden Betrieb wirklich
              steuern muss.
            </p>
          </div>

          <div className="sh-grid-3" style={{ marginBottom: '24px' }}>
            {MANAGER_FEATURES.map((item) => (
              <article
                key={item.title}
                className="sh-card"
                style={{ padding: '22px', display: 'grid', gap: '8px', alignContent: 'start' }}
              >
                <h3 style={{ fontSize: '16.5px', fontWeight: 800 }}>{item.title}</h3>
                <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                  {item.text}
                </p>
              </article>
            ))}
          </div>

          <div
            className="sh-card"
            style={{
              backgroundColor: SONAR_PALETTE.skySoft,
              borderColor: SONAR_PALETTE.skyBorder,
              padding: '24px 28px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div>
              <h3 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '4px' }}>
                Sie wollen Ihr Kernteam ebenso klar und ruhig aufstellen?
              </h3>
              <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Sprechen Sie uns an – wir zeigen Ihnen, wie das Managercockpit für Ihren Betrieb
                eingerichtet werden kann.
              </p>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection('zugang-anfragen')}
              className="sh-btn-primary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 22px' }}
            >
              Zugang anfragen
            </button>
          </div>
        </section>

        {/* 3 SCHRITTE */}
        <section aria-labelledby="sonar-manager-steps-heading" className="sh-card" style={{ padding: '32px 28px' }}>
          <div style={{ maxWidth: '760px', marginBottom: '22px' }}>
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
              Schneller Start
            </div>
            <h2 id="sonar-manager-steps-heading" style={{ fontSize: '28px', fontWeight: 800 }}>
              So bringt das Managercockpit Ruhe in die Führung
            </h2>
          </div>

          <div className="sh-grid-3">
            {MANAGER_STEPS.map((s) => (
              <div
                key={s.step}
                style={{
                  backgroundColor: SONAR_PALETTE.surface,
                  border: `1px solid ${SONAR_PALETTE.line}`,
                  borderRadius: '12px',
                  padding: '20px',
                }}
              >
                <div className="sh-badge-ochre" style={{ marginBottom: '10px' }}>
                  {s.step}
                </div>
                <h3 style={{ fontSize: '16.5px', fontWeight: 800, marginBottom: '6px' }}>
                  {s.title}
                </h3>
                <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                  {s.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* TRANSPARENTER B2B- & NUTZUNGSHINWEIS (§ 14 BGB / DSGVO / RDG & StBerG) */}
        <section
          aria-labelledby="sonar-manager-legal-heading"
          className="sh-card"
          style={{
            backgroundColor: SONAR_PALETTE.ochreSoft,
            borderColor: SONAR_PALETTE.ochreBorder,
            borderWidth: '1.5px',
            padding: '22px 26px',
          }}
        >
          <h2
            id="sonar-manager-legal-heading"
            style={{ fontSize: '17.5px', fontWeight: 800, color: SONAR_PALETTE.ochre, marginBottom: '6px' }}
          >
            Transparenter Hinweis zum Einsatz im Geschäftsbetrieb
          </h2>
          <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navy, lineHeight: 1.6 }}>
            Das SONAR Managercockpit richtet sich ausschließlich an gewerbliche Unternehmen,
            Selbstständige und Betriebe (§ 14 BGB) und dient der internen Aufgaben-, Liquiditäts-
            und Team-Koordination in mandantengetrennten Arbeitsbereichen. Es ersetzt weder die
            laufende Finanzbuchhaltung noch eine individuelle Steuer- oder Rechtsberatung (§§ 2, 3
            RDG / StBerG).
          </p>
        </section>

        {/* FORMULAR */}
        <PublicAccessForm
          defaultArea="managercockpit"
          onNavigate={onNavigate}
          title="SONAR Managercockpit für Ihren Betrieb anfragen"
          subtitle="Tragen Sie kurz Ihre Kontaktdaten ein – wir melden uns persönlich zur Abstimmung Ihres Zugangs."
        />
      </div>
    </PublicLayout>
  );
}