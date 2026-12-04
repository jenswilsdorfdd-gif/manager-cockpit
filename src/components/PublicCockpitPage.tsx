// src/components/PublicCockpitPage.tsx
// Öffentliche Produkt- & Angebotsseite für das SONAR Cockpit (sonar-hub.de/cockpit):
// - Klares 3-Farben-Design inkl. Schnell-Rechner, 12 Alltags-Bausteinen, 4-Schritte-Ablauf & 3 Tarifen
// - Abmahnsichere technische Architektur- & Vertrauens-Siegel (§ 5 UWG & PAngV B2B-konform)
// - Barrierearm nach BFSG / BITV 2.0 / WCAG 2.1 AA (Screenreader-Slider, Live-Output, Tastaturfokus & Zoom-Schutz)

import { useState } from 'react';
import PublicLayout, {
  PublicAccessForm,
  SonarTrustSeals,
  SONAR_PALETTE,
  type PublicRoute,
} from './PublicLayout';
import { buildSubdomainAppUrl } from '../utils/affiliate';

interface PublicCockpitPageProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onNavigate: (target: any, anchorId?: string) => void;
}

const EVERYDAY_FEATURES = [
  {
    title: '1. Post & PDFs sofort im System',
    text: 'Briefe, Bescheide oder Verträge reinziehen – Absender, Aktenzeichen, Datum und Betreff stehen in Sekunden sauber da.',
  },
  {
    title: '2. Durchgängige Fallakte ab Tag 1',
    text: 'Jeder Eingang, jede Antwort und jeder Beleg hängt chronologisch an derselben Akte – kein Suchen mehr in Ordnern.',
  },
  {
    title: '3. Fristen-Wecker & Wiedervorlagen',
    text: 'Dreistufige Erinnerung vor Fristablauf plus Überblick über regelmäßige Abgabe- und Unternehmenstermine.',
  },
  {
    title: '4. Behörden-, Gerichts- & Stellenverzeichnis',
    text: 'Finanzamt, Kassen, Ämter, Gerichte und Gegenseiten mit Durchwahl, Faxnummer und Kassenzeichen sauber getrennt von Kunden.',
  },
  {
    title: '5. Eigene Betriebe sauber getrennt',
    text: 'Stammdaten, Steuernummern, Bankkonten und Briefköpfe pro Firma hinterlegen – jedes Schreiben nutzt sofort den richtigen Absender.',
  },
  {
    title: '6. Vierstufig geprüfte Antwort-Entwürfe',
    text: 'Statt leerem Blatt: strukturierte Lageeinschätzung, Strategie-Auswahl und unterschriftsreife Entwürfe in klarem Geschäftsdeutsch.',
  },
  {
    title: '7. Direkter E-Mail- & Fax-Versand',
    text: 'Fertige Schreiben samt Anlagen direkt aus der Akte per E-Mail oder Fax versenden – ohne Gerät im Büro.',
  },
  {
    title: '8. Automatischer Sendebericht in der Akte',
    text: 'Jedes versendete Schreiben und jeder Fax-Nachweis wird automatisch als PDF-Beleg direkt am Vorgang abgelegt.',
  },
  {
    title: '9. Schutz vertraulicher Betriebsdaten',
    text: 'Sensible Stammdaten wie Kontonummern oder Steuernummern werden vor externen Prüfschritten automatisch geschützt.',
  },
  {
    title: '10. Pflichten-Blick & Beschluss-Vorlagen',
    text: 'Wichtige Schwellenwerte im Betrieb im Blick behalten und saubere Protokolle oder Gesellschafterbeschlüsse vorbereiten.',
  },
  {
    title: '11. Aktuelle Gerichtsurteile griffbereit',
    text: 'Laufend aktualisierte Entscheidungen oberster Gerichte liegen durchsuchbar bereit und fließen bei Bedarf in Entwürfe ein.',
  },
  {
    title: '12. Mitlaufende Hilfe an jedem Feld',
    text: 'Ein Klick auf „Live-Hilfe“ erklärt jedes Feld und jeden Knopf in einfachen Worten – ohne dickes Handbuch.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: 'Schritt 1',
    title: 'Schreiben hochladen oder weiterleiten',
    text: 'Scan vom Schreibtisch, PDF-Datei oder E-Mail-Eingang öffnen – das Dokument landet direkt am richtigen Platz.',
  },
  {
    step: 'Schritt 2',
    title: 'Fristen & Zusammenhang sofort sehen',
    text: 'Das Cockpit ordnet den Brief der passenden Akte zu, hebt Fristen hervor und zeigt die gesamte Vorgeschichte.',
  },
  {
    step: 'Schritt 3',
    title: 'Strategie wählen & Entwurf prüfen',
    text: 'Sie wählen die gewünschte Richtung, erhalten einen klaren Antwort-Entwurf und geben den Text als Chef selbst frei.',
  },
  {
    step: 'Schritt 4',
    title: 'Per E-Mail oder Fax mit Nachweis raus',
    text: 'Ein Klick versendet das Schreiben inklusive Briefkopf – der PDF-Beleg und Sendebericht liegen sofort in der Akte.',
  },
];

