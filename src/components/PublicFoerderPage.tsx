// src/components/PublicFoerderPage.tsx
// Öffentliche Produkt-Unterseite für das SONAR Fördercockpit (sonar-hub.de/foerdercockpit):
// - Klares 3-Farben-Design inkl. 6 Praxis-Bausteinen, 4-Schritte-Ablauf & Förder-Zugangsformular
// - Abmahnsichere technische Architektur- & Vertrauens-Siegel (§ 5 UWG, B2B § 14 BGB & Art. 50 EU-KI-VO konform)
// - Barrierearm nach BFSG / BITV 2.0 / WCAG 2.1 AA (Landmark-Semantik, Tastaturfokus, Bewegungs-Stopp & Zoom-Schutz)

import PublicLayout, {
  PublicAccessForm,
  SonarTrustSeals,
  SONAR_PALETTE,
  type PublicRoute,
} from './PublicLayout';
import { buildSubdomainAppUrl } from '../utils/affiliate';

interface PublicFoerderPageProps {
  onNavigate: (target: PublicRoute, anchorId?: string) => void;
}

const FOERDER_FEATURES = [
  {
    title: '1. Fester Fahrplan statt Förder-Dschungel',
    text: 'Vom ersten Vorab-Check über die Antragstellung bis zum Verwendungsnachweis sehen Sie jederzeit klar, welcher Schritt gerade läuft.',
  },
  {
    title: '2. Alle Nachweise an einem einzigen Ort',
    text: 'Gewerbeanmeldung, Jahresabschlüsse, Erklärungen und Verträge liegen geordnet im Vorgang – Schluss mit zehnfachem E-Mail-Versand.',
  },
  {
    title: '3. Digitale Unterschrift direkt am Bildschirm',
    text: 'Verträge, Vollmachten und Bestätigungen unterschreiben Sie direkt online am PC, Tablet oder Smartphone – ohne Ausdrucken und Einscannen.',
  },
  {
    title: '4. Fristen-Schutz für Bewilligung & Abruf',
    text: 'Wichtige Abgabe- und Nachweisfristen werden laufend überwacht, damit kein bewilligter Zuschuss wegen verspäteter Unterlagen verfällt.',
  },
  {
    title: '5. Klare Brücke zwischen Betrieb & Berater',
    text: 'Geschäftsführung, Buchhaltung und Förderberater arbeiten im selben geordneten Portal – jeder sieht sofort, was noch offen ist.',
  },
  {
    title: '6. Prüfungsfeste Dokumentation auf Abruf',
    text: 'Beratungsinhalte, Projektschritte und Abschlussberichte werden sauber erfasst, damit Rückfragen der Prüfstellen gar nicht erst entstehen.',
  },
];

