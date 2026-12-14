// src/components/PublicFoerderPage.tsx
// Öffentliche Produkt-Unterseite für das SONAR Fördercockpit (sonar-hub.de/foerdercockpit):
// - Stufe 3.4: Dediziertes Farbschema Grün (wie die tägliche 06:30-Uhr-Technik-Checkmail) + SONAR-Orange (#C2410C)
// - Zwei klare Zielgruppen-Spuren: (1) Förder-Mandantenportal für KMU & Betriebe (50–80 % Zuschuss),
//   (2) SaaS-Lösung für Fördermittelberater & Beratungskanzleien im einheitlichen SONAR-Baukasten (Block C, 14.12.2026)
// - Abmahnsichere technische Architektur- & Vertrauens-Siegel (§ 5 UWG, B2B § 14 BGB & Art. 50 EU-KI-VO konform)
// - Barrierearm nach BFSG / BITV 2.0 / WCAG 2.1 AA (Landmark-Semantik, Tastaturfokus, Bewegungs-Stopp & Zoom-Schutz)

import PublicLayout, {
  FOERDER_PALETTE,
  PublicAccessForm,
  SonarTrustSeals,
  type PublicRoute,
} from './PublicLayout';
import { buildSubdomainAppUrl } from '../utils/affiliate';

interface PublicFoerderPageProps {
  onNavigate: (target: PublicRoute, anchorId?: string) => void;
}

const FOERDER_FEATURES = [
  {
    title: '1. Fester 21-Stufen-Fahrplan statt Förder-Dschungel',
    text: 'Vom ersten Förder-Check über Antragstellung und Beratung bis zum Verwendungsnachweis sehen Betrieb und Berater jederzeit klar, welcher Schritt gerade läuft.',
  },
  {
    title: '2. Alle Nachweise zentral an einem einzigen Ort',
    text: 'Gewerbeanmeldung, De-minimis-Erklärung, ESF-/GRC-Unterlagen und Verträge liegen geordnet im Vorgang – Schluss mit zehnfachem E-Mail-Pingpong.',
  },
  {
    title: '3. Digitale Unterschrift direkt am Bildschirm',
    text: 'Beratungsverträge, Vollmachten und Bestätigungen unterschreiben Mandanten direkt online am PC, Tablet oder Smartphone – ohne Ausdrucken und Einscannen.',
  },
  {
    title: '4. Fristen-Radar für Bewilligung & Abruf',
    text: 'Alle Abgabe-, Berichts- und Verwendungsnachweisfristen werden laufend überwacht, damit kein bewilligter Zuschuss wegen verspäteter Unterlagen verfällt.',
  },
  {
    title: '5. ZUGFeRD-Abrechnung (EN16931) mit GiroCode',
    text: 'Zweistufige Abrechnung (Eigenanteil / Schlussrechnung) inkl. strukturierter E-Rechnung und direkter Übergabe an die Buchhaltung – ohne externe Rechnungs-Tools.',
  },
  {
    title: '6. Prüfungsfeste Berichte mit menschlicher Freigabe',
    text: 'Strukturierte Berichts- und Dokumentationsvorlagen sparen Stunden in der Nachbereitung und werden vor Freigabe durch den Berater geprüft (Art. 50 EU-KI-VO).',
  },
];

const FOERDER_STEPS = [
  {
    step: 'Schritt 1',
    title: 'Förderfähigkeit & Quote (50 % / 80 %) klären',
    text: 'Unternehmens-Eckdaten und Standort kurz prüfen – ohne Systemwechsel im Betrieb und mit klarem Blick auf die passende Beratungsförderung.',
  },
  {
    step: 'Schritt 2',
    title: 'Geschütztes Mandantenportal starten',
    text: 'Ihr Betrieb erhält den direkten Zugang, sieht alle Etappen im Klartext, lädt Belege hoch und zeichnet Unterlagen papierlos gegen.',
  },
  {
    step: 'Schritt 3',
    title: 'Beratung & Meilensteine sauber dokumentieren',
    text: 'Während die Maßnahmen im Betrieb umgesetzt werden, laufen Fristen, Protokolle und Berichtsbausteine prüfungsfest im Hintergrund mit.',
  },
  {
    step: 'Schritt 4',
    title: 'Verwendungsnachweis einreichen & Zuschuss sichern',
    text: 'Alle Pflichtformulare, Unterschriften und Zahlungsnachweise liegen vollständig geordnet bereit, damit die Prüfung ohne Formfehler durchläuft.',
  },
];

