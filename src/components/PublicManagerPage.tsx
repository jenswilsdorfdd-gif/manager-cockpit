// src/components/PublicManagerPage.tsx
// Öffentliche Produkt-Unterseite für das SONAR Managercockpit (sonar-hub.de/managercockpit):
// - Klares 3-Farben-Design inkl. 6 Führungs-Bausteinen, 3-Schritte-Start, einheitlichem B2B-Baukasten (inkl. MC-Kombi -50 % Mon. 1–12) & Zugangsformular
// - Abmahnsichere technische Architektur- & Vertrauens-Siegel (§ 5 UWG & B2B § 14 BGB konform)
// - Barrierearm nach BFSG / BITV 2.0 / WCAG 2.1 AA (Landmark-Semantik, Tastaturfokus, Bewegungs-Stopp & Zoom-Schutz)

import PublicLayout, {
  PublicAccessForm,
  SonarTrustSeals,
  SONAR_PALETTE,
  type PublicRoute,
} from './PublicLayout';
import { buildSubdomainAppUrl } from '../utils/affiliate';

interface PublicManagerPageProps {
  onNavigate: (target: PublicRoute, anchorId?: string) => void;
}

const MANAGER_FEATURES = [
  {
    title: '1. Aufgaben & Wiedervorlagen im Griff',
    text: 'Klare Zuständigkeiten, Prioritäten und Fälligkeiten für Geschäftsführung und Team – überfällige Punkte fallen sofort auf, bevor etwas anbrennt.',
  },
  {
    title: '2. ZUGFeRD-E-Rechnungen (EN16931) & Prüfbelege',
    text: 'Angebote, strukturierte B2B-E-Rechnungen mit GiroCode, Bank-CSV-Abgleich, Steuer-Export und Prüfbeleg-Freigabe ohne externes Rechnungsprogramm.',
  },
  {
    title: '3. CRM, Lead-Übersicht & Sales-Pipeline',
    text: 'Alle eingehenden Anfragen, Rückrufwünsche und laufenden Abschlüsse auf einem klaren Kanban-Board – ohne verlorene Kontakte.',
  },
  {
    title: '4. Direkter Team-Chat ohne Handy-Ablenkung',
    text: 'Schnelle Nachrichten an das gesamte Kernteam oder vertraulich 1-zu-1 im Betrieb – sauber getrennt von privaten Messenger-Gruppen.',
  },
  {
    title: '5. Strenge Workspace- & Rollen-Trennung',
    text: 'Jede Gesellschaft und jedes Kernteam arbeitet im technisch isolierten Bereich mit lückenlosem Aktivitäts-Protokoll – ohne fremde Einblicke.',
  },
  {
    title: '6. Direktbrücke zum SONAR Cockpit & Fördercockpit',
    text: 'Eingehende Rechnungen und Aufgaben aus dem SONAR Cockpit sowie Fördermandanten fließen per 1 Klick ohne Doppelpflege in Ihre Steuerzentrale.',
  },
];

const MANAGER_STEPS = [
  {
    step: 'Schritt 1',
    title: 'In 10 Tagen parallel startklar',
    text: 'Kein Systemwechsel nötig: Wir richten Ihren geschützten Unternehmens-Workspace inkl. Rechnungsprofil, Nummernkreisen und Kernteam-Zugängen schlüsselfertig ein.',
  },
  {
    step: 'Schritt 2',
    title: 'Aufgaben, Belege & Pipeline bündeln',
    text: 'Laufende Wiedervorlagen, Angebote, ZUGFeRD-Rechnungen und Prüfbelege wandern aus losen Tabellen und Postfächern in eine ruhige Übersicht.',
  },
  {
    step: 'Schritt 3',
    title: 'Täglich in Minuten statt Stunden steuern',
    text: 'Kurzer Morgenblick auf offene Posten, Fristen und Pipeline, direkte Rückfrage im Team-Chat – und jeder im Betrieb weiß genau, was heute zählt.',
  },
];

