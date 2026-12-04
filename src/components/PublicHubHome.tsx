// src/components/PublicHubHome.tsx
// Öffentliche Dachmarken-Startseite (sonar-hub.de) im 3-Farben-Design: Empfang, Praxis-Trust & Einstieg in die 3 Werkzeuge

import PublicLayout, {
  PublicAccessForm,
  SONAR_PALETTE,
  type PublicRoute,
} from './PublicLayout';
import { buildSubdomainAppUrl } from '../utils/affiliate';

interface PublicHubHomeProps {
  // Kompatibel mit bisherigem 3-Wege-Router und erweitertem App-Router
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onNavigate: (target: any, anchorId?: string) => void;
}

interface HubToolCard {
  id: 'cockpit' | 'foerdercockpit' | 'managercockpit';
  badge: string;
  title: string;
  summary: string;
  bullets: string[];
  ctaText: string;
  appKey: 'cockpit' | 'foerder' | 'management';
  subdomainLabel: string;
}

const HUB_TOOLS: HubToolCard[] = [
  {
    id: 'cockpit',
    badge: 'Akten, Fristen & Versand',
    title: 'SONAR Cockpit',
    summary:
      'Behördenpost, Verträge, Fristen sowie direkter E-Mail- und Fax-Versand mit Sendebericht sauber an einem Platz.',
    bullets: [
      'Alle Eingänge, Akten & Fristen sofort im Blick',
      'Schreiben vorbereiten & direkt mit Nachweis versenden',
      'Klare Monatspakete ab 250 € netto (0 € Einrichtung)',
    ],
    ctaText: 'Cockpit ansehen',
    appKey: 'cockpit',
    subdomainLabel: 'cockpit.sonar-hub.de',
  },
  {
    id: 'foerdercockpit',
    badge: 'Zuschüsse & Nachweise',
    title: 'SONAR Fördercockpit',
    summary:
      'Beratungs- und Digitalisierungsförderung strukturiert abwickeln – mit festen Schritten, Fristen und geordneten Nachweisen.',
    bullets: [
      'Klare Schrittfolge vom Antrag bis zum Verwendungsnachweis',
      'Unterlagen zentral gebündelt statt E-Mail-Pingpong',
      'Saubere Zusammenarbeit zwischen Betrieb und Beratung',
    ],
    ctaText: 'Fördercockpit ansehen',
    appKey: 'foerder',
    subdomainLabel: 'foerder.sonar-hub.de',
  },
  {
    id: 'managercockpit',
    badge: 'Aufgaben, Zahlen & Team',
    title: 'SONAR Managercockpit',
    summary:
      'Tagesgeschäft, offene Wiedervorlagen, Zahlungsflüsse und interne Team-Abstimmung übersichtlich in einer Zentrale.',
    bullets: [
      'Aufgaben & Zuständigkeiten ohne Reibungsverluste',
      'Einnahmen, Ausgaben & Projektstände auf einen Blick',
      'Direkte Abstimmung im Team ohne Tool-Chaos',
    ],
    ctaText: 'Managercockpit ansehen',
    appKey: 'management',
    subdomainLabel: 'management.sonar-hub.de',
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

export default function PublicHubHome({ onNavigate }: PublicHubHomeProps) {
  const handleNavigate = (target: PublicRoute, anchorId?: string) => {
    onNavigate(target, anchorId);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <PublicLayout
      activeRoute="home"
      onNavigate={handleNavigate}
      loginApp="cockpit"
      loginLabel="Cockpit-Login"
      ctaLabel="Zugang anfragen"
    >
      <div
        className="sh-container"
        style={{ paddingTop: '36px', paddingBottom: '64px', display: 'grid', gap: '40px' }}
      >
        {/* 1. HERO: EMPFANG & ÜBERBLICK */}
        <section className="sh-card" style={{ padding: '40px 32px' }}>
          <div className="sh-badge-sky" style={{ marginBottom: '16px' }}>
            Aus der Unternehmer-Praxis • Seit über 1 Jahr im Live-Betrieb
          </div>

          <h1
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
            <button
              type="button"
              onClick={() => handleNavigate('cockpit')}
              className="sh-btn-primary"
            >
              Zum SONAR Cockpit
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('bereiche')}
              className="sh-btn-secondary"
            >
              Alle drei Tools entdecken
            </button>
          </div>

          {/* Kompakte Kennzahlen-Leiste */}
          <div
            style={{
              borderTop: `1px solid ${SONAR_PALETTE.line}`,
              paddingTop: '20px',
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
                100+ echte Vorgänge
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Bewährt bei Ämtern, Kassen, Verträgen & Förderprozessen
              </div>
            </div>
            <div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: SONAR_PALETTE.navy }}>
                Sofort startklar
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
                Kein monatelanges IT-Projekt, klare Oberfläche ohne Fachchinesisch
              </div>
            </div>
          </div>
        </section>

        {/* 2. TRUST-SEKTION: ECHTE ERGEBNISSE AUS DEM BETRIEBSALLTAG */}
        <section className="sh-card" style={{ padding: '34px 28px' }}>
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
            <h2 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '8px' }}>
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
        </section>

        {/* 3. DIE DREI TOOLS IM ÜBERBLICK (GLEICHE KARTEN- & BUTTON-HÖHEN) */}
        <section id="bereiche">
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
            <h2 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '6px' }}>
              Wählen Sie den Bereich, der Ihren Schreibtisch heute am stärksten entlastet
            </h2>
            <p style={{ fontSize: '15.5px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Jedes System hat eine eigene Übersichtsseite mit allen Details sowie einen direkten
              Login für freigeschaltete Betriebe.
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
                  minHeight: '420px',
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

                <div style={{ display: 'grid', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => handleNavigate(tool.id)}
                    className="sh-btn-primary"
                    style={{ width: '100%', height: '46px', whiteSpace: 'nowrap' }}
                  >
                    {tool.ctaText}
                  </button>

                  <a
                    href={buildSubdomainAppUrl(tool.appKey, 'login')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sh-btn-secondary"
                    style={{
                      width: '100%',
                      height: '44px',
                      fontSize: '13.5px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Direkt-Login ({tool.subdomainLabel})
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 4. HINTERGRUND: WARUM VON UNTERNEHMERN GEBAUT */}
        <section
          className="sh-card"
          style={{
            backgroundColor: SONAR_PALETTE.skySoft,
            borderColor: SONAR_PALETTE.skyBorder,
            padding: '30px 28px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '20px',
          }}
        >
          <div style={{ maxWidth: '720px' }}>
            <h2 style={{ fontSize: '23px', fontWeight: 800, marginBottom: '8px' }}>
              Warum wir unsere Werkzeuge selbst gebaut haben
            </h2>
            <p style={{ fontSize: '15px', fontWeight: 600, color: SONAR_PALETTE.navyMid }}>
              Wer einen Betrieb führt, will abends nicht noch stundenlang Ordner wälzen, Fristen
              suchen oder für jeden Standardbrief hunderte Euro ausgeben. Deshalb sind alle
              SONAR-Systeme im echten Unternehmer-Alltag gewachsen: einfach bedienbar, klar in der
              Sprache und sofort einsatzbereit.
            </p>
          </div>

          <button
            type="button"
            onClick={() => scrollToSection('zugang-anfragen')}
            className="sh-btn-primary"
          >
            Unverbindlich Zugang anfragen
          </button>
        </section>

        {/* 5. DIREKTE ZUGANGSANFRAGE (SUPABASE) */}
        <PublicAccessForm defaultArea="cockpit" onNavigate={handleNavigate} />
      </div>
    </PublicLayout>
  );
}