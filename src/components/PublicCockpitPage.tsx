import React, { useState } from 'react';
import { supabase } from '../supabase';
import type { RouteMode } from '../App';
import {
  buildCockpitAppUrl,
  getActiveAffiliateRef,
  LEGAL_OPERATOR
} from '../utils/affiliate';

interface PublicCockpitPageProps {
  onNavigate: (target: RouteMode, anchorId?: string) => void;
}

type LegalTab = 'impressum' | 'datenschutz' | null;

export default function PublicCockpitPage({ onNavigate }: PublicCockpitPageProps) {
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

  const handleDemoSubmit = async (e: React.FormEvent) => {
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
      setErrorMessage('Bitte bestätigen Sie kurz die Verarbeitung Ihrer Daten zur Testzugangs-Anfrage.');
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
        `Anfrage für „${cleanCompany}“ gespeichert. Wir melden uns zeitnah mit Ihren Zugangsdaten für das SONAR Cockpit.`
      );
      setCompany('');
      setName('');
      setEmail('');
      setPhone('');
      setWebsite('');
      setAcceptedPrivacy(false);
    } catch (err: any) {
      setErrorMessage(
        `Speichern fehlgeschlagen (${err?.message || 'Verbindung prüfen'}). Schreiben Sie alternativ an ${LEGAL_OPERATOR.email}.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100 font-sans antialiased selection:bg-cyan-500 selection:text-slate-950">
      <nav className="border-b border-slate-800/80 bg-[#020617]/85 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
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
                SONAR <span className="text-cyan-400">Cockpit</span>
              </span>
              <span className="block text-[10px] tracking-wider uppercase text-slate-500 font-mono -mt-1">
                sonar-hub.de/cockpit • Architektur &amp; Zugang
              </span>
            </div>
          </button>

          <div className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-cyan-400 transition-colors bg-transparent border-0 p-0 font-medium text-slate-400 cursor-pointer"
            >
              ← Startseite
            </button>
            <a href="#architektur" className="hover:text-cyan-400 transition-colors">
              Funktionsweise
            </a>
            <a href="#betriebsmodelle" className="hover:text-cyan-400 transition-colors">
              SaaS &amp; Eigen-Setup
            </a>
            <a href="#testzugang" className="hover:text-cyan-400 transition-colors">
              Testzugang
            </a>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <a
              href={cockpitLoginUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-bold text-xs sm:text-sm transition-all whitespace-nowrap"
            >
              Zum Cockpit-Login →
            </a>
          </div>
        </div>
      </nav>

      <section className="relative pt-14 pb-16 md:pt-20 md:pb-24 overflow-hidden grid-bg border-b border-slate-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-950/40 text-cyan-400 text-xs font-mono mb-6">
            <span>PRODUKT- &amp; TECHNIK-ÜBERSICHT</span>
            <span>•</span>
            <span>cockpit.sonar-hub.de</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.12] text-white mb-6">
            Wie das <span className="text-cyan-400">SONAR Cockpit</span> Akten, Fristen und Versand zusammenführt
          </h1>

          <p className="text-base sm:text-lg text-slate-300 max-w-3xl leading-relaxed mb-8">
            Während die Startseite den Gesamtnutzen von <strong className="text-white">sonar-hub.de</strong> zeigt,
            erklärt diese Seite, wie das SONAR Cockpit im Alltag aufgebaut ist – und bietet Ihnen direkt den
            Zugang zur Testanfrage sowie zum bestehenden Login unter{' '}
            <span className="font-mono text-cyan-300">cockpit.sonar-hub.de</span>.
          </p>

          <div className="flex flex-wrap gap-3.5">
            <a
              href="#testzugang"
              className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-slate-950 font-bold text-sm transition-all"
            >
              Testzugang beantragen
            </a>
            <a
              href={cockpitLoginUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-bold text-sm transition-all"
            >
              Direkt zum Login (cockpit.sonar-hub.de)
            </a>
          </div>
        </div>
      </section>

      <section id="architektur" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-14">
          <span className="text-cyan-400 font-mono text-xs uppercase tracking-widest font-semibold">
            Grundidee &amp; Aufbau
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white mt-2 mb-3">
            Von der Erfassung bis zum dokumentierten Ausgang
          </h2>
          <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
            Jeder Vorgang bleibt in einer klaren Aktenstruktur nachvollziehbar – vom ersten Eingang über Fristen und
            Wiedervorlagen bis zum Versand per E-Mail oder E-Fax.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-7">
          <div className="p-7 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div className="text-xs font-mono text-cyan-400 uppercase mb-2">01 • Akten &amp; Historie</div>
            <h3 className="text-lg font-bold text-white mb-2.5">Saubere Akten- &amp; Verlaufslogik</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Eingänge, Ausgänge und interne Vermerke werden chronologisch einer Akte zugeordnet, mit Bezügen
              verknüpft und bei Bedarf in einer Fallakte gebündelt.
            </p>
          </div>

          <div className="p-7 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div className="text-xs font-mono text-amber-400 uppercase mb-2">02 • Fristen &amp; Compliance</div>
            <h3 className="text-lg font-bold text-white mb-2.5">Fristenradar &amp; Pflichtenblick</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Behördenfristen, interne Wiedervorlagen und wiederkehrende Unternehmenspflichten (inkl.
              steuerberaterabhängiger Fristen) bleiben übersichtlich im Blick.
            </p>
          </div>

          <div className="p-7 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div className="text-xs font-mono text-emerald-400 uppercase mb-2">03 • Versand &amp; Speicher</div>
            <h3 className="text-lg font-bold text-white mb-2.5">E-Mail, E-Fax &amp; Wissensspeicher</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Schreiben lassen sich direkt per E-Mail oder E-Fax (auch an mehrere Empfänger) versenden, als PDF/MD
              sichern und über den Wissensspeicher wiederfinden.
            </p>
          </div>
        </div>
      </section>

      <section id="betriebsmodelle" className="py-16 bg-slate-900/40 border-y border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-12">
            <span className="text-cyan-400 font-mono text-xs uppercase tracking-widest font-semibold">
              Bereitstellung
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white mt-2 mb-3">
              Flexibel für Test, Einstieg und eigene Umgebung
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="p-8 rounded-2xl bg-slate-900 border border-cyan-500/30">
              <div className="text-xs font-mono text-cyan-400 uppercase mb-2">Test &amp; Cockpit-Zugang</div>
              <h3 className="text-xl font-bold text-white mb-3">Zugang über cockpit.sonar-hub.de</h3>
              <p className="text-slate-400 text-sm leading-relaxed mb-4">
                Für den schnellen Einstieg und die Testphase steht das SONAR Cockpit zentral bereit: Testzugang
                anfragen, einloggen, Funktionen prüfen und den Ablauf im eigenen Alltag erleben.
              </p>
              <a
                href={cockpitLoginUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-cyan-400 hover:text-cyan-300"
              >
                <span>Direkt zum Login unter cockpit.sonar-hub.de</span>
                <span>→</span>
              </a>
            </div>

            <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-xs font-mono text-blue-400 uppercase mb-2">Individuelles Setup</div>
              <h3 className="text-xl font-bold text-white mb-3">Mandanten- &amp; Token-Setup nach Bedarf</h3>
              <p className="text-slate-400 text-sm leading-relaxed mb-4">
                Je nach Anforderung kann das Setup mit eigenen Zugängen, Mandantenprofilen und Kommunikationskanälen
                abgestimmt und gemeinsam eingerichtet werden.
              </p>
              <a
                href="#testzugang"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 hover:text-cyan-300"
              >
                <span>Unverbindlich anfragen</span>
                <span>↓</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="testzugang" className="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-6 sm:p-10 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl glow-cyan">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
            <div>
              <span className="text-xs font-mono text-cyan-400 uppercase tracking-widest">Testzugang</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Zugang zum SONAR Cockpit anfordern
              </h2>
            </div>
            {activeRef && (
              <span className="inline-flex items-center px-3 py-1 rounded-md bg-cyan-950 border border-cyan-700/50 text-cyan-300 text-xs font-mono self-start sm:self-auto">
                Ref: {activeRef}
              </span>
            )}
          </div>

          <form onSubmit={handleDemoSubmit} className="grid sm:grid-cols-2 gap-4">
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
              placeholder="Webseite (optional)"
              className="sm:col-span-2 px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />

            <label className="sm:col-span-2 flex items-start gap-2.5 text-xs text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedPrivacy}
                onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded accent-cyan-400 shrink-0"
              />
              <span>
                Ich stimme der Verarbeitung meiner Angaben zur Bearbeitung der Testzugangs-Anfrage zu (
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

            <div className="sm:col-span-2 flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 disabled:opacity-60 text-slate-950 font-bold text-sm transition-all cursor-pointer"
              >
                {submitting ? 'Sende Anfrage...' : 'Testzugang anfordern'}
              </button>
              <a
                href={cockpitLoginUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm text-center transition-all"
              >
                Schon Zugang? Zum Login →
              </a>
            </div>
          </form>
        </div>
      </section>

      <footer className="border-t border-slate-900 bg-[#01040f] py-12 text-slate-500 text-xs font-mono">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="text-slate-300 font-bold">
            {LEGAL_OPERATOR.brandName} • {LEGAL_OPERATOR.company}
          </div>
          <div>© 2026 {LEGAL_OPERATOR.brandName} • sonar-hub.de/cockpit</div>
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
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-cyan-400 transition-colors bg-transparent border-0 p-0 text-slate-400 text-xs font-mono cursor-pointer"
            >
              Startseite
            </button>
          </div>
        </div>
      </footer>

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
                  Die eingegebenen Angaben werden ausschließlich zur Bearbeitung Ihrer Testzugangs-Anfrage und zur
                  Kommunikation mit Ihnen verwendet.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