const MANAGER_TIERS = [
  {
    badge: '1 Zugang • Für Inhaber & Einzel-GF',
    name: 'Bronze (Standard)',
    price: '250 €',
    kombiPrice: '125 €',
    highlight: true,
    items: [
      '1 persönlicher Zugang inklusive (+50 €/Mon. je Extra-Zugang)',
      '1 Unternehmens-Workspace inklusive (+500 € Setup je Zusatzfirma)',
      'Aufgaben- & Wiedervorlagen-Steuerung',
      'ZUGFeRD-EN16931-Rechnungen, Prüfbelege & Bank-CSV-Abgleich',
      'CRM-Kanban-Pipeline & interner Workspace-Chat',
      'Im MC-Kombi-Vorteil volle 12 Monate für 125 € / Monat',
    ],
  },
  {
    badge: 'Bis 3 Zugänge • Für Geschäftsführung & Büro',
    name: 'Silber (Business)',
    price: '450 €',
    kombiPrice: '225 €',
    highlight: false,
    items: [
      'Bis zu 3 persönliche Zugänge inklusive (+50 €/Mon. je Extra-Zugang)',
      'Bis zu 3 getrennte Firmen-Workspaces möglich',
      'Gemeinsame Aufgaben-, Fristen- & Urlaubsvertretung',
      'ZUGFeRD-EN16931-Rechnungen, Prüfbeleg-Freigabe & Steuer-CSV-Export',
      'CRM-Sales-Pipeline & Team-Kommunikation ohne WhatsApp-Chaos',
      'Im MC-Kombi-Vorteil volle 12 Monate für 225 € / Monat',
    ],
  },
  {
    badge: 'Bis 10 Zugänge • Für Gruppen & Holdings',
    name: 'Gold (Gruppe)',
    price: '750 €',
    kombiPrice: '375 €',
    highlight: false,
    items: [
      'Bis zu 10 persönliche Zugänge inklusive (+50 €/Mon. je Extra-Zugang)',
      'Bis zu 10 isolierte Gesellschafts-Workspaces',
      'Gruppenweite Aufgaben-, Beleg- & Liquiditätsübersicht',
      'Vollständige ZUGFeRD-E-Rechnungs- & Prüfbeleg-Zentrale',
      'Mehrstufiges CRM & abteilungsübergreifender Team-Chat',
      'Im MC-Kombi-Vorteil volle 12 Monate für 375 € / Monat',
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
    <PublicLayout
      activeRoute="managercockpit"
      onNavigate={onNavigate}
      loginApp="management"
      loginLabel="Manager-Login"
      ctaLabel="Managercockpit anfragen"
    >
      <div
        className="sh-container"
        style={{ paddingTop: '36px', paddingBottom: '64px', display: 'grid', gap: '40px' }}
      >
        {/* HERO INKL. EINFÜHRUNGS-SICHERHEIT, PREISANKER & TECHNISCHER VERTRAUENS-SIEGEL */}
        <section aria-labelledby="sonar-manager-hero-heading" className="sh-card" style={{ padding: '38px 30px' }}>
          <div className="sh-badge-sky" style={{ marginBottom: '16px' }}>
            Zentrale Unternehmenssteuerung für Inhaber, Geschäftsführer &amp; Kernteams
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
            Aufgaben, ZUGFeRD-Rechnungen und Team-Steuerung klar an einem Platz – statt Blindflug in zehn Tools.
          </h1>

          <p
            style={{
              fontSize: '17px',
              fontWeight: 600,
              color: SONAR_PALETTE.navyMid,
              maxWidth: '840px',
              marginBottom: '16px',
            }}
          >
            Im Tagesgeschäft kosten verstreute Aufgaben, offene Posten und Zurufe zwischen Tür und
            Angel jeden Monat bares Geld. Das{' '}
            <strong style={{ color: SONAR_PALETTE.navy }}>SONAR Managercockpit</strong> bündelt
            Fristen, native E-Rechnungen (ZUGFeRD EN16931), Prüfbelege, CRM-Pipeline und interne
            Team-Abstimmung in einer ruhigen Schaltzentrale – im Kombi-Vorteil schon ab{' '}
            <strong style={{ color: SONAR_PALETTE.ochre }}>
              125 € netto / Monat für volle 12 Monate (regulär ab 250 €)
            </strong>
            .
          </p>

          <div
            style={{
              backgroundColor: SONAR_PALETTE.skySoft,
              border: `1px solid ${SONAR_PALETTE.skyBorder}`,
              borderRadius: '10px',
              padding: '13px 16px',
              marginBottom: '24px',
              maxWidth: '860px',
              fontSize: '14.5px',
              lineHeight: 1.55,
              fontWeight: 700,
              color: SONAR_PALETTE.navy,
            }}
          >
            Kein Systemwechsel nötig: Läuft ab Tag 1 parallel zu Ihrem Steuerbüro und bestehenden
            Postfächern mit – inklusive schlüsselfertigem 10-Tage-Setup und direkter 1-Klick-Brücke
            aus dem SONAR Cockpit (Rechnungen &amp; Aufgaben landen ohne Abtippen am richtigen Ort).
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
            <button
              type="button"
              onClick={() => scrollToSection('zugang-anfragen')}
              className="sh-btn-primary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 22px' }}
            >
              Managercockpit &amp; Kombi-Vorteil anfragen
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('preise')}
              className="sh-btn-secondary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 20px' }}
            >
              Tarife &amp; Kombi-Setup ansehen
            </button>
            <a
              href={buildSubdomainAppUrl('management', 'login')}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Zum Managercockpit-Login unter management.sonar-hub.de (öffnet in neuem Tab)"
              className="sh-btn-outline"
              style={{ minHeight: '46px', padding: '8px 20px', fontSize: '15px' }}
            >
              Zum Manager-Login
            </a>
          </div>

          <p style={{ fontSize: '13.5px', fontWeight: 700, color: SONAR_PALETTE.navyMid, marginBottom: '22px' }}>
            Einzel-Setup 3.500 € • Als 2. SONAR-Tool nur +1.500 € Setup + volle 12 Monate -50 % Lizenzvorteil • Abrechnung nachträglich per ZUGFeRD EN16931
          </p>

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
                ZUGFeRD EN16931 ab Werk
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Eigene Angebote, E-Rechnungen, Prüfbelege &amp; CSV-Bankabgleich
              </div>
            </div>
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                Null Tool-Wildwuchs
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Aufgaben, CRM-Pipeline, Zahlen &amp; Team-Chat sauber unter einem Dach
              </div>
            </div>
            <div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                Harte Workspace-Isolation
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Mandantenfähige Trennung je Gesellschaft inkl. Aktivitäts-Protokoll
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
              Reduziert auf genau die Werkzeuge, mit denen Geschäftsführer Aufgaben, Liquidität,
              Vertrieb und Team jeden Tag verlässlich steuern.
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
                Perfektes Doppel mit dem SONAR Cockpit: Akten + Unternehmenssteuerung
              </h3>
              <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Als Kombi-Tool zahlen Sie nur +1.500 € Zusatz-Setup (statt 3.500 €) und sichern sich
                volle 12 Monate -50 % auf die Managercockpit-Monatslizenz.
              </p>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection('zugang-anfragen')}
              className="sh-btn-primary"
              style={{ height: 'auto', minHeight: '46px', padding: '10px 22px' }}
            >
              Kombi-Angebot anfragen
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
              Schlüsselfertiger Start in 10 Tagen
            </div>
            <h2 id="sonar-manager-steps-heading" style={{ fontSize: '28px', fontWeight: 800 }}>
              So bringt das Managercockpit Ruhe in Ihre Unternehmensführung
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

        {/* EINHEITLICHER B2B-BAUKASTEN FÜR DAS MANAGERCOCKPIT (STAND BLOCK C, 14.12.2026) */}
        <section id="preise" aria-labelledby="sonar-manager-pricing-heading">
          <div style={{ maxWidth: '860px', marginBottom: '22px' }}>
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
              100 % glatte B2B-Nettopreise • Nachträgliche ZUGFeRD-E-Rechnung (EN16931)
            </div>
            <h2
              id="sonar-manager-pricing-heading"
              style={{ fontSize: '28px', fontWeight: 800, marginBottom: '6px' }}
            >
              Einheitlicher Tarif-Baukasten – einzeln oder mit 12 Monaten Kombi-Vorteil
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Für das SONAR Managercockpit ist das schlüsselfertige 10-Tage-Setup fester Bestandteil
              der Einführung, damit Workspaces, Berechtigungen und ZUGFeRD-Rechnungsprofile ab Tag 1
              sauber sitzen. Die laufende Monatslizenz wird erst nachträglich zum 1. des Folgemonats
              abgerechnet. Alle Preise verstehen sich netto zzgl. gesetzlicher USt. ausschließlich
              für gewerbliche Kunden, Freiberufler und juristische Personen (§ 14 BGB).
            </p>
          </div>

          <div className="sh-grid-3" style={{ marginBottom: '20px' }}>
            {MANAGER_TIERS.map((tier) => (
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

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: '8px',
                      flexWrap: 'wrap',
                      marginBottom: '4px',
                    }}
                  >
                    <span style={{ fontSize: '34px', fontWeight: 800, color: SONAR_PALETTE.ochre }}>
                      ab {tier.kombiPrice}
                    </span>
                    <span style={{ fontSize: '14px', fontWeight: 800, color: SONAR_PALETTE.navyMid }}>
                      / Mon. (Monat 1–12 Kombi)
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: '14px',
                      fontWeight: 800,
                      color: SONAR_PALETTE.navy,
                      marginBottom: '12px',
                    }}
                  >
                    Regulär {tier.price} netto / Monat
                  </div>

                  <div
                    style={{
                      backgroundColor: tier.highlight ? SONAR_PALETTE.ochreSoft : SONAR_PALETTE.skySoft,
                      border: `1.5px solid ${tier.highlight ? SONAR_PALETTE.ochreBorder : SONAR_PALETTE.skyBorder}`,
                      color: tier.highlight ? SONAR_PALETTE.ochre : SONAR_PALETTE.navy,
                      borderRadius: '10px',
                      padding: '10px 14px',
                      fontSize: '13.5px',
                      fontWeight: 800,
                      lineHeight: 1.4,
                      marginBottom: '10px',
                    }}
                  >
                    MC-Kombi: +1.500 € Setup &amp; 12 Mon. -50 % (Einzel-Setup: 3.500 €)
                  </div>

                  <p
                    style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      color: SONAR_PALETTE.navyMid,
                      marginBottom: '16px',
                    }}
                  >
                    Frühbucher Einzel-Tool bis 15.01.2027: -50 % in Monat 1–6 • Ohne Rabatt ab Monat 1 monatlich kündbar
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

          {/* SETUP- & LAUFZEIT-DETAILS */}
          <div className="sh-grid-2">
            <div
              className="sh-card"
              style={{
                padding: '20px 24px',
                backgroundColor: SONAR_PALETTE.surface,
                fontSize: '14px',
                fontWeight: 600,
                color: SONAR_PALETTE.navyMid,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: SONAR_PALETTE.navy, display: 'block', marginBottom: '6px' }}>
                Setup-Baukasten (100 % Vorkasse, 10 Tage Einrichtung):
              </strong>
              Als einzelnes 1. SONAR-Tool inkl. 1. Firma: <strong>3.500 €</strong> einmalig • In
              Kombination mit SONAR Cockpit oder Fördercockpit: nur <strong>+1.500 €</strong>{' '}
              Zusatz-Setup (2 Tools gesamt = <strong>5.000 €</strong> • alle 3 Tools ={' '}
              <strong>6.500 €</strong>) • Jede zusätzliche Firma / Workspace:{' '}
              <strong>+500 €</strong> einmalig • Jeder zusätzliche Nutzer-Zugang:{' '}
              <strong>+50 € / Monat</strong> • Enterprise / Eigenbetrieb (BYOK):{' '}
              <strong>ab 24.000 €</strong>.
            </div>

            <div
              className="sh-card"
              style={{
                padding: '20px 24px',
                backgroundColor: SONAR_PALETTE.surface,
                fontSize: '14px',
                fontWeight: 600,
                color: SONAR_PALETTE.navyMid,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: SONAR_PALETTE.navy, display: 'block', marginBottom: '6px' }}>
                Verbindliche Laufzeit- &amp; Kündigungslogik:
              </strong>
              <strong>MC-Kombi-Vorteil (Setup zwingend):</strong> Volle 12 Monate{' '}
              <strong>-50 % Rabatt</strong> auf die Monatslizenz (Monat 1–12; 12 Monate
              Mindestlaufzeit, ab Monat 13 monatlich kündbar).{' '}
              <strong>Frühbucher Einzel-Buchung bis 15.01.2027:</strong> 3.500 € Setup +{' '}
              <strong>-50 % in Monat 1–6</strong> (12 Monate Mindestlaufzeit, ab Monat 13 monatlich
              kündbar). <strong>Ohne Rabatt:</strong> 3.500 € Setup + Regulärpreis, dafür{' '}
              <strong>ab Monat 1 jederzeit monatlich kündbar</strong> (1 Monat Frist zum
              Monatsende).
            </div>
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
            Transparenter Hinweis zum Einsatz im Geschäftsbetrieb (§ 14 BGB / RDG &amp; StBerG)
          </h2>
          <p style={{ fontSize: '14.5px', fontWeight: 600, color: SONAR_PALETTE.navy, lineHeight: 1.6 }}>
            Das SONAR Managercockpit richtet sich ausschließlich an gewerbliche Unternehmen,
            Freiberufler und juristische Personen (§ 14 BGB) und dient als technisches
            Selbstbuchungs-, E-Rechnungs-, Aufgaben- und Koordinations-Werkzeug in
            mandantengetrennten Arbeitsbereichen. Es erbringt keine Steuer- oder Rechtsberatung im
            Sinne des StBerG oder RDG und ersetzt nicht die steuerliche Beratung oder
            Jahresabschlusserstellung durch Ihren Steuerberater.
          </p>
        </section>

        {/* FORMULAR */}
        <PublicAccessForm
          defaultArea="managercockpit"
          onNavigate={onNavigate}
          title="SONAR Managercockpit oder Kombi-Paket anfragen"
          subtitle="Tragen Sie kurz Ihre Kontaktdaten ein – wir melden uns persönlich zur Abstimmung Ihres 10-Tage-Setups oder Kombi-Vorteils."
        />
      </div>
    </PublicLayout>
  );
}
