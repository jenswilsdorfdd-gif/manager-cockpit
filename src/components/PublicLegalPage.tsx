// src/components/PublicLegalPage.tsx
// Öffentliche Rechts- & Barrierefreiheits-Unterseiten (/impressum, /datenschutz, /rechtliches [/agb], /barrierefreiheit)
// Verbindliches Rechtspaket Version 1.0 (Stand: 14.12.2026) im einheitlichen SONAR-Design (BFSG / BITV 2.0 / WCAG 2.1 AA konform)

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
  paragraphs?: string[];
  bullets?: string[];
  highlight?: boolean;
}

const LEGAL_CONTENT: Record<
  LegalRoute,
  {
    badge: string;
    title: string;
    subtitle: string;
    versionMeta: string;
    blocks: LegalBlock[];
  }
> = {
  impressum: {
    badge: 'Anbieterkennzeichnung gemäß § 5 DDG',
    title: 'Impressum',
    subtitle:
      'Einheitliche Pflichtangaben für alle öffentlichen Webseiten (sonar-hub.de) und Anwendungen (SONAR COCKPIT, SONAR MANAGERCOCKPIT, SONAR FÖRDERCOCKPIT)',
    versionMeta: 'Stand: 14.12.2026 · Version 1.0',
    blocks: [
      {
        heading: '1. Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)',
        paragraphs: [
          `${LEGAL_OPERATOR.company}`,
          `Inhaber: ${LEGAL_OPERATOR.owner} (${LEGAL_OPERATOR.legalFormNote})`,
          `${LEGAL_OPERATOR.street}, ${LEGAL_OPERATOR.zipCity}, ${LEGAL_OPERATOR.country}`,
        ],
      },
      {
        heading: '2. Kontakt',
        paragraphs: [
          `E-Mail: ${LEGAL_OPERATOR.email}`,
          `Telefon: ${LEGAL_OPERATOR.phone}`,
          `Internet: ${LEGAL_OPERATOR.website}`,
        ],
      },
      {
        heading: '3. Registrierung für Fördermittelberatung',
        paragraphs: [
          'Registrierter Unternehmensberater beim Bundesamt für Wirtschaft und Ausfuhrkontrolle (BAFA) für die Förderprogramme zur Förderung von Unternehmensberatungen für KMU.',
          `BAFA-Berater-ID: ${LEGAL_OPERATOR.bafaId}`,
        ],
      },
      {
        heading: '4. Verantwortlich für journalistisch-redaktionelle Inhalte gemäß § 18 Abs. 2 MStV',
        paragraphs: [
          `${LEGAL_OPERATOR.owner}, ${LEGAL_OPERATOR.street}, ${LEGAL_OPERATOR.zipCity}`,
        ],
      },
      {
        heading: '5. B2B-Hinweis (§ 14 BGB) und Streitschlichtung (§ 36 VSBG)',
        paragraphs: [
          'Sämtliche Angebote, Software-Lizenzen und Beratungsleistungen auf sonar-hub.de sowie den zugehörigen Subdomains richten sich ausschließlich an Unternehmer im Sinne des § 14 BGB, juristische Personen des öffentlichen Rechts und öffentlich-rechtliche Sondervermögen (B2B). Ein Angebot an Verbraucher im Sinne des § 13 BGB besteht nicht.',
          'Wir sind weder verpflichtet noch bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen (§ 36 VSBG).',
        ],
      },
      {
        heading: '6. Gesetzliche Abgrenzung (RDG / StBerG / Fördermittel)',
        highlight: true,
        paragraphs: [
          'Die Software-Anwendungen der SONAR-Plattform sind technische Arbeits-, Dokumenten-, Fristen- und KI-Assistenzsysteme. Sie erbringen keine Rechtsdienstleistungen im Sinne des Rechtsdienstleistungsgesetzes (RDG) und keine Hilfeleistung in Steuersachen im Sinne des Steuerberatungsgesetzes (StBerG). Sämtliche KI-Entwürfe bedürfen der eigenverantwortlichen menschlichen Prüfung und Freigabe.',
          'Fördermittelberatungen erfolgen als eigenständige Dienstverträge ohne Bewilligungsgarantie; die Entscheidung über Förderanträge obliegt allein den zuständigen Förderstellen.',
        ],
      },
      {
        heading: '7. Urheber-, Marken- und Schutzrechtshinweis',
        paragraphs: [
          'Alle Inhalte, Software-Architekturen, Benutzeroberflächen, Quellcodes, Texte, Grafiken und Systemstrukturen der SONAR-Plattform unterliegen dem deutschen Urheber- und Leistungsschutzrecht (§§ 69a ff. UrhG) sowie dem Schutz von Geschäftsgeheimnissen (GeschGehG). Jede nicht ausdrücklich vertraglich gestattete Vervielfältigung, Bearbeitung, Verbreitung oder automatisierte Auslesung ist untersagt.',
        ],
      },
    ],
  },

  datenschutz: {
    badge: 'Informationen gemäß Art. 13, 14 DSGVO, § 25 TDDDG & Art. 50 EU-KI-VO',
    title: 'Datenschutzerklärung & KI-Transparenzhinweise',
    subtitle:
      'Informationen zur Verarbeitung personenbezogener Daten für sonar-hub.de, SONAR COCKPIT, SONAR MANAGERCOCKPIT und SONAR FÖRDERCOCKPIT',
    versionMeta: 'Stand: 14.12.2026 · Version 1.0',
    blocks: [
      {
        heading: '1. Verantwortlicher und Geltungsbereich',
        paragraphs: [
          `Verantwortlicher im Sinne des Art. 4 Nr. 7 DSGVO ist die ${LEGAL_OPERATOR.company}, Inhaber: ${LEGAL_OPERATOR.owner}, ${LEGAL_OPERATOR.street}, ${LEGAL_OPERATOR.zipCity}, ${LEGAL_OPERATOR.country}, E-Mail: ${LEGAL_OPERATOR.email}, Telefon: ${LEGAL_OPERATOR.phone}.`,
          'Betrieblicher Datenschutzbeauftragter: Ein betrieblicher Datenschutzbeauftragter ist nach den gesetzlichen Vorgaben des § 38 BDSG derzeit nicht erforderlich. Bei jeglichen Fragen zum Schutz Ihrer Daten oder zur Wahrnehmung Ihrer Betroffenenrechte wenden Sie sich bitte direkt an den oben bezeichneten Verantwortlichen.',
          'Geltungsbereich: Diese Datenschutzerklärung gilt für den Besuch und die Nutzung der öffentlichen Informations- und Angebotswebseiten unter sonar-hub.de einschließlich aller zugehörigen Unterseiten sowie für die Authentifizierung, den Zugang und die operative Nutzung der webbasierten B2B-Softwareanwendungen SONAR COCKPIT (cockpit.sonar-hub.de), SONAR MANAGERCOCKPIT (management.sonar-hub.de) und SONAR FÖRDERCOCKPIT (foerder.sonar-hub.de).',
        ],
        bullets: [
          'Eigene Verantwortlichkeit (Art. 4 Nr. 7 DSGVO): Soweit wir Daten von Webseitenbesuchern, geschäftliche Anfragen, Daten zur Begründung, Durchführung und Abrechnung von Vertragsverhältnissen, Benutzer-Logins sowie technische Audit- und Abrechnungsdaten erheben und verarbeiten, handeln wir als eigenständiger Verantwortlicher.',
          'Auftragsverarbeitung (Art. 28 DSGVO): Soweit unsere B2B-Kunden innerhalb der bereitgestellten Softwareanwendungen eigene Datenbestände (insbesondere Mandanten-, Akten-, Debitoren-, Gegner-, Förder- oder Belegdaten) einpflegen und automatisiert verarbeiten lassen, erfolgt dies ausschließlich weisungsgebunden im Rahmen einer Auftragsverarbeitung. Hierfür gilt vorrangig der zwischen den Parteien elektronisch geschlossene Auftragsverarbeitungsvertrag (AVV Version 1.0).',
        ],
      },
      {
        heading: '2. Hosting, Server-Logfiles und georedundante Standby-Infrastruktur',
        paragraphs: [
          'Bei jedem Aufruf unserer Webseiten und Softwareanwendungen werden durch die eingesetzten Webserver automatisiert technische Verbindungsdaten (IP-Adresse des anfragenden Geräts, Datum und Uhrzeit der Serveranfrage, aufgerufene URL, HTTP-Statuscode, übertragene Datenmenge, Browsertyp/-version und Betriebssystem) temporär in Server-Logfiles verarbeitet. Die Speicherung erfolgt zur Gewährleistung des stabilen Verbindungsaufbaus, der Systemintegrität, der Abwehr von Cyberangriffen und der Fehleranalyse und wird nach Wegfall des Zwecks unverzüglich gelöscht (Rechtsgrundlage: Art. 6 Abs. 1 UAbs. 1 Buchst. f DSGVO).',
        ],
        bullets: [
          'Frontend-Hosting und Edge-Auslieferung: Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA (primär EU-Serverknotenpunkte; EU-Standardvertragsklauseln & EU-US Data Privacy Framework).',
          'Primäre Datenbank, Authentifizierungsdienst und Dateispeicher: Supabase Inc., 77 McInnis Ave, San Rafael, CA 94901, USA. Das gesamte Datenbank-Cluster und die Dateispeicherinstanzen werden fest in der Rechenzentrumsregion Frankfurt am Main (Deutschland) betrieben.',
          'Georedundante Offsite-Backups, Fallback-Relay und Standby-Systeme: Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Deutschland (AES-256-GPG-verschlüsselte Systemsicherungen, dediziertes deutsches STARTTLS-Fallback-Mail-Relay sowie Standby-Frontends auf ISO-27001-zertifizierter Infrastruktur in Deutschland).',
        ],
      },
      {
        heading: '3. Verzicht auf Werbe-Tracking, lokale Browser-Speicherung und Partner-Zuordnung',
        paragraphs: [
          'Konsequenter Verzicht auf Marketing- und Drittanbieter-Tracking: Auf sonar-hub.de und innerhalb der SONAR-Softwareanwendungen werden grundsätzlich keine Werbe-Cookies, Retargeting-Pixel, Analysewerkzeuge von Drittanbietern oder seitenübergreifende Nutzerprofile eingesetzt.',
          'Technisch notwendige lokale Speicherungen (§ 25 Abs. 2 Nr. 2 TDDDG & Art. 6 Abs. 1 UAbs. 1 Buchst. f DSGVO): Für den regulären Betrieb werden ausschließlich technisch unentbehrliche Einstellungen lokal im Browser (localStorage / sessionStorage) abgelegt – insbesondere Farbschema-Präferenzen (Papier-Weiß / Dark Mode), Barrierefreiheits-Einstellungen (Schriftgrad, Kontrast, Ruhemodus), UI-Status (z. B. Inbox-Zero-Zustand) sowie Sitzungs- und Authentifizierungs-Token (JWT).',
          'Geschäftliche Partner-Zuordnung über Empfehlungslinks: Erreicht ein B2B-Interessent unsere Webseiten über einen Partner-Empfehlungslink (?ref=...), wird diese rein geschäftliche Kennung im lokalen Speicher bzw. als First-Party-Cookie für maximal 30 Tage vorgehalten, um im Falle einer konkreten Anfrage die Betreuer- und Provisionszuordnung zu gewährleisten (Art. 6 Abs. 1 UAbs. 1 Buchst. f DSGVO; kein seitenübergreifendes Profiling).',
        ],
      },
      {
        heading: '4. B2B-Kontakt-, Demo- und Förderanfragen',
        paragraphs: [
          'Über unsere Online-Formulare (Kontakt, Produkt-Demonstration, Rückrufwunsch oder Fördervorprüfung unter foerder.sonar-hub.de/foerderanfrage) verarbeiten wir Vor- und Nachname, geschäftliche E-Mail-Adresse, geschäftliche Telefonnummer, Firmenname, ggf. Rechtsform, Anschrift, Webseite sowie vom Nutzer übermittelte Projekt- oder Nachweisangaben.',
          'Die Verarbeitung dient der Bearbeitung Ihrer Anfrage, der Verifizierung der Unternehmereigenschaft (§ 14 BGB), der Bereitstellung individualisierter Demo-Zugänge (Türsteher-Prüfung gegen Missbrauch) sowie der Vertragsanbahnung (Rechtsgrundlage: Art. 6 Abs. 1 UAbs. 1 Buchst. b DSGVO).',
        ],
      },
      {
        heading: '5. Benutzerkonten, Zwei-Faktor-Authentifizierung (TOTP / AAL2) und Kontoschutz',
        paragraphs: [
          'Für passwortgeschützte Cockpit-Zugänge verarbeiten wir E-Mail-Adresse, Benutzer-ID, kryptografisch gehashte Passwörter bzw. auf 7 Tage befristete Einmal-Aktivierungslinks, Rollen-/Mandantenbindungen sowie revisionssichere Audit-Protokolle (Art. 6 Abs. 1 UAbs. 1 Buchst. b DSGVO).',
          'Zwei-Faktor-Authentifizierung & 30-Tage-Gerätevertrauen: Bei aktivierter Option für vertrauenswürdige Endgeräte wird ein pseudonymisierter kryptografischer Geräte-Fingerprint-Hash für maximal 30 Tage hinterlegt, um wiederholte TOTP-Abfragen am identischen Arbeitsplatz zu vermeiden (Art. 6 Abs. 1 UAbs. 1 Buchst. f i. V. m. Art. 32 DSGVO).',
          'Automatisierter Anomalie- und Kontoschutz: Sicherheitsmechanismen prüfen Authentifizierungsmuster auf Brute-Force-Angriffe oder unbefugte Massendatenabzüge und können betroffene Konten zum Schutz der Mandantendaten temporär in Quarantäne versetzen (Art. 6 Abs. 1 UAbs. 1 Buchst. f und c i. V. m. Art. 32 DSGVO).',
        ],
      },
      {
        heading: '6. Vertragsabwicklung, ZUGFeRD-E-Rechnung und Null-Zahlungsdaten-Prinzip',
        paragraphs: [
          'Bei elektronischem Vertragsabschluss über unsere Click-Wrap-Engine protokollieren wir manipulationssicher Dokumenttyp, Dokumentversion, SHA-256-Prüfsumme, Zeitstempel und User-Agent (Art. 6 Abs. 1 UAbs. 1 Buchst. b und c i. V. m. Art. 5 Abs. 2 DSGVO).',
          'Null-Zahlungsdaten-Prinzip: Wir verzichten vollständig auf externe Payment-Dienstleister (wie Stripe) sowie auf die Erhebung oder Speicherung von Kreditkartendaten oder SEPA-Lastschrift-Tokens. Die Zahlungsabwicklung erfolgt ausschließlich per Banküberweisung oder Dauerauftrag auf Basis strukturierter ZUGFeRD-E-Rechnungen (Standard EN 16931 inkl. EPC-GiroCode). Rechnungs- und Buchungsbelege werden gemäß § 147 AO und § 257 HGB bis zu zehn Jahre aufbewahrt (Art. 6 Abs. 1 UAbs. 1 Buchst. c DSGVO).',
        ],
      },
      {
        heading: '7. Künstliche Intelligenz, Transparenz nach Art. 50 EU-KI-VO und Lokaler Privacy-Shield',
        highlight: true,
        paragraphs: [
          'KI-Transparenzhinweis gemäß Art. 50 Verordnung (EU) 2024/1689 (EU-KI-VO): Innerhalb von SONAR COCKPIT (Dokumenten-Ingestion, Schnell-Analyse, 4-Stationen-War-Room) und SONAR FÖRDERCOCKPIT (Entwurfsgenerierung für Beratungsberichte) kommen KI-Systeme auf Basis großer Sprachmodelle als vorbereitendes Assistenzwerkzeug zum Einsatz. Alle generierten Texte und Analysen sind als KI-Erzeugnisse gekennzeichnet und bedürfen zwingend der menschlichen Prüfung und Freigabe (Human-in-the-Loop). Eine automatisierte Entscheidungsfindung nach Art. 22 DSGVO findet nicht statt.',
          'Lokaler Privacy-Shield (Clientseitige Pseudonymisierung): Im SONAR COCKPIT werden schutzbedürftige Entitäten (Namen, Firmennamen, Bankverbindungen, Steuernummern, Adressdaten) noch lokal im Browser des Nutzers durch neutrale Platzhalter-Token ersetzt, bevor Textinhalte an externe KI-Modelle übertragen werden; die Rückübersetzung erfolgt lokal auf dem Endgerät des Nutzers.',
          'Kommerzielle KI-Schnittstellen ohne Modelltraining: Wir binden ausschließlich kommerzielle Unternehmens-APIs von Anthropic PBC (Claude) und Google Cloud Ireland Limited / Google LLC (Gemini) unter vertraglichem Ausschluss von Modelltraining auf Kundendaten (Zero-Training-Garantie) an (Art. 6 Abs. 1 UAbs. 1 Buchst. b und f DSGVO).',
        ],
      },
      {
        heading: '8. Zero-Standing-Access und 60-Minuten-Support-Freigabe (Break-Glass)',
        paragraphs: [
          'Entwickler, Administratoren und Support-Mitarbeitende haben im Regelbetrieb technisch keinen Zugriff auf Mandantenakten (strikte PostgreSQL Row Level Security). Ein vorübergehender Support-Einblick ist ausschließlich möglich, wenn der Kunde diesen aktiv in der Anwendung auslöst, das Support-Personal per Zwei-Faktor-Authentifizierung (AAL2) verifiziert ist und das kryptografisch auf maximal 60 Minuten befristete Zeitfenster läuft; jeder Zugriff wird unveränderbar im Audit-Log protokolliert (Art. 6 Abs. 1 UAbs. 1 Buchst. b i. V. m. Art. 32 DSGVO).',
        ],
      },
      {
        heading: '9. E-Mail- und Cloud-Fax-Verarbeitung',
        paragraphs: [
          'Für transaktionsbezogene E-Mails und Systembenachrichtigungen nutzen wir Resend (Plus Five Five, Inc., San Francisco, USA; TLS-verschlüsselt) sowie als sekundäres EU-Fallback-Relay ein eigenes deutsches Mail-Relay bei der Hetzner Online GmbH (zwingend STARTTLS-verschlüsselt).',
          'Für den optionalen elektronischen Faxversand und den Empfang qualifizierter PDF-Sendeberichte im SONAR COCKPIT wird das deutsche Gateway von Simple-Fax.de (ingo bünting datensysteme, Theodor-Heuss-Str. 45, 38122 Braunschweig, Deutschland) über HTTPS/TLS genutzt (Art. 6 Abs. 1 UAbs. 1 Buchst. b DSGVO).',
        ],
      },
      {
        heading: '10. Übermittlung personenbezogener Daten in Drittländer',
        paragraphs: [
          'Primäre Datenbanken, Dateiserver und Sicherungssysteme werden in Deutschland (Frankfurt am Main, Falkenstein/Vogtland) betrieben. Soweit Dienstleister mit Sitz in den USA eingebunden sind (Vercel, Supabase, Resend, Anthropic, Google Cloud), stützen wir Übermittlungen auf das EU-US Data Privacy Framework (Art. 45 DSGVO), abgeschlossene EU-Standardvertragsklauseln (Art. 46 Abs. 2 Buchst. c DSGVO) sowie ergänzende technische Schutzmaßnahmen (TLS 1.3, clientseitiger Privacy-Shield, No-Training-Garantien).',
        ],
      },
      {
        heading: '11. Speicherdauer, EU-Data-Act-Export und Datenlöschung',
        paragraphs: [
          'Personenbezogene Daten werden gelöscht, sobald der Speicherzweck entfällt und keine gesetzlichen Aufbewahrungsfristen (6 Jahre nach § 257 Abs. 1 Nr. 4 HGB; 10 Jahre für Buchungsbelege/Rechnungen nach § 147 AO, § 257 HGB; Verjährungsfristen nach §§ 195, 199 BGB) entgegenstehen.',
          'Datenportabilität nach dem EU Data Act (VO (EU) 2023/2854): Kunden steht im laufenden Betrieb jederzeit ein kostenfreier 1-Klick-ZIP-Export ihrer Akten, Dokumente und Metadaten zur Verfügung. Nach Vertragsende gilt eine 30-tägige Übergangsfrist zum Datenexport, bevor sämtliche Produktivdaten der Kundeninstanz unwiderruflich gelöscht werden.',
        ],
      },
      {
        heading: '12. Betroffenenrechte und Beschwerderecht bei einer Aufsichtsbehörde',
        paragraphs: [
          `Ihnen stehen bei Vorliegen der gesetzlichen Voraussetzungen die Rechte auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16 DSGVO), Löschung (Art. 17 DSGVO), Einschränkung der Verarbeitung (Art. 18 DSGVO), Datenübertragbarkeit (Art. 20 DSGVO), Widerspruch gegen Verarbeitungen nach Art. 6 Abs. 1 UAbs. 1 Buchst. f DSGVO (Art. 21 DSGVO) sowie Widerruf erteilter Einwilligungen mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO) zu. Wenden Sie sich hierzu jederzeit an ${LEGAL_OPERATOR.email}.`,
          'Zudem besteht ein Beschwerderecht bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO). Zuständige Landesdatenschutzbehörde für unseren Geschäftssitz ist das Unabhängige Landeszentrum für Datenschutz Schleswig-Holstein (ULD), Holstenstraße 98, 24103 Kiel, Telefon: +49 431 988-1200, E-Mail: mail@datenschutzzentrum.de, Website: https://www.datenschutzzentrum.de.',
        ],
      },
    ],
  },

  rechtliches: {
    badge: 'B2B-SaaS-AGB Version 1.0 + Klartext-Orientierung (RDG / StBerG / EU Data Act)',
    title: 'Allgemeine Geschäftsbedingungen (B2B-SaaS-AGB) & Rechtliche Hinweise',
    subtitle:
      'Einheitliche Lizenz-, Einrichtungs- und Nutzungsbedingungen für SONAR COCKPIT, SONAR MANAGERCOCKPIT und SONAR FÖRDERCOCKPIT (SaaS-Berater)',
    versionMeta: 'Stand: 14.12.2026 · Version 1.0',
    blocks: [
      {
        heading: 'Klartext-Orientierungshilfe vorab (unverbindliche Kurzübersicht – rechtlich maßgeblich sind §§ 1–14 unten)',
        highlight: true,
        paragraphs: [
          'Was unsere Vertragsbedingungen für Sie im Unternehmensalltag konkret bedeuten – fair, transparent und ohne Kleingedrucktes-Fallen:',
        ],
        bullets: [
          'Reines B2B-Profi-Werkzeug (§ 14 BGB): SONAR richtet sich ausschließlich an Unternehmen, Selbstständige und Berater – keine Rechts- oder Steuerberatung (RDG / StBerG), jedes Schreiben geben Sie eigenverantwortlich frei (Human-in-the-Loop).',
          'Glatte Preise & Hetzner-Prinzip: Setup einmalig per Vorkasse (3.500 € für 1. Tool inkl. 1. Firma, +1.500 € je weiteres Tool, +500 € je weitere Firma; Enterprise ab 24.000 €). Laufende Monatslizenz (Bronze 250 € / Silber 450 € / Gold 750 € / +50 € Extra-Zugang) sowie 1-Klick-Zusatzpakete (40 € / 20 € / 15 €) erst nachträglich zum 1. des Folgemonats per ZUGFeRD-E-Rechnung – ohne Stripe oder Kreditkartenzwang.',
          'Keine Abo-Falle: Ohne Rabatt ab Monat 1 jederzeit monatlich kündbar (1 Monat zum Monatsende). Bei Rabattaktionen (Top-10 Beta-Tester 0 € Setup + -50 % Mon. 1–6, Frühbucher bis 15.01.2027 -50 % Mon. 1–6, MC-Kombi -50 % Mon. 1–12) gilt 12 Monate Mindestlaufzeit – danach ab Monat 13 automatisch monatlich kündbar (keine Jahresverlängerungs-Falle).',
          '100 % Datensouveränität & Zero-Standing-Access: Lokale Browser-Vorabschwärzung im Cockpit, kein Admin-Dauerzugriff (Support nur per 60-Min.-Kundenfreigabe), kostenfreier 1-Klick-ZIP-Export nach EU Data Act und saubere vertragliche Trennung zur BAFA-Förderberatung.',
        ],
      },
      {
        heading: '§ 1 Geltungsbereich, B2B-Exklusivität und Vertragssprache',
        paragraphs: [
          `(1) Diese Allgemeinen Geschäftsbedingungen (nachfolgend „AGB“) gelten für alle Verträge zwischen der ${LEGAL_OPERATOR.company}, ${LEGAL_OPERATOR.street}, ${LEGAL_OPERATOR.zipCity}, E-Mail: ${LEGAL_OPERATOR.email} (nachfolgend „Anbieter“) und ihren Geschäftskunden (nachfolgend „Kunde“) über die Einrichtung, Bereitstellung und Nutzung der cloudbasierten Software-as-a-Service-Anwendungen des SONAR-Ökosystems, insbesondere SONAR COCKPIT (cockpit.sonar-hub.de), SONAR MANAGERCOCKPIT (management.sonar-hub.de) sowie SONAR FÖRDERCOCKPIT in der SaaS-Berater-Version (foerder.sonar-hub.de) (nachfolgend einheitlich „SONAR-Plattform“ oder „Software“).`,
          '(2) Das Leistungsangebot des Anbieters richtet sich ausschließlich an Unternehmer im Sinne des § 14 BGB, juristische Personen des öffentlichen Rechts sowie öffentlich-rechtliche Sondervermögen. Verbraucher im Sinne des § 13 BGB sind von der Nutzung ausgeschlossen. Der Anbieter ist berechtigt, vor Vertragsschluss oder Freischaltung geeignete Nachweise über die Unternehmereigenschaft (z. B. Handelsregisterauszug, Gewerbeanmeldung, USt-IdNr.) anzufordern.',
          '(3) Abweichende, entgegenstehende oder ergänzende Allgemeine Geschäftsbedingungen des Kunden werden nicht Vertragsbestandteil, es sei denn, der Anbieter stimmt ihrer Geltung ausdrücklich in Textform (§ 126b BGB) zu. Dies gilt auch dann, wenn der Anbieter in Kenntnis abweichender Bedingungen des Kunden Leistungen vorbehaltlos erbringt.',
          '(4) Die Vertragssprache ist Deutsch. Maßgeblich ist ausschließlich die deutsche Sprachfassung.',
        ],
      },
      {
        heading: '§ 2 Vertragsschluss, Einbeziehung per Click-Wrap und Demo-Zugänge',
        paragraphs: [
          '(1) Darstellungen der SONAR-Plattform auf Webseiten (insbesondere unter sonar-hub.de), in Präsentationen oder Broschüren stellen noch kein rechtlich bindendes Angebot dar, sondern eine unverbindliche Aufforderung zur Angebotsabgabe (invitatio ad offerendum).',
          '(2) Der Hauptvertrag kommt durch Annahme eines individuellen Angebots des Anbieters in Textform (z. B. per E-Mail oder elektronische Bestätigung) sowie durch die elektronische Bestätigung dieser AGB und des Auftragsverarbeitungsvertrags (AVV gemäß Art. 28 Abs. 9 DSGVO) im vorgeschalteten Click-Wrap-Verfahren beim Erstlogin zustande. Der Anbieter protokolliert die elektronische Zustimmung revisionssicher (Dokumentenversion, SHA-256-Prüfsumme, Zeitstempel).',
          '(3) Sofern der Anbieter dem Kunden vorab einen kostenfreien, zeitlich oder mengenmäßig begrenzten Test- oder Demo-Zugang (z. B. mit Musterakten und begrenztem Testkontingent) gewährt, gelten die Regelungen dieser AGB über Nutzungsrechte, Vertraulichkeit, RDG-/StBerG-Abgrenzung, Datenschutz und Haftung entsprechend. Der Kunde verpflichtet sich, in Demo-Zugängen keine hochsensiblen Geheimnisse oder ungeschwärzten Daten Dritter ohne Rechtsgrundlage einzustellen. Ein Anspruch auf dauerhafte Speicherung von Demo-Daten besteht nicht.',
        ],
      },
      {
        heading: '§ 3 Leistungsgegenstand, Funktionsumfang und strikte Abgrenzung zu Rechts-, Steuer- und BAFA-Beratung',
        paragraphs: [
          '(1) Der Anbieter stellt dem Kunden die vertraglich vereinbarten Module der SONAR-Plattform in der jeweils aktuellen Version über das Internet zur zeitlich begrenzten Nutzung (Software-as-a-Service) am Übergabepunkt (Router-Ausgang des eingesetzten Rechenzentrums) zur Verfügung. Die Anbindung des Kunden an das Internet sowie die Bereitstellung der beim Kunden erforderlichen Endgeräte, Browser und Büroscanner obliegen allein dem Kunden.',
          '(2) Einrichtungsleistungen (Setup): Soweit vereinbart, erbringt der Anbieter die einmalige technische Ersteinrichtung des gebuchten Moduls (Mandanten-Anlage, Einrichtung der ersten Gesellschaft inklusive Briefkopf-, Signatur- und Postfach-Konfiguration, Anbindung der Scanner- und Versand-Schnittstellen sowie betriebliche Einweisung) sowie ggf. die Einrichtung weiterer Module oder weiterer Gesellschaften im selben System.',
          '(3) Keine Rechts- oder Steuerberatung (RDG / StBerG) und EU-KI-VO (Art. 50): Die SONAR-Plattform ist ein rein technisches Arbeits-, Dokumenten-, Fristen- und KI-Assistenzwerkzeug. Sämtliche KI-gestützten Analysen, Strategievorschläge, Text- und Schriftsatzentwürfe sowie Berichtsentwürfe (insbesondere im War-Room des SONAR COCKPIT und im Berichtsgenerator des SONAR FÖRDERCOCKPIT) erfolgen automatisiert mithilfe künstlicher Intelligenz (Transparenzhinweis gemäß Art. 50 Verordnung (EU) 2024/1689 – EU-KI-VO) und stellen ausdrücklich keine Rechtsdienstleistung im Sinne des Rechtsdienstleistungsgesetzes (RDG), keine geschäftsmäßige Hilfeleistung in Steuersachen im Sinne des Steuerberatungsgesetzes (StBerG) und keine verbindliche Rechts- oder Steuerberatung dar.',
          '(4) Zwingende menschliche Endprüfung (Human-in-the-Loop) und Fristenkontrolle: Der Kunde ist verpflichtet, sämtliche durch die Software erzeugten Inhalte, Datenextraktionen, Berechnungen, Fristenhinweise und Entwürfe vor einer Verwendung, Einreichung oder Versendung eigenverantwortlich auf sachliche, rechnerische und rechtliche Richtigkeit zu prüfen und freizugeben. Die eigenständige Überwachung gesetzlicher, gerichtlicher und behördlicher Notfristen sowie die Beauftragung zugelassener Rechtsanwälte oder Steuerberater (insbesondere bei gesetzlichem Anwaltszwang, z. B. § 78 ZPO, § 62 Abs. 4 FGO) verbleiben allein im Verantwortungsbereich des Kunden.',
          '(5) Strikte Trennung von Software-Nutzung und eigenständiger Unternehmens- bzw. BAFA-Beratung: Verträge über die Einrichtung und Nutzung der SONAR-Plattform sind rechtlich, wirtschaftlich und abrechnungstechnisch vollständig von etwaigen eigenständigen Unternehmens- oder Fördermittelberatungsverträgen (z. B. BAFA-Förderung unternehmerischen Know-hows) getrennt. Eine Software-Einrichtung oder Lizenzgebühr ist weder Bestandteil einer geförderten Beratungsleistung noch begründet dieser Vertrag eine Zusicherung oder Garantie für die Bewilligung öffentlicher Fördermittel.',
        ],
      },
      {
        heading: '§ 4 Nutzungsrechte, Zugänge (Seats) und Schutz geistigen Eigentums',
        paragraphs: [
          '(1) Der Anbieter räumt dem Kunden für die Dauer des Vertrages das nicht ausschließliche, nicht übertragbare, nicht unterlizenzierbare und auf die vereinbarte Anzahl an Nutzer-Zugängen (Seats) und Gesellschaften beschränkte Recht ein, die gebuchten Module der SONAR-Plattform bestimmungsgemäß für eigene geschäftliche Zwecke (bzw. beim SONAR FÖRDERCOCKPIT im Rahmen der eigenen zugelassenen Beratertätigkeit) über einen Browser zu nutzen.',
          '(2) Zugänge sind personenbezogen. Eine Weitergabe von Zugangsdaten an unberechtigte Dritte oder eine gemeinschaftliche Mehrfachnutzung eines Einzelzugangs (Account-Sharing) ist unzulässig. Der Kunde ist verpflichtet, Zugangsdaten und Zwei-Faktor-Authentifizierungsmittel (2FA) streng vertraulich zu verwahren.',
          '(3) Sämtliche Urheber-, Datenbank-, Marken-, Quellcode- und sonstigen gewerblichen Schutzrechte an der SONAR-Plattform, den zugrunde liegenden Algorithmen, Prompts und Dokumentationen verbleiben ausschließlich beim Anbieter bzw. den jeweiligen Rechteinhabern (§§ 69a ff. UrhG, GeschGehG). Reverse Engineering, Dekompilierung, automatisiertes Auslesen (Scraping) sowie die Nutzung der Plattform zum Training fremder KI-Modelle sind untersagt, soweit nicht zwingend gesetzlich (§ 69e UrhG) gestattet.',
        ],
      },
      {
        heading: '§ 5 Verfügbarkeit, Vorleister-Abgrenzung, Wartung und Sicherheits-Lockdown',
        paragraphs: [
          '(1) Der Anbieter betreibt die SONAR-Plattform nach dem Stand der Technik mit georedundanter Datensicherung (Hetzner EU) und KI-Failover-Architektur und strebt eine hohe Verfügbarkeit im Jahresmittel an. Eine ununterbrochene, 100-prozentige Verfügbarkeit ist technisch nicht möglich und wird nicht geschuldet.',
          '(2) Ausgenommen von einer etwaigen Verfügbarkeitsbewertung sind angekündigte Wartungsfenster, notwendige Sicherheitsupdates, Störungen im Verantwortungsbereich des Kunden sowie Ausfälle, Verzögerungen oder Leistungsbeschränkungen externer Tier-1-Cloud-, Infrastruktur-, Telekommunikations-, Versand- und KI-Vorleister (insbesondere Supabase, Vercel, Cloudflare, Hetzner, Anthropic, Google, Resend und Simple-Fax) sowie Ereignisse höherer Gewalt.',
          '(3) Sicherheits-Lockdown und Anomalie-Schutz: Der Anbieter ist berechtigt, bei konkreten Anhaltspunkten für eine Kompromittierung von Zugangsdaten, unbefugte Massenexporte, Brute-Force-Angriffe oder schwerwiegende Sicherheitsvorfälle einzelne Konten in Quarantäne zu setzen oder einen temporären System-Lockdown zum Schutz sämtlicher Mandantendaten auszulösen. Der Anbieter informiert den Kunden hierüber unverzüglich.',
        ],
      },
      {
        heading: '§ 6 Vergütung, Preismodell, Kontingente und Zusatzpakete',
        paragraphs: [
          '(1) Alle vereinbarten Preise verstehen sich als B2B-Nettopreise in Euro zuzüglich der jeweils geltenden gesetzlichen Umsatzsteuer. Maßgeblich ist die im Einzelangebot vereinbarte Preisstaffel auf Grundlage des einheitlichen SONAR-Preismodells:',
        ],
        bullets: [
          'Einmalige Einrichtungspauschale (Setup): 3.500,00 EUR für das erste SONAR-Modul (inkl. Einrichtung der ersten Gesellschaft); 1.500,00 EUR für jedes weitere gebuchte SONAR-Modul (Kombi-Erweiterung); 500,00 EUR für die Einrichtung jeder weiteren Gesellschaft innerhalb desselben Moduls. Individuelle Enterprise- und Eigenbetrieb-Lösungen richten sich nach gesonderter Kalkulation (ab 24.000,00 EUR).',
          'Laufende Monatslizenz (je Modul, nach Nutzer-Zugängen): Bronze (1 Zugang) 250,00 EUR/Monat; Silber (bis 3 Zugänge) 450,00 EUR/Monat; Gold (bis 10 Zugänge) 750,00 EUR/Monat; jeder weitere Einzel-Zugang (Extra-Seat) 50,00 EUR/Monat.',
          '(2) Verbrauchs-Kontingente, Kulanzampel und Zusatzpakete: Die Monatslizenzen enthalten faire monatliche Basis-Kontingente (je nach Modul für KI-Tiefenläufe wie War-Room-Fälle oder BAFA-Berichte, KI-Scans und Cloud-Fax-Seiten). Bei Erreichen von 80 % erfolgt eine Frühwarnung; bei 100 % kann der Kunde bei einmaligen Spitzen einen kostenfreien Fair-Use-Kulanzpuffer von bis zu +50 % aktivieren (nicht in zwei aufeinanderfolgenden Monaten). Darüber hinaus kann der Kunde per 1-Klick unverfallbare Zusatzpakete nachbuchen: +10 KI-Tiefenläufe zu 40,00 EUR, +100 Cloud-Fax-Seiten zu 20,00 EUR, +100 KI-Scans/Beleg-Scans zu 15,00 EUR. Künftige eigenständige Premium-Zusatzmodule (z. B. KI-Sekretärin) sind nur nach gesonderter Buchung kostenpflichtig.',
          '(3) Preisanpassung: Der Anbieter ist berechtigt, laufende Lizenz- und Zusatzpaketpreise mit einer Ankündigungsfrist von mindestens sechs Wochen in Textform zum Beginn eines Kalendermonats anzupassen, soweit sich die zugrunde liegenden Infrastruktur-, KI-API- oder Betriebskosten nachweislich verändern. Erhöht sich die laufende Vergütung um mehr als 5 %, steht dem Kunden ein Sonderkündigungsrecht in Textform zum Zeitpunkt des Wirksamwerdens der Preisanpassung zu.',
        ],
      },
      {
        heading: '§ 7 Zahlungsbedingungen, Verzug und Sperrrecht',
        paragraphs: [
          '(1) Einrichtungspauschale (100 % Vorkasse): Sämtliche einmaligen Einrichtungs- und Zusatzfirmen-Pauschalen sind zu 100 % als Vorkasse mit einem Zahlungsziel von zehn (10) Kalendertagen ab Rechnungsdatum fällig. Die Verpflichtung des Anbieters zum Beginn der technischen Einrichtung und zur Produktiv-Freischaltung steht unter der aufschiebenden Bedingung des vollständigen Zahlungseingangs.',
          '(2) Laufende Vergütung und Zusatzpakete (nachträgliche Abrechnung nach dem Hetzner-Prinzip): Laufende Monatslizenzen sowie die im jeweiligen Kalendermonat vom Kunden gebuchten 1-Klick-Zusatzpakete werden gebündelt und nachträglich zum 1. Kalendertag des Folgemonats für den abgelaufenen Abrechnungsmonat in Rechnung gestellt (Zahlungsziel: zehn (10) Kalendertage ab Rechnungsdatum). Bei untermonatigem Beginn erfolgt die Abrechnung des ersten Monats zeitanteilig (pro rata temporis).',
          '(3) Elektronische Rechnungsstellung (ZUGFeRD EN16931): Der Anbieter stellt sämtliche Rechnungen elektronisch als strukturierte E-Rechnung im Format ZUGFeRD EN16931 inklusive EPC-GiroCode per E-Mail an die vom Kunden hinterlegte Rechnungsadresse zu. Die Zahlung erfolgt per Banküberweisung oder Dauerauftrag; Zahlungsdaten oder Lastschriftmandate über Dritt-Payment-Provider (z. B. Stripe) werden nicht erhoben.',
          '(4) Verzug und Sperrrecht: Gerät der Kunde mit der Zahlung fälliger Entgelte in Verzug, gelten die gesetzlichen Verzugszinsen (§ 288 Abs. 2 BGB) sowie die Verzugspauschale (§ 288 Abs. 5 BGB). Bleibt eine fällige Forderung trotz Mahnung in Textform und Setzung einer Nachfrist von sieben (7) Kalendertagen unbeglichen, ist der Anbieter berechtigt, den laufenden Produktivzugang des Kunden vorübergehend zu sperren. Die Verpflichtung zur Zahlung der vereinbarten Vergütung bleibt hiervon unberührt. Das gesetzliche Recht des Kunden auf Datenexport gemäß § 10 (EU Data Act) bleibt auch im Falle einer Sperrung jederzeit gewährleistet.',
          '(5) Aufrechnung und Zurückbehaltungsrecht: Der Kunde kann nur mit unbestrittenen, entscheidungsreifen oder rechtskräftig festgestellten Forderungen aufrechnen.',
        ],
      },
      {
        heading: '§ 8 Vertragslaufzeit, Kündigung und Sonderbedingungen für Aktions- und Beta-Rabatte',
        paragraphs: [
          '(1) Reguläre Verträge ohne Aktionsnachlass: Verträge zu Standardkonditionen ohne Inanspruchnahme von Aktions- oder Einrichtungsrabatten werden auf unbestimmte Zeit geschlossen und können von beiden Parteien jederzeit ordentlich mit einer Frist von einem (1) Monat zum Ende eines Kalendermonats in Textform (§ 126b BGB) gekündigt werden.',
          '(2) Verträge mit Aktions- oder Rabattkonditionen (12 Monate Mindestlaufzeit): Nimmt der Kunde eine rabattierte Aktionskondition in Anspruch – insbesondere Beta-Tester-Kondition (erste 10 Kunden im SONAR COCKPIT: 0,00 EUR Setup zuzüglich 50 % Nachlass auf die Monatslizenz in den Monaten 1 bis 6), Frühbucher-Kondition bis 15.01.2027 (50 % Nachlass in den Monaten 1 bis 6 bei regulärem Setup) oder Kombi-Zubuchung SONAR MANAGERCOCKPIT (50 % Nachlass auf die MC-Monatslizenz in den Monaten 1 bis 12 bei regulärem Setup) –, beträgt die verbindliche Mindestvertragslaufzeit zwölf (12) Monate ab Produktiv-Freischaltung. Eine ordentliche Kündigung ist erstmals zum Ablauf der Mindestvertragslaufzeit mit einer Frist von einem (1) Monat zum Monatsende zulässig.',
          '(3) Flexible Fortführung ab Monat 13: Wird ein Vertrag mit Mindestlaufzeit gemäß Abs. 2 nicht zum Ablauf des 12. Monats gekündigt, läuft er ab dem 13. Monat automatisch auf unbestimmte Zeit weiter und ist von beiden Parteien jederzeit mit einer Frist von einem (1) Monat zum Ende eines Kalendermonats in Textform kündbar. Eine automatische Verlängerung um ein weiteres festes Vertragsjahr findet nicht statt.',
          '(4) Auflösend bedingter Setup-Erlass für Beta-Tester: Der vollständige Erlass der Einrichtungspauschale (3.500,00 EUR netto) für die ersten zehn (10) Beta-Tester steht unter der auflösenden Bedingung der ordnungsgemäßen Erfüllung der zwölfmonatigen Mindestlaufzeit. Endet der Vertrag vor Ablauf der zwölf (12) Monate aufgrund einer vom Kunden zu vertretenden außerordentlichen Kündigung des Anbieters (insbesondere wegen nachhaltigen Zahlungsverzugs oder schwerwiegender Vertragsverletzung) oder einer unberechtigten vorzeitigen Vertragsauflösung durch den Kunden, wird die erlassene Einrichtungspauschale zeitanteilig für die noch nicht abgelaufenen vollen Restmonate der Mindestlaufzeit (Restmonate geteilt durch 12 multipliziert mit 3.500,00 EUR netto) zur sofortigen Zahlung fällig. Dem Kunden bleibt der Nachweis vorbehalten, dass dem Anbieter ein geringerer oder kein Schaden entstanden ist.',
          '(5) Außerordentliche Kündigung: Das Recht beider Parteien zur außerordentlichen Kündigung aus wichtigem Grund (§ 314 BGB) bleibt unberührt.',
        ],
      },
      {
        heading: '§ 9 Mitwirkungspflichten des Kunden, lokale Vorab-Schwärzung und Backup-Obliegenheit',
        paragraphs: [
          '(1) Der Kunde stellt sicher, dass alle von ihm hochgeladenen oder weitergeleiteten Inhalte, Dokumente und E-Mails frei von Schadsoftware sind und keine Rechte Dritter oder gesetzlichen Vorschriften verletzen.',
          '(2) Datenschutz und Privacy-Shield: Der Kunde trägt als Verantwortlicher im Sinne der DSGVO die Verantwortung für die Rechtmäßigkeit der Verarbeitung der von ihm eingestellten personenbezogenen Daten. Im SONAR COCKPIT nutzt der Kunde die bereitgestellte lokale Vorab-Schwärzung (Privacy-Shield) und pflegt seine Firmen- und Stammdaten vollständig, damit sensible Identifikatoren vor KI-Aufrufen clientseitig pseudonymisiert werden können.',
          '(3) Eigene Datensicherungsobliegenheit: Unbeschadet der georedundanten Backups des Anbieters ist der Kunde im Rahmen seiner kaufmännischen Sorgfalts- und steuerlichen Aufbewahrungspflichten (§§ 147 AO, 257 HGB) gehalten, in angemessenen, regelmäßigen Abständen eigene lokale Sicherungskopien seiner Bestandsakten und Dokumente über die bereitgestellte 1-Klick-Datenexport-Funktion (ZIP-Export) anzulegen.',
        ],
      },
      {
        heading: '§ 10 Cloud-Switching und Datenportabilität gemäß EU Data Act (VO (EU) 2023/2854)',
        paragraphs: [
          '(1) Der Kunde bleibt zu jeder Zeit alleiniger Inhaber sämtlicher von ihm in die SONAR-Plattform eingebrachten und dort erzeugten Daten, Dokumente und Akten (Kundendaten).',
          '(2) Kostenfreier Selbstbedienungs-Export: Der Anbieter stellt dem Kunden im laufenden Betrieb sowie im Falle der Vertragsbeendigung eine technische 1-Klick-Selbstbedienungs-Exportfunktion (strukturiertes ZIP-Archiv inklusive PDF-Originalen, Markdown-Textzwillingen, Fallakten-Dossiers und JSON-Manifest) zur Verfügung, über die der Kunde seine Daten jederzeit vollständig, in gängigen maschinenlesbaren Formaten und ohne Wechselentgelte (Art. 23 bis 29 Verordnung (EU) 2023/2854 – EU Data Act) herunterladen kann.',
          '(3) Übergangszeitraum und Löschung: Nach Wirksamwerden einer Kündigung räumt der Anbieter dem Kunden auf Anforderung einen Übergangszeitraum von dreißig (30) Kalendertagen zur abschließenden Datenabholung ein (Art. 25 Abs. 2 lit. a und g EU Data Act). Nach Ablauf dieser Frist werden sämtliche Produktivdaten des Kunden unwiderruflich gelöscht, sofern keine zwingenden gesetzlichen Aufbewahrungspflichten entgegenstehen.',
        ],
      },
      {
        heading: '§ 11 Haftung, Ausschluss der Garantiehaftung und EU-Data-Act-Konformität (Art. 13 VO (EU) 2023/2854)',
        paragraphs: [
          '(1) Unbeschränkte Haftung: Der Anbieter haftet unbeschränkt für Schäden aus der Verletzung des Lebens, des Körpers oder der Gesundheit, bei Vorsatz und grober Fahrlässigkeit, nach den Vorschriften des Produkthaftungsgesetzes (ProdHaftG) sowie im Umfang einer ausdrücklich in Textform übernommenen Garantie.',
          '(2) Ausschluss der verschuldensunabhängigen Haftung: Die verschuldensunabhängige Schadensersatzhaftung des Anbieters für bereits bei Vertragsschluss vorhandene Mängel gemäß § 536a Abs. 1 Alt. 1 BGB wird ausdrücklich ausgeschlossen.',
          '(3) Beschränkte Haftung bei leichter Fahrlässigkeit: Bei leicht fahrlässiger Verletzung einer wesentlichen Vertragspflicht, deren Erfüllung die ordnungsgemäße Durchführung des Vertrages überhaupt erst ermöglicht und auf deren Einhaltung der Kunde regelmäßig vertrauen darf (Kardinalpflicht), haftet der Anbieter der Höhe nach begrenzt auf den bei Vertragsschluss typischerweise vorhersehbaren Schaden. Im Übrigen ist eine Haftung für leichte Fahrlässigkeit ausgeschlossen.',
          '(4) Differenzierte Begrenzung (nicht-datenbezogene vs. datenbezogene Pflichtverletzungen): Für leicht fahrlässig verursachte, nicht-datenbezogene Vermögensschäden ist die Haftung je Schadensfall auf die Höhe der vom Kunden in den letzten zwölf (12) Monaten vor dem schädigenden Ereignis gezahlten Netto-Vergütung (maximal jedoch 50.000,00 EUR) begrenzt. Für datenbezogene Pflichtverletzungen im Sinne des Art. 13 Verordnung (EU) 2023/2854 (insbesondere Verlust oder Beschädigung von Kundendaten oder Störungen des Datenexports) gilt die starre Betragsgrenze nicht; insoweit haftet der Anbieter bei leichter Fahrlässigkeit im Rahmen von Abs. 3 nur für den typischen Wiederherstellungsaufwand, der auch bei ordnungsgemäßer und regelmäßiger eigener Datensicherung durch den Kunden gemäß § 9 Abs. 3 entstanden wäre.',
          '(5) Haftungsausschluss für Eigenverantwortung und Vorleister: Eine Haftung des Anbieters ist ausgeschlossen für Schäden, die aus einer unterlassenen menschlichen Endprüfung von KI-Entwürfen (§ 3 Abs. 4), aus der Versäumung gesetzlicher oder behördlicher Fristen, aus unvollständigen oder unrichtigen Eingaben des Kunden oder aus Störungen externer Tier-1-Vorleister (§ 5 Abs. 2) resultieren, soweit dem Anbieter kein eigenes Verschulden zur Last fällt.',
          '(6) Soweit die Haftung des Anbieters ausgeschlossen oder beschränkt ist, gilt dies auch für die persönliche Haftung seiner Mitarbeiter, Vertreter und Erfüllungsgehilfen.',
        ],
      },
      {
        heading: '§ 12 Datenschutz, Zero-Standing-Access und Vertraulichkeit',
        paragraphs: [
          '(1) Soweit der Anbieter im Rahmen der Bereitstellung der SONAR-Plattform personenbezogene Daten im Auftrag des Kunden verarbeitet, schließen die Parteien einen gesonderten Auftragsverarbeitungsvertrag (AVV) gemäß Art. 28 DSGVO (elektronisch im Click-Wrap-Verfahren nach Art. 28 Abs. 9 DSGVO), der wesentlicher Vertragsbestandteil wird.',
          '(2) Der Anbieter betreibt die SONAR-Plattform nach dem Prinzip des Zero-Standing-Access: Administratoren besitzen im Regelbetrieb keinen dauerhaften Zugriff auf Mandantenakten. Ein temporärer Support-Einblick erfolgt ausschließlich nach aktiver, kryptografisch auf 60 Minuten begrenzter Freigabe durch den Kunden (Break-Glass) mit lückenloser Protokollierung.',
          '(3) Beide Parteien verpflichten sich, sämtliche im Rahmen der Vertragsanbahnung und -durchführung erlangten Geschäfts- und Betriebsgeheimnisse der jeweils anderen Partei zeitlich unbegrenzt streng vertraulich zu behandeln.',
        ],
      },
      {
        heading: '§ 13 Änderungen dieser AGB',
        paragraphs: [
          '(1) Der Anbieter ist berechtigt, diese AGB anzupassen, soweit dies aufgrund gesetzlicher oder regulatorischer Änderungen (z. B. EU Data Act, EU-KI-VO, DSGVO), höchstrichterlicher Rechtsprechung oder technischer Weiterentwicklungen erforderlich ist und das vertragliche Äquivalenzverhältnis hierdurch nicht zulasten des Kunden verschoben wird.',
          '(2) Der Anbieter teilt dem Kunden beabsichtigte Änderungen mindestens sechs (6) Wochen vor dem geplanten Inkrafttreten in Textform (per E-Mail sowie über die Plattform) mit. Widerspricht der Kunde den Änderungen nicht innerhalb von sechs (6) Wochen nach Zugang der Mitteilung in Textform, gelten die Änderungen als genehmigt. Der Anbieter wird den Kunden in der Änderungsmitteilung auf das Widerspruchsrecht und die Bedeutung des Schweigens gesondert hinweisen. Widerspricht der Kunde fristgerecht, steht beiden Parteien das Recht zur ordentlichen Kündigung zu.',
        ],
      },
      {
        heading: '§ 14 Schlussbestimmungen, Rechtswahl und Gerichtsstand',
        paragraphs: [
          '(1) Es gilt ausschließlich das Recht der Bundesrepublik Deutschland unter Ausschluss des UN-Kaufrechts (CISG) sowie der Verweisungsnormen des Internationalen Privatrechts.',
          `(2) Ausschließlicher – auch internationaler – Gerichtsstand für alle Streitigkeiten aus oder im Zusammenhang mit diesem Vertrag ist, sofern der Kunde Kaufmann, juristische Person des öffentlichen Rechts oder öffentlich-rechtliches Sondervermögen ist, der Geschäftssitz des Anbieters (${LEGAL_OPERATOR.jurisdictionCity}). Der Anbieter ist daneben berechtigt, Klage am allgemeinen Gerichtsstand des Kunden zu erheben.`,
          '(3) Änderungen und Ergänzungen dieses Vertrages bedürfen mindestens der Textform (§ 126b BGB), soweit nicht gesetzlich eine strengere Form vorgeschrieben ist. Dies gilt auch für die Aufhebung dieses Formerfordernisses.',
          '(4) Sollten einzelne Bestimmungen dieser AGB ganz oder teilweise unwirksam oder undurchführbar sein oder werden, bleibt die Wirksamkeit der übrigen Bestimmungen hiervon unberührt. Anstelle der unwirksamen oder undurchführbaren Bestimmung gilt diejenige wirksame und durchführbare Regelung als vereinbart, die dem wirtschaftlichen Zweck der Parteien am nächsten kommt.',
        ],
      },
    ],
  },

  barrierefreiheit: {
    badge: 'Erklärung zur Barrierefreiheit gemäß BFSG / EN 301 549 / WCAG 2.1 AA',
    title: 'Erklärung zur Barrierefreiheit',
    subtitle:
      'Einheitliche Erklärung für sonar-hub.de sowie die Web-Anwendungen SONAR COCKPIT, SONAR MANAGERCOCKPIT und SONAR FÖRDERCOCKPIT',
    versionMeta: 'Stand: 14.12.2026 · Version 1.0',
    blocks: [
      {
        heading: '1. Geltungsbereich und rechtliche Einordnung (§ 1 Abs. 2 BFSG)',
        highlight: true,
        paragraphs: [
          'Diese Erklärung zur Barrierefreiheit gilt für die öffentlichen Webseiten unter https://sonar-hub.de (inklusive aller Unterseiten) sowie für die Web-Anwendungen unter cockpit.sonar-hub.de, management.sonar-hub.de und foerder.sonar-hub.de.',
          'Rechtliche Einordnung: Das Barrierefreiheitsstärkungsgesetz (BFSG) findet gemäß § 1 Abs. 2 BFSG grundsätzlich Anwendung auf Produkte und Dienstleistungen für Verbraucher. Da sich die SONAR-Plattform ausschließlich an gewerbliche Kunden und Unternehmen im Sinne des § 14 BGB (B2B) richtet, besteht für das Angebot keine gesetzliche Verbraucherschutz-Pflicht nach dem BFSG. Unabhängig hiervon gestalten wir sämtliche Webseiten und Anwendungen freiwillig und durchgängig nach den Anforderungen der europäischen Norm EN 301 549, der BITV 2.0 sowie den Web Content Accessibility Guidelines (WCAG) 2.1 auf Konformitätsstufe AA.',
        ],
      },
      {
        heading: '2. Stand der Vereinbarkeit und umgesetzte Maßnahmen',
        paragraphs: [
          'Die Webseiten und Kern-Oberflächen sind weitgehend barrierefrei gestaltet. Insbesondere wurden folgende technische und ergonomische Maßnahmen umgesetzt:',
        ],
        bullets: [
          'Interaktive Barrierefreiheits-Bedienleiste: Direkt im Header aller öffentlichen Webseiten und Anwendungen verfügbar (Schriftgrößen-Skalierung 100 %, 112 %, 125 %, Hochkontrast-Modus „Kontrast+“, dauerhafte Link-Unterstreichung, Ruhemodus zur Abschaltung von Animationen – rein lokal im Browser ohne Tracking-Cookies gespeichert).',
          'Tastaturbedienbarkeit und Struktur: Durchgängige Bedienbarkeit per Tastatur (Tab, Enter, Leertaste, ESC für Dialoge), sichtbare Fokusringe, Tastatur-Sprunglinks (Skip-Links direkt zum Hauptinhalt), eindeutige Sprachauszeichnung (lang="de") sowie semantische HTML-Landmarks (header, nav, main, footer) und ARIA-Attribute für Screenreader.',
          'Ruhiges 3-Farben-Design: Einheitliches, augenschonendes Papier-Weiß-Design (Light Mode) sowie ruhiger Schiefer-Dark-Mode mit geprüften Kontrastverhältnissen und Verzicht auf unruhige Emojis oder rein farbcodierte Statusmeldungen.',
          'Barrierefreie Dokumenten-Aufbereitung (OCR-Zwillinge): Zu hochgeladenen oder gescannten PDF-Dokumenten erzeugt das SONAR COCKPIT automatisch einen strukturierten, maschinen- und screenreaderlesbaren Markdown-Textzwilling (.md).',
        ],
      },
      {
        heading: '3. Bekannte Einschränkungen',
        paragraphs: [
          'Von Nutzern oder externen Behörden/Dritten bereitgestellte Fremd-PDF-Dokumente (insbesondere eingescannte Papierbescheide oder amtliche Formulare) liegen teilweise nicht als barrierefreie PDF/UA-Dateien vor. Durch die automatische Text- und OCR-Extraktion im SONAR COCKPIT wird deren Inhalt jedoch barrierearm als strukturierter Volltext bereitgestellt.',
        ],
      },
      {
        heading: '4. Feedback-Mechanismus und Kontaktstelle',
        paragraphs: [
          'Sollten Ihnen Barrieren auf unseren Webseiten oder innerhalb der SONAR-Anwendungen auffallen oder benötigen Sie Informationen in einer barrierefreien Form, teilen Sie uns dies bitte jederzeit mit:',
          `${LEGAL_OPERATOR.company}, ${LEGAL_OPERATOR.street}, ${LEGAL_OPERATOR.zipCity}`,
          `E-Mail: ${LEGAL_OPERATOR.email} | Telefon: ${LEGAL_OPERATOR.phone}`,
        ],
      },
      {
        heading: '5. Zuständige Marktüberwachungsstelle (BFSG)',
        paragraphs: [
          'Soweit das Barrierefreiheitsstärkungsgesetz einschlägig ist, lautet die Anschrift der zuständigen Marktüberwachungsstelle:',
          'Marktüberwachungsstelle der Länder für die Barrierefreiheit von Produkten und Dienstleistungen (MLBF), c/o Ministerium für Arbeit, Soziales, Gesundheit und Gleichstellung Sachsen-Anhalt, Postfach 39 11 55, 39135 Magdeburg, Telefon: 0391 567-6970, E-Mail: mlbf@ms.sachsen-anhalt.de.',
          'Stand dieser Erklärung: 14.12.2026 (regelmäßige Selbstprüfung bei jedem Release).',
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
          maxWidth: '920px',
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
                ['rechtliches', 'AGB & Rechtliches'],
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
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '12px' }}>
              <span className="sh-badge-sky">{current.badge}</span>
              <span className="sh-badge-ochre">{current.versionMeta}</span>
            </div>
            <h1
              id="sonar-legal-page-heading"
              style={{ fontSize: '30px', fontWeight: 800, marginBottom: '8px' }}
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

                  {block.paragraphs &&
                    block.paragraphs.map((p) => (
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

                  {block.bullets && block.bullets.length > 0 && (
                    <ul
                      style={{
                        margin: '4px 0 0 0',
                        paddingLeft: '20px',
                        display: 'grid',
                        gap: '7px',
                        fontSize: '14.5px',
                        fontWeight: 600,
                        lineHeight: 1.6,
                        color: SONAR_PALETTE.navyMid,
                      }}
                    >
                      {block.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </article>
      </div>
    </PublicLayout>
  );
}
