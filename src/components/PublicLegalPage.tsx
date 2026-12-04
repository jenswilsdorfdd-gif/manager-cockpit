// src/components/PublicLegalPage.tsx
// Eigenständige Unterseiten für /impressum, /datenschutz, /rechtliches und /barrierefreiheit
// im einheitlichen SONAR-Design (BFSG / BITV 2.0 / WCAG 2.1 AA konform)

import PublicLayout, { SONAR_PALETTE, type PublicRoute } from './PublicLayout';
import { LEGAL_OPERATOR } from '../utils/affiliate';

export type LegalRoute =
  | 'impressum'
  | 'datenschutz'
  | 'rechtliches'
  | 'barrierefreiheit';

interface PublicLegalPageProps {
  activePage: LegalRoute;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onNavigate: (target: any, anchorId?: string) => void;
}

interface LegalBlock {
  heading: string;
  paragraphs: string[];
  highlight?: boolean;
}

const LEGAL_CONTENT: Record<
  LegalRoute,
  { badge: string; title: string; subtitle: string; blocks: LegalBlock[] }
> = {
  impressum: {
    badge: 'Anbieterkennzeichnung gemäß § 5 DDG',
    title: 'Impressum',
    subtitle: `Angaben zum Diensteanbieter für sonar-hub.de und die angeschlossenen SONAR-Systemportale`,
    blocks: [
      {
        heading: '1. Diensteanbieter & Verantwortlicher',
        paragraphs: [
          `${LEGAL_OPERATOR.company} (Einzelunternehmen)`,
          `Inhaber & Verantwortlicher: ${LEGAL_OPERATOR.owner}`,
          `Anschrift: ${LEGAL_OPERATOR.street}, ${LEGAL_OPERATOR.zipCity}, ${LEGAL_OPERATOR.country}`,
        ],
      },
      {
        heading: '2. Elektronischer Kontakt',
        paragraphs: [
          `E-Mail: ${LEGAL_OPERATOR.email}`,
          'Anfragen zu Zugängen, Tarifen und technischem Support beantworten wir werktags zeitnah per E-Mail oder telefonischem Rückruf.',
        ],
      },
      {
        heading: '3. Redaktionell Verantwortlicher (§ 18 Abs. 2 MStV)',
        paragraphs: [
          `${LEGAL_OPERATOR.owner}, ${LEGAL_OPERATOR.street}, ${LEGAL_OPERATOR.zipCity}, ${LEGAL_OPERATOR.country}.`,
        ],
      },
      {
        heading: '4. Geltungsbereich & B2B-Ausrichtung (§ 36 VSBG)',
        paragraphs: [
          'Dieses Impressum gilt für die Dachmarken-Webseite sonar-hub.de inklusive sämtlicher Informations-Unterseiten (/cockpit, /foerdercockpit, /managercockpit) sowie für die bereitgestellten Systemzugänge unter den zugehörigen Subdomains.',
          'Sämtliche Angebote und Softwarelösungen des SONAR Hub richten sich ausschließlich an gewerbliche Kunden, Selbstständige, Freiberufler und Unternehmen im Sinne des § 14 BGB (reines B2B-Angebot). Zur Teilnahme an einem Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle sind wir weder verpflichtet noch bereit.',
        ],
      },
      {
        heading: '5. Urheberrecht & Schutzrechte',
        paragraphs: [
          'Sämtliche Inhalte, Texte, Oberflächenstrukturen, Prüf-Abläufe und Softwarekomponenten unterliegen dem deutschen Urheberrecht (§§ 69a ff. UrhG) sowie dem Gesetz zum Schutz von Geschäftsgeheimnissen (GeschGehG). Jede unbefugte Vervielfältigung, Weitergabe oder Nachahmung ist untersagt.',
        ],
      },
    ],
  },

  datenschutz: {
    badge: 'Informationen gemäß Art. 13, 14 DSGVO & EU-KI-VO',
    title: 'Datenschutzhinweise',
    subtitle: 'Transparenter Umgang mit Ihren Angaben auf sonar-hub.de und bei Zugangsanfragen',
    blocks: [
      {
        heading: '1. Verantwortliche Stelle (Art. 4 Nr. 7 DSGVO)',
        paragraphs: [
          `Verantwortlich für die Datenverarbeitung auf dieser Webseite ist die ${LEGAL_OPERATOR.company}, Inhaber ${LEGAL_OPERATOR.owner}, ${LEGAL_OPERATOR.street}, ${LEGAL_OPERATOR.zipCity}, E-Mail: ${LEGAL_OPERATOR.email}.`,
        ],
      },
      {
        heading: '2. Bereitstellung der Webseite & technische Sicherheit',
        paragraphs: [
          'Beim Aufruf unserer Seiten werden durch den Hosting-Anbieter technisch notwendige Verbindungsdaten (z. B. IP-Adresse in gekürzter/protokollierter Form, Zeitstempel, aufgerufener Pfad und Browsertyp) verarbeitet, um die Auslieferung und Betriebssicherheit der Webseite zu gewährleisten (Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO). Sämtliche Übertragungen erfolgen TLS-/SSL-verschlüsselt.',
          'Wir setzen auf unseren öffentlichen Informationsseiten keine Werbe-Pixel, kein Drittanbieter-Profiling und keine versteckten Analyse-Tracker ein. Etwaige Darstellungs-Präferenzen der Barrierefreiheits-Leiste (z. B. Schriftgröße oder Kontrastmodus) werden ausschließlich lokal in Ihrem Browser gespeichert.',
        ],
      },
      {
        heading: '3. B2B-Zugangs-, Demo- & Kontaktanfragen',
        paragraphs: [
          'Wenn Sie über unser Formular einen Zugang, Testeinblick oder Rückruf anfordern, verarbeiten wir die von Ihnen eingegebenen Angaben (gewählter Bereich, Firma/Betrieb, Vor- und Nachname, geschäftliche E-Mail-Adresse, Telefonnummer sowie optional Ihre Webseite).',
          'Die Verarbeitung erfolgt ausschließlich zur Prüfung und Bearbeitung Ihrer vorvertraglichen Anfrage, zur Einrichtung eines gewünschten Zugangs und zur direkten Kontaktaufnahme mit Ihrem Betrieb (Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      {
        heading: '4. Partner-Zuordnung bei Empfehlungslinks',
        paragraphs: [
          'Gelangen Sie über einen Empfehlungslink eines Vertriebspartners (?ref=...) auf unsere Seite, wird ausschließlich dieser kurze Zuordnungscode für maximal 30 Tage lokal in Ihrem Browser gespeichert und bei einer aktiven Zugangsanfrage übermittelt. Es findet keine seitenübergreifende Nachverfolgung statt.',
        ],
      },
      {
        heading: '5. Mandantentrennung, lokale Vorab-Schwärzung & KI-Transparenz (EU-KI-VO)',
        paragraphs: [
          'Innerhalb der produktiven SONAR-Anwendungen werden Unternehmensdaten strikt mandantengetrennt gespeichert (Row-Level-Security auf Datenbankebene). Im SONAR Cockpit greifen vor externen Text- und Dokumentprüfschritten zusätzliche lokale Schutzmechanismen im Browser sowie serverseitige Schutzfilter zur Maskierung sensibler Identifikations- und Finanzmerkmale (z. B. Stammdaten, IBAN, Steuernummern), bevor KI-Sprachmodelle zur Textstrukturierung angesprochen werden.',
          'Gemäß Art. 50 EU-KI-Verordnung (AI Act) weisen wir transparent darauf hin, dass Entwürfe und Zusammenfassungen innerhalb der geschützten Fachanwendungen KI-gestützt generiert werden und stets unter menschlicher Letztentscheidung (Human-in-the-Loop) stehen. Im kostenfreien Testbetrieb dürfen keine ungeschwärzten Echtdaten Dritter hochgeladen werden.',
        ],
      },
      {
        heading: '6. Speicherdauer & Ihre Rechte (Art. 15–21, 77 DSGVO)',
        paragraphs: [
          'Anfragedaten werden gelöscht, sobald der Zweck der Bearbeitung entfällt und keine gesetzlichen Aufbewahrungspflichten (z. B. nach HGB oder AO) entgegenstehen.',
          `Sie haben jederzeit das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit sowie Widerspruch per E-Mail an ${LEGAL_OPERATOR.email}. Zudem besteht ein Beschwerderecht bei einer Datenschutz-Aufsichtsbehörde.`,
        ],
      },
    ],
  },

  rechtliches: {
    badge: 'Nutzungsrahmen, Haftung & RDG / StBerG',
    title: 'Rechtliche Hinweise & Nutzungsrahmen',
    subtitle: 'Klare Abgrenzung zur Rechts- und Steuerberatung sowie Grundsätze für den Betriebseinsatz',
    blocks: [
      {
        heading: '1. Keine Rechts- oder Steuerberatung (§§ 2, 3 RDG & StBerG)',
        highlight: true,
        paragraphs: [
          'Die unter dem Dach des SONAR Hub bereitgestellten Anwendungen (insbesondere das SONAR Cockpit, das SONAR Fördercockpit und das SONAR Managercockpit) sind rein technische Software-, Organisations-, Fristen- und Schreibassistenz-Werkzeuge für Unternehmen.',
          'Weder die Software noch der Anbieter erbringen individuelle Rechtsdienstleistungen im Sinne des Rechtsdienstleistungsgesetzes (RDG) oder geschäftsmäßige Hilfeleistung in Steuersachen im Sinne des Steuerberatungsgesetzes (StBerG). Die Systeme ersetzen keine Prüfung oder Beratung durch einen zugelassenen Rechtsanwalt, Steuerberater oder Wirtschaftsprüfer.',
        ],
      },
      {
        heading: '2. Eigenverantwortliche Endkontrolle & gesetzlicher Vertretungszwang',
        paragraphs: [
          'Sämtliche im System erzeugten Zusammenfassungen, Fristberechnungen, Strategie-Optionen und Schreiben-Entwürfe stellen unverbindliche Arbeitsvorlagen zur internen Unterstützung der Geschäftsführung dar.',
          'Vor jedem Versand per E-Mail, Fax oder Post sind Adressaten, Fristen, Zahlenangaben und Inhalte eigenverantwortlich durch den nutzenden Betrieb zu prüfen und freizugeben. In gerichtlichen oder behördlichen Verfahren mit gesetzlichem Vertretungszwang (z. B. § 78 ZPO vor Land- und Oberlandesgerichten, § 62 Abs. 4 FGO vor dem Bundesfinanzhof oder in Steuerstrafverfahren nach §§ 370 ff. AO) ist zwingend ein zugelassener Berufsträger einzuschalten.',
        ],
      },
      {
        heading: '3. Ausschließlicher B2B-Nutzungskreis',
        paragraphs: [
          'Die Nutzung sämtlicher SONAR-Systeme und Tarife steht ausschließlich Unternehmern, Gewerbetreibenden, Handwerksbetrieben, Freiberuflern und juristischen Personen im Rahmen ihrer geschäftlichen Tätigkeit offen (§ 14 BGB). Ein Vertragsschluss mit Verbrauchern (§ 13 BGB) findet nicht statt.',
        ],
      },
      {
        heading: '4. Urheberrecht, Lizenzumfang & Geheimhaltung',
        paragraphs: [
          'Freigeschaltete Kunden erhalten für die Dauer des vereinbarten Tarifs ein einfaches, nicht übertragbares Nutzungsrecht für ihren eigenen Geschäftsbetrieb. Das Auslesen von System-Prompts, Reverse Engineering, die Weitergabe von Zugangsdaten an Dritte oder der Weiterverkauf ohne schriftliche Partnervereinbarung sind untersagt (§§ 69a ff. UrhG, GeschGehG).',
        ],
      },
      {
        heading: '5. Anwendbares Recht & Gerichtsstand',
        paragraphs: [
          `Es gilt ausschließlich das Recht der Bundesrepublik Deutschland unter Ausschluss des UN-Kaufrechts. Ausschließlicher Gerichtsstand für alle Streitigkeiten mit Kaufleuten, juristischen Personen des öffentlichen Rechts oder öffentlich-rechtlichen Sondervermögen ist ${LEGAL_OPERATOR.jurisdictionCity}.`,
        ],
      },
    ],
  },

  barrierefreiheit: {
    badge: 'Digitale Zugänglichkeit gemäß BFSG / EN 301 549 / WCAG 2.1 AA',
    title: 'Erklärung zur Barrierefreiheit',
    subtitle:
      'Unser Anspruch an barrierearme, tastatur- und screenreadertaugliche Unternehmenswerkzeuge unter sonar-hub.de',
    blocks: [
      {
        heading: '1. Geltungsbereich & freiwillige B2B-Selbstverpflichtung',
        highlight: true,
        paragraphs: [
          `Diese Erklärung zur digitalen Barrierefreiheit gilt für das Webangebot unter sonar-hub.de inklusive aller Produkt- und Informationsseiten (/cockpit, /foerdercockpit, /managercockpit) der ${LEGAL_OPERATOR.company}.`,
          'Sämtliche Leistungen des SONAR Hub richten sich ausschließlich an gewerbliche Unternehmen, Freiberufler und Betriebe im Sinne des § 14 BGB (reiner B2B-Bereich außerhalb des verbraucherrechtlichen Pflichtkreises nach § 1 Abs. 2 BFSG). Unabhängig davon gestalten wir unsere Webseiten und Arbeitsumgebungen aus Überzeugung nach den Vorgaben der europäischen Norm EN 301 549, der BITV 2.0 sowie den Web Content Accessibility Guidelines (WCAG) 2.1 auf Konformitätsstufe AA.',
        ],
      },
      {
        heading: '2. Stand der Vereinbarkeit & umgesetzte technische Maßnahmen',
        paragraphs: [
          'Das öffentliche Portal sonar-hub.de ist mit den Anforderungen der WCAG 2.1 (Stufe AA) weitgehend vereinbar. Im Einzelnen haben wir folgende technische Zugänglichkeitsstandards fest in unsere Architektur integriert:',
          '• Wahrnehmbarkeit & Kontraststärke: Klare Schriftführung, hohe Text-Hintergrund-Kontraste (mindestens 4,5:1), Verzicht auf rein farbcodierte Statusinformationen sowie eine integrierte Barrierefreiheits-Leiste zur individuellen Anpassung von Schriftgröße (100 % / 112 % / 125 %), Hochkontrast-Darstellung und Link-Unterstreichung.',
          '• Vollständige Tastaturbedienbarkeit: Sämtliche Navigationselemente, Formulare, Auswahlfelder und Schalter sind ohne Maus per Tastatur (Tab, Shift+Tab, Enter, Leertaste, Escape) erreichbar, verfügen über deutlich sichtbare Fokusringe (:focus-visible) und bieten am Seitenbeginn einen direkten Sprunglink zum Hauptinhalt.',
          '• Semantik & Screenreader-Unterstützung: Saubere HTML5-Strukturmerkmale (header, nav, main, article, section, footer), konsistente Überschriftenebenen, eindeutig verknüpfte Formular-Labels sowie ARIA-Live-Rückmeldungen bei Formulareingaben.',
          '• Reduzierte Bewegung & Zoom-Fähigkeit: Automatische Beachtung der Systemeinstellung „prefers-reduced-motion“ (sowie manueller Animations-Stopp) und verlustfreie Skalierbarkeit bis 200 % Browser-Zoom auf allen Endgeräten.',
        ],
      },
      {
        heading: '3. Bekannte Einschränkungen bei externen Fremddokumenten',
        paragraphs: [
          'Innerhalb der produktiven Fachanwendungen verarbeiten Nutzer häufig Dokumente externer Behörden, Gerichte oder Geschäftspartner (z. B. eingescannte Papierpost oder Telefax-Übertragungsberichte im Bild-PDF-Format), die vom jeweiligen Absender nicht barrierefrei nach PDF/UA erstellt wurden. Zur Überbrückung stellt das SONAR Cockpit eine integrierte Texterkennung (OCR) bereit, die Bild-Scans in maschinenlesbaren Volltext überführt.',
        ],
      },
      {
        heading: '4. Barriere melden & direkter Kontakt',
        paragraphs: [
          `Sollten Ihnen beim Besuch von sonar-hub.de oder bei der Nutzung unserer Systeme Barrieren auffallen oder benötigen Sie Inhalte in einer zugänglicheren Form, schreiben Sie uns jederzeit direkt an ${LEGAL_OPERATOR.email}.`,
          `Postanschrift: ${LEGAL_OPERATOR.company}, Inhaber ${LEGAL_OPERATOR.owner}, ${LEGAL_OPERATOR.street}, ${LEGAL_OPERATOR.zipCity}. Wir prüfen jeden Hinweis umgehend und melden uns in der Regel innerhalb von fünf Werktagen mit einer konkreten Lösung zurück.`,
        ],
      },
      {
        heading: '5. Zuständige Marktüberwachungsstelle & Stand der Erklärung',
        paragraphs: [
          'Zuständige Behörde für die Marktüberwachung nach dem Barrierefreiheitsstärkungsgesetz (soweit anwendbar) ist die Marktüberwachungsstelle der Länder für die Barrierefreiheit von Produkten und Dienstleistungen (MLBF) in Magdeburg (Sachsen-Anhalt).',
          'Diese Erklärung wurde im Dezember 2026 auf Grundlage einer technischen Selbstbewertung nach WCAG 2.1 AA / EN 301 549 erstellt und wird bei Funktionserweiterungen fortlaufend aktualisiert.',
        ],
      },
    ],
  },
};

export default function PublicLegalPage({ activePage, onNavigate }: PublicLegalPageProps) {
  const safeKey: LegalRoute = LEGAL_CONTENT[activePage] ? activePage : 'impressum';
  const current = LEGAL_CONTENT[safeKey];

  return (
    <PublicLayout
      activeRoute={safeKey as PublicRoute}
      onNavigate={onNavigate}
      loginApp="cockpit"
      loginLabel="App-Login"
      ctaLabel="Zugang anfragen"
    >
      <div
        className="sh-container"
        style={{
          maxWidth: '900px',
          paddingTop: '36px',
          paddingBottom: '64px',
          display: 'grid',
          gap: '24px',
        }}
      >
        {/* Umschaltleiste zwischen den 4 eigenen Rechts- & Barrierefreiheits-Unterseiten */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="sh-btn-outline"
          >
            ← Zurück zur Startseite
          </button>

          <nav
            aria-label="Rechtliche Unterseiten und Barrierefreiheit"
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
          >
            {(
              [
                ['impressum', 'Impressum'],
                ['datenschutz', 'Datenschutz'],
                ['rechtliches', 'Rechtliches & RDG'],
                ['barrierefreiheit', 'Barrierefreiheit'],
              ] as const
            ).map(([key, label]) => {
              const isCurrent = safeKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-current={isCurrent ? 'page' : undefined}
                  onClick={() => onNavigate(key)}
                  className={isCurrent ? 'sh-btn-primary' : 'sh-btn-outline'}
                  style={{ height: '40px', padding: '0 15px', fontSize: '13.5px' }}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Inhalt der gewählten Rechts- / Barrierefreiheits-Unterseite */}
        <article
          aria-labelledby="sonar-legal-page-heading"
          className="sh-card"
          style={{ padding: '34px 30px', display: 'grid', gap: '24px' }}
        >
          <div>
            <div className="sh-badge-sky" style={{ marginBottom: '12px' }}>
              {current.badge}
            </div>
            <h1
              id="sonar-legal-page-heading"
              style={{ fontSize: '32px', fontWeight: 800, marginBottom: '8px' }}
            >
              {current.title}
            </h1>
            <p style={{ fontSize: '15.5px', fontWeight: 700, color: SONAR_PALETTE.ochre }}>
              {current.subtitle}
            </p>
          </div>

          <div style={{ display: 'grid', gap: '20px' }}>
            {current.blocks.map((block, idx) => {
              const sectionHeadingId = `legal-sec-${safeKey}-${idx}`;
              return (
                <section
                  key={block.heading}
                  aria-labelledby={sectionHeadingId}
                  style={
                    block.highlight
                      ? {
                          backgroundColor: SONAR_PALETTE.ochreSoft,
                          border: `1.5px solid ${SONAR_PALETTE.ochreBorder}`,
                          borderRadius: '12px',
                          padding: '20px 22px',
                          display: 'grid',
                          gap: '10px',
                        }
                      : {
                          borderTop: `1px solid ${SONAR_PALETTE.line}`,
                          paddingTop: '18px',
                          display: 'grid',
                          gap: '8px',
                        }
                  }
                >
                  <h2
                    id={sectionHeadingId}
                    style={{
                      fontSize: '18px',
                      fontWeight: 800,
                      color: block.highlight ? SONAR_PALETTE.ochre : SONAR_PALETTE.navy,
                    }}
                  >
                    {block.heading}
                  </h2>
                  {block.paragraphs.map((p) => (
                    <p
                      key={p}
                      style={{
                        fontSize: '15px',
                        fontWeight: 600,
                        lineHeight: 1.65,
                        color: SONAR_PALETTE.navyMid,
                      }}
                    >
                      {p}
                    </p>
                  ))}
                </section>
              );
            })}
          </div>
        </article>
      </div>
    </PublicLayout>
  );
}