const FOERDER_TIERS = [
  {
    badge: '1 Zugang • Für Einzelberater',
    name: 'Bronze (Standard)',
    price: '250 €',
    promoPrice: '125 €',
    highlight: true,
    items: [
      '1 Berater-Zugang inklusive (+50 €/Mon. je Extra-Zugang)',
      '1 eigene Beratungskanzlei inkl. eigenem ?berater-Mandantenlink',
      'Eigenes Mandantenportal inkl. digitaler Vertragsunterschrift',
      'Fristen-Radar, Formular-Generator & KI-Berichtsassistenz',
      'Native ZUGFeRD-EN16931-Rechnungen mit EPC-GiroCode',
      'Strikte Mandantentrennung & Zero-Standing-Access',
    ],
  },
  {
    badge: 'Bis 3 Zugänge • Für Berater-Teams',
    name: 'Silber (Business)',
    price: '450 €',
    promoPrice: '225 €',
    highlight: false,
    items: [
      'Bis zu 3 Berater-/Backoffice-Zugänge (+50 €/Mon. je Extra-Zugang)',
      'Bis zu 3 Kanzlei-/Standort-Profile (+500 € Setup je Zusatzfirma)',
      'Gemeinsame Vorgangs-, Fristen- & Nachweissteuerung im Team',
      'Eigenes Mandantenportal mit Kanzlei-Signatur & Dokumenten-Tresor',
      'KI-Berichtsvorbereitung & koordinatengenaue Pflichtformulare',
      'Native ZUGFeRD-E-Rechnungen & Buchhaltungs-Export',
    ],
  },
  {
    badge: 'Bis 10 Zugänge • Für Fördergesellschaften',
    name: 'Gold (Gruppe)',
    price: '750 €',
    promoPrice: '375 €',
    highlight: false,
    items: [
      'Bis zu 10 Berater-/Team-Zugänge (+50 €/Mon. je Extra-Zugang)',
      'Bis zu 10 getrennte Gesellschaften / Beratungsmarken',
      'Parallele Abwicklung hoher Förderfall-Volumina ohne Papierstau',
      'Zentrale Rollen-, Fristen- & Qualitätskontrolle über alle Berater',
      'Vollständiges Nachweispaket, KI-Berichtsassistenz & ZUGFeRD-Engine',
      'Auf Wunsch kombinierbar mit SONAR Cockpit & Managercockpit',
    ],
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

    if (!el.hasAttribute('tabindex')) {
      el.setAttribute('tabindex', '-1');
    }
    el.focus({ preventScroll: true });
  };

  return (
    <PublicLayout
      activeRoute="foerdercockpit"
      onNavigate={onNavigate}
      loginApp="foerder"
      loginLabel="Förder-Login"
      ctaLabel="Förderzugang anfragen"
      themeVariant="foerder"
    >
      <div
        className="sh-container"
        style={{ paddingTop: '36px', paddingBottom: '64px', display: 'grid', gap: '40px' }}
      >
        {/* HERO IM GRÜN + SONAR-ORANGE (#C2410C) DESIGN INKL. VERTRAUENS-SIEGEL */}
        <section
          aria-labelledby="sonar-foerder-hero-heading"
          className="sh-card"
          style={{
            padding: '38px 30px',
            borderTop: `4px solid ${FOERDER_PALETTE.greenPrimary}`,
          }}
        >
          <div className="sh-badge-sky" style={{ marginBottom: '16px' }}>
            Zuschüsse für KMU &amp; SaaS-Plattform für Fördermittelberater
          </div>

          <h1
            id="sonar-foerder-hero-heading"
            style={{
              fontSize: 'clamp(28px, 4vw, 44px)',
              lineHeight: 1.13,
              fontWeight: 800,
              maxWidth: '880px',
              marginBottom: '14px',
              color: FOERDER_PALETTE.greenDark,
            }}
          >
            Fördergelder und Beratungszuschüsse sicher abrufen – ohne Formular-Chaos und verpasste Nachweisfristen.
          </h1>

          <p
            style={{
              fontSize: '17px',
              fontWeight: 600,
              color: FOERDER_PALETTE.greenMid,
              maxWidth: '860px',
              marginBottom: '16px',
            }}
          >
            Viele Betriebe verschenken 50 % bis 80 % Beratungszuschuss, weil Anträge, Belege und
            Verwendungsnachweise im Tagesgeschäft liegen bleiben. Das{' '}
            <strong style={{ color: FOERDER_PALETTE.greenDark }}>SONAR Fördercockpit</strong> führt
            Unternehmen und registrierte Berater papierlos durch alle 21 Projektschritte – und steht
            Beratungskanzleien ab{' '}
            <strong style={{ color: FOERDER_PALETTE.ochre }}>
              125 € netto / Monat im Frühbucher-Vorteil (regulär ab 250 €)
            </strong>{' '}
            als eigene mandantenisolierte SaaS-Lösung bereit.
          </p>

          <div
            style={{
              backgroundColor: FOERDER_PALETTE.greenSoft,
              border: `1px solid ${FOERDER_PALETTE.greenBorder}`,
              borderRadius: '10px',
              padding: '13px 16px',
              marginBottom: '24px',
              maxWidth: '860px',
              fontSize: '14.5px',
              lineHeight: 1.55,
              fontWeight: 700,
              color: FOERDER_PALETTE.greenText,
            }}
          >
            Zwei direkte Wege ohne Systemwechsel: Als Betrieb nutzen Sie das Mandantenportal im
            Rahmen Ihrer geförderten Beratung ohne eigene Software-Installation. Als
            Fördermittelberater starten Sie nach unserem 10-Tage-Setup direkt unter Ihrer eigenen
            Kanzleikennung.
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
            <button
              type="button"
              onClick={() => scrollToSection('zugang-anfragen')}
              className="sh-btn-primary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 22px' }}
            >
              Förder-Check oder Berater-Zugang anfragen
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('preise')}
              className="sh-btn-secondary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 20px' }}
            >
              Berater-SaaS &amp; Baukasten ansehen
            </button>
            <a
              href={buildSubdomainAppUrl('foerder')}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Zum Portal-Login unter foerder.sonar-hub.de (öffnet in neuem Tab)"
              className="sh-btn-outline"
              style={{ minHeight: '46px', padding: '8px 20px', fontSize: '15px' }}
            >
              Zum Portal-Login (foerder.sonar-hub.de)
            </a>
          </div>

          <p style={{ fontSize: '13.5px', fontWeight: 700, color: FOERDER_PALETTE.greenMid, marginBottom: '22px' }}>
            Für KMU: Direkte Förderprüfung über foerder.sonar-hub.de • Für Berater: Frühbucher -50 % bis 15.01.2027 (Monat 1–6) • ZUGFeRD EN16931 ab Werk
          </p>

          <div
            style={{
              borderTop: `1px solid ${FOERDER_PALETTE.greenLine}`,
              paddingTop: '18px',
              marginBottom: '22px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px',
            }}
          >
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: FOERDER_PALETTE.ochre }}>
                21 klare Etappen
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: FOERDER_PALETTE.greenMid }}>
                Vom Vorab-Check bis zum Verwendungsnachweis lückenlos geführt
              </div>
            </div>
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: FOERDER_PALETTE.greenPrimary }}>
                100 % papierlos
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: FOERDER_PALETTE.greenMid }}>
                Digitale Unterschrift, Pflichtformulare &amp; Uploads direkt im Browser
              </div>
            </div>
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: FOERDER_PALETTE.greenDark }}>
                Strikte Kanzlei-Isolation
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: FOERDER_PALETTE.greenMid }}>
                Eigener Mandantenbereich je Beraterfirma nach EU-Datenschutzstandard
              </div>
            </div>
          </div>

          {/* ABMAHNSICHERE TECHNISCHE ARCHITEKTUR- & VERTRAUENS-SIEGEL (§ 5 UWG KONFORM) */}
          <div style={{ borderTop: `1px solid ${FOERDER_PALETTE.greenLine}`, paddingTop: '20px' }}>
            <SonarTrustSeals variant="foerder" />
          </div>
        </section>

        {/* 6 PRAXIS-BAUSTEINE + ZWISCHEN-CTA */}
        <section aria-labelledby="sonar-foerder-features-heading">
          <div style={{ maxWidth: '780px', marginBottom: '22px' }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 800,
                color: FOERDER_PALETTE.ochre,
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
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: FOERDER_PALETTE.greenMid }}>
              Gebaut aus der echten BAFA- und KMU-Beratungspraxis – für Betriebe, die Ergebnisse
              sehen wollen, und Berater, die mehr Mandate ohne Verwaltungsstau begleiten möchten.
            </p>
          </div>

          <div className="sh-grid-3" style={{ marginBottom: '24px' }}>
            {FOERDER_FEATURES.map((item) => (
              <article
                key={item.title}
                className="sh-card"
                style={{
                  padding: '22px',
                  display: 'grid',
                  gap: '8px',
                  alignContent: 'start',
                  borderTop: `3px solid ${FOERDER_PALETTE.greenPrimary}`,
                }}
              >
                <h3 style={{ fontSize: '16.5px', fontWeight: 800 }}>{item.title}</h3>
                <p style={{ fontSize: '14.5px', fontWeight: 600, color: FOERDER_PALETTE.greenMid }}>
                  {item.text}
                </p>
              </article>
            ))}
          </div>

          <div
            className="sh-card"
            style={{
              backgroundColor: FOERDER_PALETTE.greenSoft,
              borderColor: FOERDER_PALETTE.greenBorder,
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
                Förderfähigkeit für Ihren Betrieb prüfen oder als Berater selbst durchstarten?
              </h3>
              <p style={{ fontSize: '14.5px', fontWeight: 600, color: FOERDER_PALETTE.greenMid }}>
                Fragen Sie jetzt unverbindlich an – wir klären Förderquote und Ablauf für Ihr
                Unternehmen oder richten Ihre eigene Berater-Instanz ein.
              </p>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection('zugang-anfragen')}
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
                color: FOERDER_PALETTE.ochre,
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
                  backgroundColor: FOERDER_PALETTE.greenSurface,
                  border: `1px solid ${FOERDER_PALETTE.greenLine}`,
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
                <p style={{ fontSize: '14.5px', fontWeight: 600, color: FOERDER_PALETTE.greenMid }}>
                  {s.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* EINHEITLICHER B2B-SAAS-BAUKASTEN FÜR FÖRDERMITTELBERATER & KANZLEIEN (BLOCK C, 14.12.2026) */}
        <section id="preise" aria-labelledby="sonar-foerder-pricing-heading">
          <div style={{ maxWidth: '860px', marginBottom: '22px' }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 800,
                color: FOERDER_PALETTE.ochre,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '6px',
              }}
            >
              Für Fördermittelberater &amp; Beratungskanzleien • 100 % glatte B2B-Nettopreise
            </div>
            <h2
              id="sonar-foerder-pricing-heading"
              style={{ fontSize: '28px', fontWeight: 800, marginBottom: '6px' }}
            >
              Das SONAR Fördercockpit als eigene SaaS-Kanzleilösung (Hetzner-Prinzip)
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: FOERDER_PALETTE.greenMid }}>
              Geförderte Betriebe nutzen das Mandantenportal im Rahmen ihres Beratungsprojekts
              direkt über ihren Berater. Für Unternehmens- und Fördermittelberater gilt derselbe
              transparente SONAR-Baukasten wie im gesamten Ökosystem – monatlich erst nachträglich
              zum 1. des Folgemonats per ZUGFeRD-E-Rechnung (EN16931) abgerechnet (§ 14 BGB).
            </p>
          </div>

          <div className="sh-grid-3" style={{ marginBottom: '20px' }}>
            {FOERDER_TIERS.map((tier) => (
              <article
                key={tier.name}
                className="sh-card"
                style={{
                  padding: '26px 24px',
                  borderWidth: tier.highlight ? '2px' : '1px',
                  borderColor: tier.highlight
                    ? FOERDER_PALETTE.ochre
                    : FOERDER_PALETTE.greenBorder,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '18px',
                }}
              >
                <div>
                  <div className="sh-badge-sky" style={{ marginBottom: '12px' }}>
                    {tier.badge}
                  </div>

                  <h3 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>
                    {tier.name}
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
                    <span style={{ fontSize: '34px', fontWeight: 800, color: FOERDER_PALETTE.ochre }}>
                      ab {tier.promoPrice}
                    </span>
                    <span
                      style={{
                        fontSize: '14px',
                        fontWeight: 800,
                        color: FOERDER_PALETTE.greenMid,
                      }}
                    >
                      / Mon. (Monat 1–6)
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: '14px',
                      fontWeight: 800,
                      color: FOERDER_PALETTE.greenDark,
                      marginBottom: '12px',
                    }}
                  >
                    Regulär {tier.price} netto / Monat
                  </div>

                  <div
                    style={{
                      backgroundColor: tier.highlight
                        ? FOERDER_PALETTE.ochreSoft
                        : FOERDER_PALETTE.greenSoft,
                      border: `1.5px solid ${
                        tier.highlight
                          ? FOERDER_PALETTE.ochreBorder
                          : FOERDER_PALETTE.greenBorder
                      }`,
                      color: tier.highlight
                        ? FOERDER_PALETTE.ochre
                        : FOERDER_PALETTE.greenText,
                      borderRadius: '10px',
                      padding: '10px 14px',
                      fontSize: '13.5px',
                      fontWeight: 800,
                      lineHeight: 1.4,
                      marginBottom: '10px',
                    }}
                  >
                    Frühbucher bis 15.01.2027: -50 % in Monat 1–6 (Setup 3.500 € • als 2. Tool +1.500 €)
                  </div>

                  <p
                    style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      color: FOERDER_PALETTE.greenMid,
                      marginBottom: '16px',
                    }}
                  >
                    Mit Rabatt 12 Mon. Mindestlaufzeit • Ohne Rabatt ab Monat 1 monatlich kündbar
                  </p>

                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: '18px',
                      display: 'grid',
                      gap: '7px',
                      fontSize: '14.5px',
                      fontWeight: 700,
                      color: FOERDER_PALETTE.greenDark,
                    }}
                  >
                    {tier.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => scrollToSection('zugang-anfragen')}
                  className={tier.highlight ? 'sh-btn-primary' : 'sh-btn-secondary'}
                  style={{ width: '100%', height: 'auto', minHeight: '46px', padding: '10px 18px' }}
                >
                  {tier.name} anfragen
                </button>
              </article>
            ))}
          </div>

          <div className="sh-grid-2">
            <div
              className="sh-card"
              style={{
                padding: '20px 24px',
                backgroundColor: FOERDER_PALETTE.greenSurface,
                fontSize: '14px',
                fontWeight: 600,
                color: FOERDER_PALETTE.greenMid,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: FOERDER_PALETTE.greenDark, display: 'block', marginBottom: '6px' }}>
                Schlüsselfertiges 10-Tage-Setup (100 % Vorkasse):
              </strong>
              Einrichtung als 1. SONAR-Tool inkl. 1. Kanzlei/Firma, Mandantenlink, Vertragsvorlage &amp;
              Signatur: <strong>3.500 €</strong> einmalig • Jedes weitere SONAR-Tool (Cockpit oder
              Managercockpit): nur <strong>+1.500 €</strong> (bei Kombi mit dem Managercockpit volle
              12 Monate -50 % auf die MC-Lizenz) • Jede zusätzliche Firma:{' '}
              <strong>+500 €</strong> einmalig • Enterprise / Eigenbetrieb (BYOK):{' '}
              <strong>ab 24.000 €</strong>.
            </div>

            <div
              className="sh-card"
              style={{
                padding: '20px 24px',
                backgroundColor: FOERDER_PALETTE.greenSurface,
                fontSize: '14px',
                fontWeight: 600,
                color: FOERDER_PALETTE.greenMid,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: FOERDER_PALETTE.greenDark, display: 'block', marginBottom: '6px' }}>
                Faire Laufzeit, Kündigung &amp; glatte Zusatzpakete:
              </strong>
              <strong>Ohne Rabatt:</strong> Ab Monat 1 jederzeit monatlich kündbar (1 Monat Frist
              zum Monatsende). <strong>Frühbucher bis 15.01.2027:</strong> 3.500 € Setup + -50 % in
              Monat 1–6 (12 Monate Mindestlaufzeit, ab Monat 13 monatlich kündbar). Optionale
              SONAR-Zusatzpakete im Verbund: <strong>+10 KI-Tiefenläufe = 40 €</strong> •{' '}
              <strong>+100 Fax-Seiten = 20 €</strong> • <strong>+100 KI-Scans = 15 €</strong>.
            </div>
          </div>
        </section>

        {/* HINWEISKASTEN (§ 5 UWG, B2B § 14 BGB, ART. 50 EU-KI-VO & RDG/StBerG) */}
        <section
          aria-labelledby="sonar-foerder-legal-heading"
          className="sh-card"
          style={{
            backgroundColor: FOERDER_PALETTE.ochreSoft,
            borderColor: FOERDER_PALETTE.ochreBorder,
            borderWidth: '1.5px',
            padding: '22px 26px',
          }}
        >
          <h2
            id="sonar-foerder-legal-heading"
            style={{
              fontSize: '17.5px',
              fontWeight: 800,
              color: FOERDER_PALETTE.ochre,
              marginBottom: '6px',
            }}
          >
            Transparenter Hinweis zu Förderverfahren &amp; Beratung (§ 14 BGB / Art. 50 EU-KI-VO / RDG &amp; StBerG)
          </h2>
          <p
            style={{
              fontSize: '14.5px',
              fontWeight: 600,
              color: FOERDER_PALETTE.greenDark,
              lineHeight: 1.6,
            }}
          >
            Das SONAR Fördercockpit richtet sich ausschließlich an gewerbliche Unternehmen,
            Beratungskanzleien und Freiberufler (§ 14 BGB) und strukturiert Unterlagen, Fristen und
            Projektschritte für Betriebe und Berater. Die Entscheidung über Bewilligung und
            Auszahlung von Fördermitteln liegt stets im freien bzw. richtliniengebundenen Ermessen
            der jeweils zuständigen Bewilligungsbehörde (keine Bewilligungsgarantie). KI-gestützte
            Berichts- und Textvorlagen stehen unter verpflichtender menschlicher Prüfung und
            Freigabe (Art. 50 EU-KI-VO); eine individuelle Rechts- oder Steuerberatung (§§ 2, 3 RDG
            / StBerG) wird durch das System nicht erbracht.
          </p>
        </section>

        {/* FORMULAR */}
        <PublicAccessForm
          defaultArea="foerdercockpit"
          onNavigate={onNavigate}
          variant="foerder"
          title="Förder-Check für Ihren Betrieb oder Berater-Zugang anfordern"
          subtitle="Hinterlassen Sie kurz Ihre Kontaktdaten – wir melden uns persönlich zur Förderprüfung oder zur Einrichtung Ihrer Kanzlei-Instanz."
        />
      </div>
    </PublicLayout>
  );
}