const TIERS = [
  {
    badge: 'Normalfall für Einzelbetriebe',
    name: 'Bronze (Standard)',
    price: '250 €',
    promo: 'Starter-Aktion Monat 1–6: 125 € / Monat (bei 12 Mon.)',
    highlight: true,
    items: [
      '1 eigener Betrieb im System hinterlegt',
      'Bis zu 3 Mitarbeiter-Postfächer',
      '20 komplette Fall-Ausarbeitungen / Monat',
      '150 Dokument- & E-Mail-Scans / Monat',
      '100 Fax-Seiten / Monat inkl. Sendebericht',
      'Volle Ausarbeitungs-Qualität ohne Drosselung',
    ],
  },
  {
    badge: 'Für mehrere Firmen & Teams',
    name: 'Silber (Business)',
    price: '450 €',
    promo: 'Starter-Aktion Monat 1–6: 225 € / Monat (bei 12 Mon.)',
    highlight: false,
    items: [
      'Bis zu 3 eigene Betriebe / Firmen',
      'Bis zu 8 Mitarbeiter-Postfächer',
      '40 komplette Fall-Ausarbeitungen / Monat',
      '400 Dokument- & E-Mail-Scans / Monat',
      '300 Fax-Seiten / Monat inkl. Sendebericht',
      'Volle Ausarbeitungs-Qualität ohne Drosselung',
    ],
  },
  {
    badge: 'Für Unternehmensgruppen',
    name: 'Gold (Gruppe)',
    price: '750 €',
    promo: 'Starter-Aktion Monat 1–6: 375 € / Monat (bei 12 Mon.)',
    highlight: false,
    items: [
      'Bis zu 10 eigene Betriebe / Gesellschaften',
      'Bis zu 20 Mitarbeiter-Postfächer',
      '80 komplette Fall-Ausarbeitungen / Monat',
      '800 Dokument- & E-Mail-Scans / Monat',
      '500 Fax-Seiten / Monat + eigene Faxnummer inklusive',
      'Volle Ausarbeitungs-Qualität ohne Drosselung',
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

export default function PublicCockpitPage({ onNavigate }: PublicCockpitPageProps) {
  const [externalSpend, setExternalSpend] = useState(1200);
  const [monthlyHours, setMonthlyHours] = useState(14);
  const [hourlyValue, setHourlyValue] = useState(85);

  const handleNavigate = (target: PublicRoute, anchorId?: string) => {
    onNavigate(target, anchorId);
  };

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

  const cockpitPrice = 250;
  const currentTotal = externalSpend + monthlyHours * hourlyValue;
  const monthlySavings = Math.max(0, currentTotal - cockpitPrice);
  const yearlySavings = monthlySavings * 12;

  const formatEur = (val: number) => val.toLocaleString('de-DE');

  return (
    <PublicLayout
      activeRoute="cockpit"
      onNavigate={handleNavigate}
      loginApp="cockpit"
      loginLabel="Cockpit-Login"
      ctaLabel="Cockpit anfragen"
    >
      <div
        className="sh-container"
        style={{ paddingTop: '36px', paddingBottom: '64px', display: 'grid', gap: '40px' }}
      >
        {/* HERO + KOSTEN-VERGLEICHSRECHNER OBEN (INKL. CTA #2 & VERTRAUENS-SIEGEL) */}
        <section
          aria-labelledby="sonar-cockpit-hero-heading"
          className="sh-card"
          style={{ padding: '36px 28px', display: 'grid', gap: '28px' }}
        >
          <div className="sh-grid-2" style={{ alignItems: 'start', gap: '32px' }}>
            <div>
              <div className="sh-badge-sky" style={{ marginBottom: '16px' }}>
                Für Betriebe, Handwerk &amp; Einzelunternehmer
              </div>

              <h1
                id="sonar-cockpit-hero-heading"
                style={{
                  fontSize: 'clamp(28px, 3.8vw, 44px)',
                  lineHeight: 1.13,
                  fontWeight: 800,
                  marginBottom: '14px',
                }}
              >
                Behördenpost, Fristen und Schreiben erledigt – ohne jeden Monat tausende Euro zu verbrennen.
              </h1>

              <p
                style={{
                  fontSize: '17px',
                  fontWeight: 600,
                  color: SONAR_PALETTE.navyMid,
                  marginBottom: '24px',
                }}
              >
                Sie führen Ihren Betrieb – das SONAR Cockpit ordnet Ihre Akten, erinnert rechtzeitig
                an jede Frist, bereitet fundierte Antworten vor und versendet direkt per E-Mail oder
                Fax mit Nachweis. Im Normalfall schon ab{' '}
                <strong style={{ color: SONAR_PALETTE.ochre }}>250 € netto im Monat</strong>.
              </p>

              {/* CTA #2 */}
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '18px' }}>
                <button
                  type="button"
                  onClick={scrollToForm}
                  className="sh-btn-primary"
                  style={{ height: 'auto', minHeight: '46px', padding: '10px 22px' }}
                >
                  Jetzt ab 250 € starten &amp; anfragen
                </button>
                <a
                  href={buildSubdomainAppUrl('cockpit', 'login')}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Zum Cockpit-Login unter cockpit.sonar-hub.de (öffnet in neuem Tab)"
                  className="sh-btn-secondary"
                  style={{ height: 'auto', minHeight: '46px', padding: '10px 20px' }}
                >
                  Zum Cockpit-Login
                </a>
              </div>

              <p style={{ fontSize: '13.5px', fontWeight: 700, color: SONAR_PALETTE.navyMid }}>
                0 € Einrichtung • Sofort im Browser startklar • Inklusive kostenfreier Testphase auf Anfrage
              </p>
            </div>

            {/* SCHLICHTE, VOLL BARRIEREFREIE RECHNER-BOX IM SELBEN 3-FARBEN-LOOK */}
            <div
              role="region"
              aria-labelledby="sonar-calc-heading"
              style={{
                backgroundColor: SONAR_PALETTE.surface,
                border: `1px solid ${SONAR_PALETTE.line}`,
                borderRadius: '14px',
                padding: '24px',
                display: 'grid',
                gap: '18px',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '12.5px',
                    fontWeight: 800,
                    color: SONAR_PALETTE.ochre,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    marginBottom: '4px',
                  }}
                >
                  Schnell-Rechner für Ihren Betrieb
                </div>
                <h2 id="sonar-calc-heading" style={{ fontSize: '20px', fontWeight: 800 }}>
                  Was kostet Sie der Papierkrieg heute jeden Monat?
                </h2>
              </div>

              <div style={{ display: 'grid', gap: '14px' }}>
                <div style={{ display: 'grid', gap: '6px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '10px',
                      flexWrap: 'wrap',
                      fontSize: '14px',
                      fontWeight: 700,
                    }}
                  >
                    <label htmlFor="calc-external-spend">
                      Externe Kosten für Standardbriefe &amp; Rückfragen
                    </label>
                    <span aria-hidden="true">{formatEur(externalSpend)} € / Monat</span>
                  </div>
                  <input
                    id="calc-external-spend"
                    type="range"
                    min={0}
                    max={3000}
                    step={50}
                    value={externalSpend}
                    aria-valuetext={`${formatEur(externalSpend)} Euro pro Monat`}
                    onChange={(e) => setExternalSpend(Number(e.target.value))}
                    className="sh-slider"
                  />
                </div>

                <div style={{ display: 'grid', gap: '6px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '10px',
                      flexWrap: 'wrap',
                      fontSize: '14px',
                      fontWeight: 700,
                    }}
                  >
                    <label htmlFor="calc-monthly-hours">
                      Ihre eigene Such- &amp; Bürozeit für Post &amp; Fristen
                    </label>
                    <span aria-hidden="true">{monthlyHours} Std. / Monat</span>
                  </div>
                  <input
                    id="calc-monthly-hours"
                    type="range"
                    min={2}
                    max={40}
                    step={1}
                    value={monthlyHours}
                    aria-valuetext={`${monthlyHours} Stunden pro Monat`}
                    onChange={(e) => setMonthlyHours(Number(e.target.value))}
                    className="sh-slider"
                  />
                </div>

                <div style={{ display: 'grid', gap: '6px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '10px',
                      flexWrap: 'wrap',
                      fontSize: '14px',
                      fontWeight: 700,
                    }}
                  >
                    <label htmlFor="calc-hourly-value">Wert Ihrer eigenen Arbeitsstunde</label>
                    <span aria-hidden="true">{formatEur(hourlyValue)} € / Std.</span>
                  </div>
                  <input
                    id="calc-hourly-value"
                    type="range"
                    min={40}
                    max={200}
                    step={5}
                    value={hourlyValue}
                    aria-valuetext={`${formatEur(hourlyValue)} Euro pro Stunde`}
                    onChange={(e) => setHourlyValue(Number(e.target.value))}
                    className="sh-slider"
                  />
                </div>
              </div>

              <div
                role="status"
                aria-live="polite"
                aria-atomic="true"
                style={{
                  borderTop: `1px solid ${SONAR_PALETTE.line}`,
                  paddingTop: '16px',
                  display: 'grid',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: '14.5px', fontWeight: 700, color: SONAR_PALETTE.navyMid }}>
                    Ihre bisherigen Kosten (Zeit &amp; Externe):
                  </span>
                  <span style={{ fontSize: '20px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                    {formatEur(currentTotal)} € / Monat
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: '14.5px', fontWeight: 700, color: SONAR_PALETTE.navyMid }}>
                    SONAR Cockpit (Bronze-Normalfall):
                  </span>
                  <span style={{ fontSize: '22px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                    250 €{' '}
                    <span style={{ fontSize: '14px', fontWeight: 800, color: SONAR_PALETTE.ochre }}>
                      netto / Monat
                    </span>
                  </span>
                </div>

                <p
                  style={{
                    marginTop: '6px',
                    fontSize: '16px',
                    fontWeight: 800,
                    color: SONAR_PALETTE.ochre,
                    lineHeight: 1.45,
                  }}
                >
                  {monthlySavings > 0
                    ? `Modellrechnung anhand Ihrer Reglerwerte: rund ${formatEur(monthlySavings)} € monatlicher Kostenvorteil (rund ${formatEur(yearlySavings)} € pro Jahr).`
                    : 'Schon ein einziger sauber geklärter Vorgang im Monat holt den gesamten Monatsbeitrag wieder herein.'}
                </p>
              </div>
            </div>
          </div>

          {/* ABMAHNSICHERE TECHNISCHE ARCHITEKTUR- & VERTRAUENS-SIEGEL (§ 5 UWG KONFORM) */}
          <div style={{ borderTop: `1px solid ${SONAR_PALETTE.line}`, paddingTop: '20px' }}>
            <SonarTrustSeals />
          </div>
        </section>

        {/* 12 ALLTAGS-BAUSTEINE + DIREKTER ZWISCHEN-CTA (#3) */}
        <section aria-labelledby="sonar-cockpit-features-heading">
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
              Alles drin – ohne Fachchinesisch
            </div>
            <h2
              id="sonar-cockpit-features-heading"
              style={{ fontSize: '28px', fontWeight: 800, marginBottom: '6px' }}
            >
              So viel nimmt Ihnen das SONAR Cockpit im Alltag ab
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Kein kompliziertes Konzern-Programm, sondern 12 klare Werkzeuge für den täglichen
              Einsatz im Betrieb.
            </p>
          </div>

          <div className="sh-grid-3" style={{ marginBottom: '24px' }}>
            {EVERYDAY_FEATURES.map((feat) => (
              <article
                key={feat.title}
                className="sh-card"
                style={{ padding: '22px', display: 'grid', gap: '8px', alignContent: 'start' }}
              >
                <h3 style={{ fontSize: '16.5px', fontWeight: 800 }}>{feat.title}</h3>
                <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                  {feat.text}
                </p>
              </article>
            ))}
          </div>

          {/* CTA #3 DIREKT NACH DEN ALLTAGS-PUNKTEN */}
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
                Genau diese Entlastung wünschen Sie sich auf Ihrem Schreibtisch?
              </h3>
              <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Testen Sie das SONAR Cockpit unverbindlich mit Musterfällen und erleben Sie den
                Ablauf live im eigenen Browser.
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToForm}
              className="sh-btn-primary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 22px' }}
            >
              Unverbindlichen Testzugang sichern
            </button>
          </div>
        </section>

        {/* IN 4 EINFACHEN SCHRITTEN (OHNE TECH-PAYLOADS) */}
        <section
          aria-labelledby="sonar-cockpit-workflow-heading"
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
              Einfacher Ablauf
            </div>
            <h2 id="sonar-cockpit-workflow-heading" style={{ fontSize: '28px', fontWeight: 800 }}>
              Vom Briefkasten bis zum fertigen Nachweis in 4 klaren Schritten
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: '16px',
            }}
          >
            {WORKFLOW_STEPS.map((s) => (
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

        {/* TARIFE & FAIRE KONTINGENTE (1:1 SYNCHRON ZUM COCKPIT-TARIFKATALOG) + CTA #4 */}
        <section aria-labelledby="sonar-cockpit-pricing-heading">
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
              Klare Pakete &amp; volle Kostenkontrolle
            </div>
            <h2
              id="sonar-cockpit-pricing-heading"
              style={{ fontSize: '28px', fontWeight: 800, marginBottom: '6px' }}
            >
              Starten Sie im Normalfall bei 250 € – und wachsen Sie nur, wenn Ihr Betrieb wächst
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              In jedem Paket steckt dieselbe volle Ausarbeitungs-Qualität. Sämtliche Schritte einer
              eröffneten Fall-Ausarbeitung (Lageeinschätzung, Strategie, Entwurf, Gegenprüfung und
              Nachschärfung) zählen fair als nur 1 Fall. Alle Preise verstehen sich netto zzgl.
              gesetzlicher USt. ausschließlich für gewerbliche Kunden, Freiberufler und Unternehmen
              (§ 14 BGB).
            </p>
          </div>

          <div className="sh-grid-3" style={{ marginBottom: '20px' }}>
            {TIERS.map((tier) => (
              <article
                key={tier.name}
                className="sh-card"
                style={{
                  padding: '26px 24px',
                  borderWidth: tier.highlight ? '2px' : '1px',
                  borderColor: tier.highlight ? SONAR_PALETTE.ochre : SONAR_PALETTE.line,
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

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
                    <span style={{ fontSize: '34px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                      {tier.price}
                    </span>
                    <span style={{ fontSize: '14.5px', fontWeight: 800, color: SONAR_PALETTE.ochre }}>
                      netto / Monat
                    </span>
                  </div>

                  {/* DEUTLICH HERVORGEHOBENE 0 € EINRICHTUNG BOX */}
                  <div
                    style={{
                      backgroundColor: tier.highlight ? SONAR_PALETTE.ochreSoft : SONAR_PALETTE.skySoft,
                      border: `1.5px solid ${tier.highlight ? SONAR_PALETTE.ochreBorder : SONAR_PALETTE.skyBorder}`,
                      color: tier.highlight ? SONAR_PALETTE.ochre : SONAR_PALETTE.navy,
                      borderRadius: '10px',
                      padding: '10px 14px',
                      fontSize: '16px',
                      fontWeight: 800,
                      marginBottom: '10px',
                    }}
                  >
                    0 € Einrichtung – sofort startklar
                  </div>

                  <p
                    style={{
                      fontSize: '13.5px',
                      fontWeight: 700,
                      color: SONAR_PALETTE.navyMid,
                      marginBottom: '16px',
                    }}
                  >
                    {tier.promo}
                  </p>

                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: '18px',
                      display: 'grid',
                      gap: '7px',
                      fontSize: '14.5px',
                      fontWeight: 700,
                      color: SONAR_PALETTE.navy,
                    }}
                  >
                    {tier.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>

                {/* CTA #4 IN JEDER TARIFKARTE */}
                <button
                  type="button"
                  onClick={scrollToForm}
                  className={tier.highlight ? 'sh-btn-primary' : 'sh-btn-secondary'}
                  style={{ width: '100%', height: 'auto', minHeight: '46px', padding: '10px 18px' }}
                >
                  {tier.name} anfragen
                </button>
              </article>
            ))}
          </div>

          {/* SPITZEN-PUFFER & ZUSATZPAKETE (SYNCHRON ZUR KONTINGENT-AMPEL IM COCKPIT) */}
          <div
            className="sh-card"
            style={{
              padding: '20px 24px',
              backgroundColor: SONAR_PALETTE.surface,
              fontSize: '14.5px',
              fontWeight: 600,
              color: SONAR_PALETTE.navyMid,
              lineHeight: 1.6,
            }}
          >
            <strong style={{ color: SONAR_PALETTE.navy }}>
              4-stufige Kontingent-Ampel, kostenfreier 50-%-Kulanzpuffer &amp; flexible Zusatzpakete:
            </strong>{' '}
            Kein plötzlicher Arbeitsstopp mitten im Vorgang – unsere transparente Kontingent-Ampel
            informiert rechtzeitig ab 80 %, und bei einer einmaligen Monats-Spitze lässt sich mit
            1 Klick ein kostenfreier +50-%-Fair-Use-Kulanzpuffer (0 €) zuschalten. Wer punktuell
            mehr Volumen benötigt, bucht jederzeit ohne Tarifbindung Einzelpakete nach (+10
            Fall-Ausarbeitungen für 39 € netto, +100 Dokument- &amp; Mail-Scans für 15 € netto, +100
            Cloud-Fax-Seiten für 19 € netto). Für größere Gruppen ist auf Anfrage auch ein
            Eigenbetrieb (Enterprise / BYOK) möglich.
          </div>
        </section>

        {/* VERBINDLICHER RECHTS- & STEUERBERATUNGSHINWEIS (RDG / StBerG) */}
        <section
          aria-labelledby="sonar-cockpit-rdg-heading"
          className="sh-card"
          style={{
            backgroundColor: SONAR_PALETTE.ochreSoft,
            borderColor: SONAR_PALETTE.ochreBorder,
            borderWidth: '1.5px',
            padding: '24px 28px',
          }}
        >
          <h2
            id="sonar-cockpit-rdg-heading"
            style={{ fontSize: '18px', fontWeight: 800, color: SONAR_PALETTE.ochre, marginBottom: '8px' }}
          >
            Wichtiger Hinweis zur Abgrenzung von Rechts- und Steuerberatung (§§ 2, 3 RDG &amp; StBerG)
          </h2>
          <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navy, lineHeight: 1.6 }}>
            Das SONAR Cockpit ist ein technisches Arbeits-, Organisations-, Fristen- und
            Schreibassistenz-System für Unternehmen. Es erbringt <strong>keine</strong> individuelle
            Rechts- oder Steuerberatung im Sinne des Rechtsdienstleistungsgesetzes (RDG) oder des
            Steuerberatungsgesetzes (StBerG) und ersetzt insbesondere dort, wo gesetzlicher
            Vertretungszwang besteht (etwa vor Landgerichten, Finanzgerichten oder in
            Steuerstrafverfahren), keinen zugelassenen Rechtsanwalt, Steuerberater oder
            Wirtschaftsprüfer. Sämtliche Auswertungen, Fristberechnungen und Textentwürfe dienen der
            internen Vorbereitung und werden vor jedem Versand eigenverantwortlich durch Ihre
            Geschäftsführung geprüft und freigegeben.
          </p>
        </section>

        {/* CTA #5: ZUGANGSFORMULAR (SUPABASE) */}
        <PublicAccessForm
          defaultArea="cockpit"
          onNavigate={handleNavigate}
          title="SONAR Cockpit jetzt testen oder Paket anfragen"
          subtitle="Tragen Sie kurz Ihre Betriebsdaten ein – wir schalten Ihren Zugang frei oder besprechen direkt die passende Einrichtung."
        />
      </div>
    </PublicLayout>
  );
}
