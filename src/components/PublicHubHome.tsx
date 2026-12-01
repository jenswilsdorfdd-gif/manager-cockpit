import React, { useState } from 'react';
import { supabase } from '../supabase';
import type { RouteMode } from '../App';
import {
  buildCockpitAppUrl,
  getActiveAffiliateRef,
  LEGAL_OPERATOR
} from '../utils/affiliate';

interface PublicHubHomeProps {
  onNavigate: (target: RouteMode, anchorId?: string) => void;
}

type LegalTab = 'impressum' | 'datenschutz' | null;

export default function PublicHubHome({ onNavigate }: PublicHubHomeProps) {
  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [legalModal, setLegalModal] = useState<LegalTab>(null);

  const activeRef = getActiveAffiliateRef();
  const cockpitLoginUrl = buildCockpitAppUrl('login');

  const handleDemoRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmittedMessage(null);

    const cleanCompany = company.trim();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanWebsite = website.trim();

    if (!cleanCompany || !cleanName || !cleanEmail || !cleanPhone) {
      setErrorMessage('Bitte füllen Sie alle Pflichtfelder (Firma, Name, geschäftliche E-Mail und Telefonnummer) aus.');
      return;
    }

    if (!acceptedPrivacy) {
      setErrorMessage('Bitte bestätigen Sie kurz die Verarbeitung Ihrer Anfrage zur Kontaktaufnahme und Demo-Bereitstellung.');
      return;
    }

    setSubmitting(true);
    try {
      const refSuffix = activeRef ? ` | Ref: ${activeRef}` : '';
      const siteSuffix = cleanWebsite ? ` | Web: ${cleanWebsite}` : '';
      const composedName = `${cleanName}${siteSuffix}${refSuffix}`;

      const { error } = await supabase.rpc('check_or_request_demo_access', {
        p_email: cleanEmail,
        p_name: composedName,
        p_firma: cleanCompany,
        p_telefon: cleanPhone
      });

      if (error) {
        throw new Error(error.message);
      }

      setSubmittedMessage(
        `Vielen Dank, ${cleanName}! Ihre Demo-Anfrage für „${cleanCompany}“ wurde erfasst. Wir melden uns zeitnah mit Ihren Zugangsdaten.`
      );
      setCompany('');
      setName('');
      setEmail('');
      setPhone('');
      setWebsite('');
      setAcceptedPrivacy(false);
    } catch (err: any) {
      setErrorMessage(
        `Anfrage konnte nicht direkt gespeichert werden (${err?.message || 'Verbindung prüfen'}). Schreiben Sie uns alternativ direkt an ${LEGAL_OPERATOR.email}.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100 font-sans antialiased selection:bg-cyan-500 selection:text-slate-950">
      {/* NAVIGATION */}
      <nav className="border-b border-slate-800/80 bg-[#020617]/85 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          {/* Logo: Sonar-Kreis mit Wellen */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3.5 text-left bg-transparent border-0 p-0 cursor-pointer"
          >
            <div className="w-11 h-11 rounded-xl bg-slate-900 border border-cyan-500/30 flex items-center justify-center p-2 shadow-lg shadow-cyan-950/40 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full text-cyan-400" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
                <circle cx="50" cy="50" r="14" fill="currentColor" className="text-cyan-400" />
                <path d="M 32 32 A 25 25 0 0 0 32 68" />
                <path d="M 68 32 A 25 25 0 0 1 68 68" />
                <path d="M 18 18 A 45 45 0 0 0 18 82" />
                <path d="M 82 18 A 45 45 0 0 1 82 82" />
              </svg>
            </div>
            <div>
              <span className="text-2xl font-extrabold tracking-tight text-white">
                SONAR <span className="text-cyan-400">Hub</span>
              </span>
              <span className="block text-[10px] tracking-wider uppercase text-slate-500 font-mono -mt-1">
                sonar-hub.de • Mittelstand Cockpit
              </span>
            </div>
          </button>

          {/* Nav Items */}
          <div className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-400">
            <a href="#vorteile" className="hover:text-cyan-400 transition-colors">Warum SONAR</a>
            <a href="#module" className="hover:text-cyan-400 transition-colors">Cockpit &amp; Module</a>
            <button
              type="button"
              onClick={() => onNavigate('cockpit')}
              className="hover:text-cyan-400 transition-colors bg-transparent border-0 p-0 font-medium text-slate-400 cursor-pointer"
            >
              Technik-Details
            </button>
            <a href="#mentor" className="hover:text-cyan-400 transition-colors">Über Jens Wilsdorf</a>
            <a href="#schritte" className="hover:text-cyan-400 transition-colors">In 3 Schritten</a>
          </div>

          {/* Header Actions: Login + Demo CTA */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <a
              href={cockpitLoginUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 sm:px-4 py-2.5 rounded-lg border border-slate-700 hover:border-cyan-400/60 bg-slate-900/80 text-slate-200 hover:text-cyan-300 font-semibold text-xs sm:text-sm transition-all whitespace-nowrap"
            >
              Cockpit-Login
            </a>
            <a
              href="#anfrage"
              className="px-4 sm:px-5 py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-cyan-950/50 transition-all flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Testzugang</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </a>
          </div>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="relative pt-16 pb-20 md:pt-24 md:pb-28 overflow-hidden grid-bg">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-950/40 text-cyan-400 text-xs font-semibold mb-7">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            Vom Unternehmer für Unternehmer gebaut • 100 % Praxiserprobt
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.1] mb-7 text-white">
            Postfach leer. Fristen im Griff.
            <br />
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-500 bg-clip-text text-transparent">
              Wochenende gesichert.
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto mb-10 leading-relaxed font-normal">
            Schluss mit Aktenchaos, Vollstreckungsdruck und Behörden-Drangsalierung. Das{' '}
            <strong className="text-white font-semibold">SONAR Cockpit</strong> als Herzstück von{' '}
            <strong className="text-cyan-300 font-semibold">sonar-hub.de</strong> digitalisiert Ihre Posteingänge,
            erkennt Fristen automatisch, prüft Compliance-Pflichten und liefert versandfertige Schreiben per E-Mail
            oder E-Fax.
          </p>

          {/* B2B Demo-Anfrage-Box */}
          <div id="anfrage" className="max-w-2xl mx-auto p-5 sm:p-6 rounded-2xl bg-slate-900/95 border border-slate-800 shadow-2xl glow-cyan text-left">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-white">
                  B2B-Testzugang &amp; Live-Demo anfordern
                </h2>
                <p className="text-xs text-slate-400">
                  Direkt im SONAR Cockpit testen – inkl. Zugang zu <span className="text-cyan-400 font-mono">cockpit.sonar-hub.de</span>.
                </p>
              </div>
              {activeRef && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-cyan-950 border border-cyan-700/50 text-cyan-300 text-[11px] font-mono self-start sm:self-auto">
                  Partner-Code: {activeRef}
                </span>
              )}
            </div>

            <form onSubmit={handleDemoRequestSubmit} className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Firma / Unternehmen*"
                className="px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ihr Name (Vor- &amp; Nachname)*"
                className="px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Geschäftliche E-Mail*"
                className="px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Telefonnummer*"
                className="px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="Webseite (optional, z.B. https://...)"
                className="sm:col-span-2 px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />

              <label className="sm:col-span-2 flex items-start gap-2.5 text-xs text-slate-400 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={acceptedPrivacy}
                  onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-cyan-400 shrink-0"
                />
                <span>
                  Ich bin einverstanden, dass meine Angaben zur Bearbeitung meiner B2B-Testzugangs- &amp; Demo-Anfrage
                  verarbeitet werden (siehe{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModal('datenschutz')}
                    className="text-cyan-400 underline bg-transparent border-0 p-0 cursor-pointer text-xs"
                  >
                    Datenschutz
                  </button>
                  ).
                </span>
              </label>

              {errorMessage && (
                <div className="sm:col-span-2 p-3 rounded-xl bg-rose-950/60 border border-rose-700/60 text-rose-200 text-xs">
                  {errorMessage}
                </div>
              )}

              {submittedMessage && (
                <div className="sm:col-span-2 p-3 rounded-xl bg-emerald-950/60 border border-emerald-700/60 text-emerald-200 text-xs font-medium">
                  {submittedMessage}
                </div>
              )}

              <div className="sm:col-span-2 flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 disabled:opacity-60 text-slate-950 font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? 'Sende Anfrage...' : 'Kostenfreien B2B-Testzugang anfordern'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('cockpit')}
                  className="px-5 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold text-sm transition-all whitespace-nowrap cursor-pointer"
                >
                  Technik ansehen →
                </button>
              </div>
            </form>
          </div>

          {/* Trust Badges */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-slate-400">
            <span className="flex items-center gap-1.5 text-slate-300">
              <svg className="w-4 h-4 text-cyan-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              In über 100 Verfahren erprobt
            </span>
            <span className="flex items-center gap-1.5 text-slate-300">
              <svg className="w-4 h-4 text-cyan-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              100 % DSGVO-konform (EU-/Cloud-Struktur)
            </span>
            <span className="flex items-center gap-1.5 text-slate-300">
              <svg className="w-4 h-4 text-cyan-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              Förderfähig über Beratungs- &amp; Digitalprogramme
            </span>
          </div>
        </div>
      </section>

      {/* DAS PROBLEM: DER BÜROKRATIE-DRACHE */}
      <section id="vorteile" className="py-20 bg-slate-900/40 border-y border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <h2 className="text-xs font-mono tracking-widest text-rose-500 uppercase font-bold mb-3">
              Der reale Feind im Mittelstand
            </h2>
            <p className="text-3xl sm:text-4xl font-extrabold text-white">
              Sie sind Unternehmer – nicht der unbezahlte Sachbearbeiter Ihrer Behörden.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="p-7 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all">
              <div className="w-12 h-12 rounded-xl bg-rose-950/60 border border-rose-800/40 text-rose-400 flex items-center justify-center font-bold text-xl mb-6">
                !
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Gelbe Briefe &amp; Fristendruck</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Finanzamt, Stadtkasse und Gerichte setzen unbarmherzige Fristen. Ein einziger übersehener Bescheid führt
                schnell zu Mahngebühren, Vollstreckungsdruck oder unnötigen Zuschlägen.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all">
              <div className="w-12 h-12 rounded-xl bg-amber-950/60 border border-amber-800/40 text-amber-400 flex items-center justify-center font-bold text-xl mb-6">
                €
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Teure Berater ohne Entlastung</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Viele Beratungen kosten viel Geld, liefern lange Konzepte, nehmen Ihnen aber nicht die tägliche
                Akten-, Fristen- und Korrespondenzlast vom Schreibtisch.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all">
              <div className="w-12 h-12 rounded-xl bg-cyan-950/60 border border-cyan-800/40 text-cyan-400 flex items-center justify-center font-bold text-xl mb-6">
                ⏱
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Keine Zeit für monatelange IT-Projekte</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Sie brauchen kein aufgeblähtes Konzern-ERP, sondern ein System, das klar strukturiert ist, sofort
                greift und Ihren Alltag spürbar beruhigt.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SYSTEM-MODULE: HAUPTPRODUKT COCKPIT + FÖRDERCOCKPIT */}
      <section id="module" className="py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-cyan-400 font-mono text-xs tracking-widest uppercase font-semibold">
            Das Ökosystem unter sonar-hub.de
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white mt-2 mb-4">
            SONAR Cockpit &amp; Bausteine
          </h2>
          <p className="text-slate-400 text-base">
            Im Zentrum steht aktuell das <strong className="text-white">SONAR Cockpit</strong> – ergänzt durch unser
            bereits aufgebautes <strong className="text-white">Fördercockpit</strong> für die Zuschuss-Perspektive.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="p-8 rounded-2xl bg-gradient-to-b from-slate-900 to-[#0b1329] border border-cyan-500/30 hover:border-cyan-400/60 transition-all">
            <div className="flex items-center justify-between mb-6">
              <span className="px-3 py-1 rounded-md bg-cyan-950 text-cyan-400 border border-cyan-800/40 text-xs font-mono font-medium">
                Hauptprodukt • Akten &amp; Triage
              </span>
              <span className="text-xs text-slate-500 font-mono">OCR + Fristenradar</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-3">Automatisierter Posteingang &amp; Akten</h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Schreiben erfassen, Aktenzeichen &amp; Fristen erkennen, Vorgänge chronologisch ordnen und mit
              Wiedervorlagen sowie E-Mail- und E-Fax-Versand direkt aus der Akte beantworten.
            </p>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 font-mono text-xs text-slate-400">
              <span className="text-emerald-400">✓</span> Strukturierte Akten- &amp; Verlaufs-Historie
              <br />
              <span className="text-emerald-400">✓</span> Direkter E-Mail- &amp; E-Fax-Ausgang inkl. PDF-Beleg
            </div>
          </div>

          <div className="p-8 rounded-2xl bg-gradient-to-b from-slate-900 to-[#0b1329] border border-slate-800 hover:border-cyan-500/40 transition-all">
            <div className="flex items-center justify-between mb-6">
              <span className="px-3 py-1 rounded-md bg-blue-950 text-blue-400 border border-blue-800/40 text-xs font-mono font-medium">
                Gegner-CRM &amp; Tresor
              </span>
              <span className="text-xs text-slate-500 font-mono">Stammdaten-Zentrale</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-3">Volle Transparenz pro Mandant &amp; Stelle</h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Behalten Sie Mandanten, Ansprechpartner, Behörden, Gerichte, Kassenzeichen, Bankdaten und
              Steuerberater-Angaben sauber gebündelt an einem Ort.
            </p>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 font-mono text-xs text-slate-400">
              <span className="text-emerald-400">✓</span> Saubere Trennung von Mandanten &amp; Gegnern
              <br />
              <span className="text-emerald-400">✓</span> Schneller Zugriff auf Kontakte &amp; Vorgänge
            </div>
          </div>

          <div className="p-8 rounded-2xl bg-gradient-to-b from-slate-900 to-[#0b1329] border border-slate-800 hover:border-cyan-500/40 transition-all">
            <div className="flex items-center justify-between mb-6">
              <span className="px-3 py-1 rounded-md bg-amber-950 text-amber-400 border border-amber-800/40 text-xs font-mono font-medium">
                Compliance-Radar &amp; Wissensspeicher
              </span>
              <span className="text-xs text-slate-500 font-mono">Pflichten &amp; Wissen</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-3">Fristen, Pflichten &amp; durchsuchbares Wissen</h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Unternehmens- &amp; Compliance-Pflichten im Blick behalten, Beschlüsse vorbereiten und Dokumente samt
              Text-Auswertung zentral durchsuchbar im Wissensspeicher ablegen.
            </p>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 font-mono text-xs text-slate-400">
              <span className="text-emerald-400">✓</span> Wiedervorlage-Übernahme mit einem Klick
              <br />
              <span className="text-emerald-400">✓</span> Zentrale Dokumenten- &amp; Textablage
            </div>
          </div>

          <div className="p-8 rounded-2xl bg-gradient-to-b from-slate-900 to-[#0b1329] border border-slate-800 hover:border-cyan-500/40 transition-all">
            <div className="flex items-center justify-between mb-6">
              <span className="px-3 py-1 rounded-md bg-emerald-950 text-emerald-400 border border-emerald-800/40 text-xs font-mono font-medium">
                Fördercockpit
              </span>
              <span className="text-xs text-slate-500 font-mono">Beratung &amp; Zuschüsse</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-3">Fördermittel-Perspektive für den Mittelstand</h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Neben dem SONAR Cockpit bauen wir das Fördercockpit für strukturierte Förder- und Beratungsprozesse –
              damit Digitalisierung und Unternehmensentwicklung strategisch begleitet werden können.
            </p>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 font-mono text-xs text-slate-400">
              <span className="text-emerald-400">✓</span> Strukturierte Vorgangs- &amp; Meilensteinlogik
              <br />
              <span className="text-emerald-400">✓</span> Nahtlos im SONAR-Ökosystem verankert
            </div>
          </div>
        </div>

        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={() => onNavigate('cockpit')}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-cyan-500/40 bg-cyan-950/30 hover:bg-cyan-950/60 text-cyan-300 font-bold text-sm transition-all cursor-pointer"
          >
            <span>Zur Technik- &amp; Funktions-Unterseite (/cockpit)</span>
            <span>→</span>
          </button>
        </div>
      </section>

      {/* DER MENTOR: JENS WILSDORF */}
      <section id="mentor" className="py-20 bg-slate-900/30 border-t border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-8 sm:p-12 rounded-3xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row gap-10 items-center">
            <div className="w-32 h-32 sm:w-44 sm:h-44 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-600 flex-shrink-0 flex items-center justify-center p-1 shadow-2xl">
              <div className="w-full h-full bg-slate-950 rounded-xl flex items-center justify-center font-extrabold text-4xl text-cyan-400">
                JW
              </div>
            </div>

            <div className="flex-1 text-left">
              <span className="text-cyan-400 text-xs font-mono uppercase tracking-widest font-semibold">
                Praxis statt Theorie
              </span>
              <h3 className="text-2xl sm:text-3xl font-bold text-white mt-1 mb-4">Jens Wilsdorf</h3>
              <p className="text-slate-300 text-sm leading-relaxed mb-4">
                „Ich bin seit über 30 Jahren am Markt, habe 29 Mal gegründet und keinen einzigen unternehmerischen
                Fehler ausgelassen. Alles, was ich weiß, habe ich teuer bezahlt. SmartSonar entstand nicht im
                Elfenbeinturm, sondern weil ich selbst den Schreibtisch voll hatte und mir ein System gebaut habe, das
                Ordnung und Tempo in die Akten bringt.“
              </p>
              <p className="text-slate-400 text-sm leading-relaxed mb-6">
                Wenn Vorgänge, Fristen, Belege und Schreiben sauber strukturiert sind, gewinnt man als Unternehmer
                wieder Klarheit, Handlungsfähigkeit und freie Zeit.
              </p>
              <div className="flex flex-wrap gap-3 text-xs font-mono text-slate-400">
                <span className="px-3 py-1 rounded bg-slate-950 border border-slate-800">30+ Jahre Praxis</span>
                <span className="px-3 py-1 rounded bg-slate-950 border border-slate-800">29 Gründungen</span>
                <span className="px-3 py-1 rounded bg-slate-950 border border-slate-800">100+ Verfahren</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DER 3-SCHRITTE PLAN */}
      <section id="schritte" className="py-24 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <span className="text-cyan-400 font-mono text-xs tracking-widest uppercase font-semibold">
          Einfacher Einstieg
        </span>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2 mb-16">
          In 3 Schritten zum klaren Alltag
        </h2>

        <div className="grid md:grid-cols-3 gap-8 text-left">
          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="text-5xl font-black text-cyan-500/20 font-mono mb-4">01</div>
            <h3 className="text-lg font-bold text-white mb-2">Testzugang anfordern</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Kurz Ihre Unternehmensdaten eintragen und den Zugang zum SONAR Cockpit anfragen – ohne komplizierte
              Vorlaufzeit.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="text-5xl font-black text-cyan-500/20 font-mono mb-4">02</div>
            <h3 className="text-lg font-bold text-white mb-2">Cockpit direkt erleben</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Akten, Historie, Fristen, Compliance, Wissensspeicher und Versand-Workflow in Ruhe prüfen und für Ihre
              Abläufe testen.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="text-5xl font-black text-cyan-500/20 font-mono mb-4">03</div>
            <h3 className="text-lg font-bold text-white mb-2">Gemeinsamer Start</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Bei passendem Setup stimmen wir den Rollout und die technische Einrichtung direkt auf Ihr Unternehmen ab.
            </p>
          </div>
        </div>

        {/* Final Call to Action */}
        <div className="mt-16 p-10 rounded-3xl bg-gradient-to-r from-cyan-950/60 to-blue-950/60 border border-cyan-500/30 text-center">
          <h3 className="text-2xl sm:text-3xl font-extrabold text-white mb-4">
            Bereit für mehr Ruhe &amp; Struktur bei Akten und Fristen?
          </h3>
          <p className="text-slate-300 text-sm max-w-xl mx-auto mb-8">
            Fordern Sie jetzt Ihren Testzugang an oder wechseln Sie direkt auf die Technik-Unterseite für alle Details.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a
              href="#anfrage"
              className="inline-flex items-center gap-2 px-7 py-4 rounded-xl bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-slate-950 font-bold text-sm sm:text-base shadow-xl shadow-cyan-950/50 transition-all"
            >
              <span>Testzugang anfordern</span>
              <span>↑</span>
            </a>
            <button
              type="button"
              onClick={() => onNavigate('cockpit')}
              className="inline-flex items-center gap-2 px-7 py-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-bold text-sm sm:text-base transition-all cursor-pointer"
            >
              <span>Cockpit-Technik im Detail</span>
              <span>→</span>
            </button>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-900 bg-[#01040f] py-12 text-slate-500 text-xs font-mono">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-slate-900 border border-cyan-500/30 flex items-center justify-center p-1">
              <svg viewBox="0 0 100 100" className="w-full h-full text-cyan-400" fill="none" stroke="currentColor" strokeWidth="6">
                <circle cx="50" cy="50" r="14" fill="currentColor" />
                <path d="M 32 32 A 25 25 0 0 0 32 68" />
                <path d="M 68 32 A 25 25 0 0 1 68 68" />
              </svg>
            </div>
            <span className="text-slate-300 font-bold tracking-tight">{LEGAL_OPERATOR.brandName}</span>
            <span>• {LEGAL_OPERATOR.company}</span>
          </div>

          <div>© 2026 {LEGAL_OPERATOR.brandName} • sonar-hub.de</div>

          <div className="flex items-center gap-6 text-slate-400">
            <button
              type="button"
              onClick={() => setLegalModal('impressum')}
              className="hover:text-cyan-400 transition-colors bg-transparent border-0 p-0 text-slate-400 text-xs font-mono cursor-pointer"
            >
              Impressum
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('datenschutz')}
              className="hover:text-cyan-400 transition-colors bg-transparent border-0 p-0 text-slate-400 text-xs font-mono cursor-pointer"
            >
              Datenschutz
            </button>
            <a href="#anfrage" className="hover:text-cyan-400 transition-colors">
              Kontakt
            </a>
          </div>
        </div>
      </footer>

      {/* RECHTS-MODAL (IMPRESSUM / DATENSCHUTZ) */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="max-w-xl w-full rounded-2xl bg-slate-900 border border-slate-700 p-6 sm:p-8 text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
              <h3 className="text-lg font-extrabold text-white">
                {legalModal === 'impressum' ? 'Impressum' : 'Datenschutzhinweise'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer border-0"
              >
                Schließen ✕
              </button>
            </div>

            {legalModal === 'impressum' ? (
              <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
                <p>
                  <strong className="text-white">{LEGAL_OPERATOR.company}</strong>
                  <br />
                  Inhaber: {LEGAL_OPERATOR.owner}
                  <br />
                  {LEGAL_OPERATOR.street}
                  <br />
                  {LEGAL_OPERATOR.zipCity}, {LEGAL_OPERATOR.country}
                </p>
                <p>
                  E-Mail:{' '}
                  <a href={`mailto:${LEGAL_OPERATOR.email}`} className="text-cyan-400 underline">
                    {LEGAL_OPERATOR.email}
                  </a>
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
                <p>
                  Verantwortlich für die Datenverarbeitung im Rahmen dieser Webseiten- und Demo-Anfrage ist die{' '}
                  <strong className="text-white">{LEGAL_OPERATOR.company}</strong>, {LEGAL_OPERATOR.street},{' '}
                  {LEGAL_OPERATOR.zipCity} ({LEGAL_OPERATOR.email}).
                </p>
                <p>
                  Die im Anfrageformular eingegebenen Unternehmens-, Kontakt- und Demo-Daten werden ausschließlich zur
                  Bearbeitung Ihrer Anfrage, zur Bereitstellung eines Testzugangs und zur Kommunikation mit Ihnen
                  verarbeitet.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