const FOERDER_STEPS = [
  {
    step: 'Schritt 1',
    title: 'Förderfähigkeit & Eckdaten klären',
    text: 'Unternehmensdaten kurz eintragen und prüfen, welche Beratungs- oder Digitalisierungszuschüsse zu Ihrem Vorhaben passen.',
  },
  {
    step: 'Schritt 2',
    title: 'Zugang zum Mandantenportal starten',
    text: 'Sie erhalten Ihren geschützten Portalzugang, sehen alle Schritte im Klartext und laden benötigte Belege direkt hoch.',
  },
  {
    step: 'Schritt 3',
    title: 'Projekt & Beratung geordnet durchführen',
    text: 'Während Sie im Betrieb vorankommen, laufen Meilensteine, Zeiten und Zwischenstände sauber dokumentiert im Hintergrund mit.',
  },
  {
    step: 'Schritt 4',
    title: 'Nachweise einreichen & Zuschuss sichern',
    text: 'Alle unterschriebenen Unterlagen und Berichte liegen vollständig bereit, damit die Auszahlung ohne Formfehler durchläuft.',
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

export default function PublicFoerderPage({ onNavigate }: PublicFoerderPageProps) {
  const scrollToForm = () => {
    const el = document.getElementById('zugang-anfragen');
    if (!el) return;

    const behavior: ScrollBehavior = prefersReducedMotionNow() ? 'auto' : 'smooth';
    el.scrollIntoView({ behavior });

    const firstSelect = document.getElementById('sonar-field-area');
    if (firstSelect) {
      firstSelect.focus({ preventScroll: true });
    } else {
      if (!el.hasAttribute('tabindex')) {
        el.setAttribute('tabindex', '-1');
      }
      el.focus({ preventScroll: true });
    }
  };

  return (
    <PublicLayout
      activeRoute="foerdercockpit"
      onNavigate={onNavigate}
      loginApp="foerder"
      loginLabel="Förder-Login"
      ctaLabel="Förderzugang anfragen"
    >
      <div
        className="sh-container"
        style={{ paddingTop: '36px', paddingBottom: '64px', display: 'grid', gap: '40px' }}
      >
        {/* HERO INKL. TECHNISCHER VERTRAUENS-SIEGEL */}
        <section
          aria-labelledby="sonar-foerder-hero-heading"
          className="sh-card"
          style={{ padding: '38px 30px' }}
        >
          <div className="sh-badge-sky" style={{ marginBottom: '16px' }}>
            Zuschüsse &amp; Beratungsförderung für kleine und mittlere Betriebe
          </div>

          <h1
            id="sonar-foerder-hero-heading"
            style={{
              fontSize: 'clamp(28px, 4vw, 44px)',
              lineHeight: 1.13,
              fontWeight: 800,
              maxWidth: '860px',
              marginBottom: '14px',
            }}
          >
            Fördergelder für Ihren Betrieb nutzen – ohne Zettelwirtschaft und Behörden-Frust.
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
            Viele Betriebe verschenken bares Geld für Beratung, Organisation und Digitalisierung,
            weil ihnen die Zeit für Anträge, Formulare und Fristen fehlt. Das{' '}
            <strong style={{ color: SONAR_PALETTE.navy }}>SONAR Fördercockpit</strong> führt Sie und
            Ihren Berater Schritt für Schritt durch den gesamten Ablauf – vom ersten Check bis zum
            fertigen Nachweis.
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '24px' }}>
            <button
              type="button"
              onClick={scrollToForm}
              className="sh-btn-primary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 22px' }}
            >
              Förder-Einstieg &amp; Zugang anfragen
            </button>
            <a
              href={buildSubdomainAppUrl('foerder')}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Zum Portal-Login unter foerder.sonar-hub.de (öffnet in neuem Tab)"
              className="sh-btn-secondary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 20px' }}
            >
              Zum Portal-Login (foerder.sonar-hub.de)
            </a>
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
                Klare Etappen
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Jeder Schritt verständlich erklärt – kein Rätselraten bei Formularen
              </div>
            </div>
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                Papierlos unterschreiben
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Verträge &amp; Nachweise direkt im Browser gegenzeichnen
              </div>
            </div>
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                Volle Übersicht
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Alle Uploads, Nachrichten &amp; Fristen zentral im Mandantenportal
              </div>
            </div>
          </div>

          {/* ABMAHNSICHERE TECHNISCHE ARCHITEKTUR- & VERTRAUENS-SIEGEL (§ 5 UWG KONFORM) */}
          <div style={{ borderTop: `1px solid ${SONAR_PALETTE.line}`, paddingTop: '20px' }}>
            <SonarTrustSeals />
          </div>
        </section>

        {/* 6 PRAXIS-BAUSTEINE + ZWISCHEN-CTA */}
        <section aria-labelledby="sonar-foerder-features-heading">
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
              Ordnung im Förderprozess
            </div>
            <h2
              id="sonar-foerder-features-heading"
              style={{ fontSize: '28px', fontWeight: 800, marginBottom: '6px' }}
            >
              Was Ihnen das SONAR Fördercockpit im Alltag abnimmt
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Gebaut für Unternehmer, die Ergebnisse im Betrieb sehen wollen statt Ordner voller
              Antragspapier.
            </p>
          </div>

          <div className="sh-grid-3" style={{ marginBottom: '24px' }}>
            {FOERDER_FEATURES.map((item) => (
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
                Sie möchten wissen, ob Ihr Vorhaben förderfähig ist oder das Portal nutzen?
              </h3>
              <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Fragen Sie jetzt unverbindlich Ihren Einstieg an – wir klären gemeinsam die nächsten
                Schritte.
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToForm}
              className="sh-btn-primary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 22px' }}
            >
              Jetzt unverbindlich anfragen
            </button>
          </div>
        </section>

        {/* 4 SCHRITTE */}
        <section
          aria-labelledby="sonar-foerder-steps-heading"
          className="sh-card"
          style={{ padding: '32px 28px' }}
        >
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
              Klarer Ablauf
            </div>
            <h2 id="sonar-foerder-steps-heading" style={{ fontSize: '28px', fontWeight: 800 }}>
              In 4 geordneten Schritten durch das Förderprojekt
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: '16px',
            }}
          >
            {FOERDER_STEPS.map((s) => (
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

        {/* HINWEISKASTEN (§ 5 UWG, B2B § 14 BGB, ART. 50 EU-KI-VO & RDG/StBerG) */}
        <section
          aria-labelledby="sonar-foerder-legal-heading"
          className="sh-card"
          style={{
            backgroundColor: SONAR_PALETTE.ochreSoft,
            borderColor: SONAR_PALETTE.ochreBorder,
            borderWidth: '1.5px',
            padding: '22px 26px',
          }}
        >
          <h2
            id="sonar-foerder-legal-heading"
            style={{ fontSize: '17.5px', fontWeight: 800, color: SONAR_PALETTE.ochre, marginBottom: '6px' }}
          >
            Transparenter Hinweis zu Förderverfahren &amp; Beratung
          </h2>
          <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navy, lineHeight: 1.6 }}>
            Das SONAR Fördercockpit richtet sich ausschließlich an gewerbliche Unternehmen und
            Freiberufler (§ 14 BGB) und strukturiert Unterlagen, Fristen und Projektschritte für
            Betriebe und Berater. Die Entscheidung über Bewilligung und Auszahlung von Fördermitteln
            liegt stets im freien bzw. richtliniengebundenen Ermessen der jeweils zuständigen
            Bewilligungsbehörde (keine Bewilligungsgarantie). Etwaige KI-gestützte Berichts- und
            Textvorlagen stehen unter menschlicher Prüfung und Freigabe (Art. 50 EU-KI-VO); eine
            individuelle Rechts- oder Steuerberatung (§§ 2, 3 RDG / StBerG) wird durch das System
            nicht erbracht.
          </p>
        </section>

        {/* FORMULAR */}
        <PublicAccessForm
          defaultArea="foerdercockpit"
          onNavigate={onNavigate}
          title="Zugang & Infos zum SONAR Fördercockpit anfordern"
          subtitle="Hinterlassen Sie kurz Ihre Betriebsdaten – wir melden uns direkt mit allen Details zum Ablauf."
        />
      </div>
    </PublicLayout>
  );
}
