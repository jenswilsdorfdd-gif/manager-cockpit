// src/App.tsx
// Haupt-Router für sonar-hub.de (Startseite, 3 Produkt-Unterseiten, 4 Rechts- & Barrierefreiheits-Unterseiten) & das geschützte interne Manager-Cockpit

import { useState, useEffect, type KeyboardEvent } from 'react';
import { supabase } from './supabase';
import type { Session } from '@supabase/supabase-js';
import InternalChat from './components/InternalChat';
import Login from './components/Login';
import PublicHubHome from './components/PublicHubHome';
import PublicCockpitPage from './components/PublicCockpitPage';
import PublicFoerderPage from './components/PublicFoerderPage';
import PublicManagerPage from './components/PublicManagerPage';
import PublicLegalPage from './components/PublicLegalPage';
import type { PublicRoute } from './components/PublicLayout';
import { captureAffiliateRefFromUrl } from './utils/affiliate';

export type RouteMode = PublicRoute | 'barrierefreiheit';

const ROUTE_PATHS: Record<RouteMode, string> = {
  home: '/',
  cockpit: '/cockpit',
  foerdercockpit: '/foerdercockpit',
  managercockpit: '/managercockpit',
  impressum: '/impressum',
  datenschutz: '/datenschutz',
  rechtliches: '/rechtliches',
  barrierefreiheit: '/barrierefreiheit',
  management: '/management',
};

const ROUTE_TITLES: Record<RouteMode, string> = {
  home: 'SONAR Hub – Praxis-Werkzeuge für Unternehmer & Betriebe',
  cockpit: 'SONAR Cockpit – Akten, Fristen & Versand ab 250 € / Monat',
  foerdercockpit: 'SONAR Fördercockpit – Zuschüsse & Nachweise ohne Papierkrieg',
  managercockpit: 'SONAR Managercockpit – Aufgaben, Zahlen & Team im Überblick',
  impressum: 'Impressum – SONAR Hub',
  datenschutz: 'Datenschutzhinweise – SONAR Hub',
  rechtliches: 'Rechtliche Hinweise & RDG/StBerG – SONAR Hub',
  barrierefreiheit: 'Erklärung zur Barrierefreiheit (BFSG / WCAG 2.1 AA) – SONAR Hub',
  management: 'SONAR Manager Cockpit – Internes HQ',
};

function detectCurrentRoute(): RouteMode {
  if (typeof window === 'undefined') return 'home';
  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';

  // Nur Subdomain management.sonar-hub.de oder expliziter Pfad /management öffnet den internen Login
  if (host.startsWith('management.') || path === '/management' || path.startsWith('/management/')) {
    return 'management';
  }

  // Produkt-Unterseiten (Erklär- & Angebotsseiten)
  if (path === '/cockpit' || path === '/cockpit.html' || path === '/sonar-cockpit') {
    return 'cockpit';
  }

  if (path === '/foerdercockpit' || path === '/foerder-cockpit' || path === '/foerder') {
    return 'foerdercockpit';
  }

  if (path === '/managercockpit' || path === '/manager-cockpit') {
    return 'managercockpit';
  }

  // Eigenständige Rechts- & Barrierefreiheits-Unterseiten
  if (path === '/impressum') return 'impressum';
  if (path === '/datenschutz') return 'datenschutz';
  if (path === '/rechtliches' || path === '/agb' || path === '/haftung') return 'rechtliches';
  if (
    path === '/barrierefreiheit' ||
    path === '/barrierefreiheitserklaerung' ||
    path === '/accessibility'
  ) {
    return 'barrierefreiheit';
  }

  return 'home';
}

function shouldReduceMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem('sonar_a11y_reduce_motion') === '1') return true;
  } catch (_e) {
    // Ignorieren im Privatmodus
  }
  return Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

// --- ANIMATIONEN & STYLES (INTERNES MANAGER COCKPIT + WCAG FOKUS-RINGE) ---
const styleSheet = `
  .fade-in {
    animation: fadeIn 0.3s ease-out forwards;
  }
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(15px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .hover-scale {
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }
  .hover-scale:hover {
    transform: translateY(-3px);
    box-shadow: 0 15px 20px -5px rgba(0, 0, 0, 0.4) !important;
  }
  .hover-scale:focus-visible,
  .back-btn:focus-visible,
  .logout-btn:focus-visible {
    outline: 3px solid #00E5FF !important;
    outline-offset: 3px !important;
  }
  .back-btn, .logout-btn {
    transition: all 0.2s ease;
  }
  .back-btn:hover {
    background-color: #374151 !important;
    transform: scale(1.03);
  }
  .logout-btn:hover {
    background-color: rgba(244, 63, 94, 0.1) !important;
    color: #f43f5e !important;
  }
  @media (prefers-reduced-motion: reduce) {
    .fade-in { animation: none !important; }
    .hover-scale, .back-btn, .logout-btn { transition: none !important; }
    .hover-scale:hover, .back-btn:hover { transform: none !important; }
  }
`;

// --- UNTERSEITEN (MANAGER COCKPIT - UNVERÄNDERT ERHALTEN) ---
const TaskManager = () => (
  <div className="fade-in" style={{ padding: '2.5rem', backgroundColor: '#111827', borderRadius: '16px', minHeight: '70vh', color: '#f9fafb', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)', borderTop: '4px solid #f43f5e' }}>
    <h2 style={{ marginTop: 0, color: '#f43f5e', fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>📋 Aufgaben</h2>
    <p style={{ color: '#9ca3af', fontSize: '1.1rem' }}>Hier entsteht das detaillierte Wiedervorlage-Modul (Tasks)...</p>
  </div>
);

const FinanceLedger = () => (
  <div className="fade-in" style={{ padding: '2.5rem', backgroundColor: '#111827', borderRadius: '16px', minHeight: '70vh', color: '#f9fafb', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)', borderTop: '4px solid #4f46e5' }}>
    <h2 style={{ marginTop: 0, color: '#4f46e5', fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>💰 Finanzen</h2>
    <p style={{ color: '#9ca3af', fontSize: '1.1rem' }}>Hier entsteht der detaillierte Cashflow-Tracker...</p>
  </div>
);

export default function App() {
  const [route, setRoute] = useState<RouteMode>(() => detectCurrentRoute());
  const [session, setSession] = useState<Session | null>(null);
  const [activeView, setActiveView] = useState<'dashboard' | 'tasks' | 'finance' | 'chat'>('dashboard');

  useEffect(() => {
    captureAffiliateRefFromUrl();
    if (typeof document !== 'undefined') {
      document.documentElement.lang = 'de';
    }

    const handlePopState = () => {
      setRoute(detectCurrentRoute());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = ROUTE_TITLES[route] || ROUTE_TITLES.home;
    }
  }, [route]);

  const navigateTo = (target: RouteMode, anchorId?: string) => {
    if (typeof window !== 'undefined') {
      const currentSearch = window.location.search || '';
      const nextPath = ROUTE_PATHS[target] ?? '/';
      const nextUrl = `${nextPath}${currentSearch}${anchorId ? `#${anchorId}` : ''}`;
      window.history.pushState({}, '', nextUrl);
      setRoute(target);

      const scrollBehavior: ScrollBehavior = shouldReduceMotion() ? 'auto' : 'smooth';

      if (anchorId) {
        setTimeout(() => {
          const el = document.getElementById(anchorId);
          if (el) {
            el.scrollIntoView({ behavior: scrollBehavior });
            if (!el.hasAttribute('tabindex')) {
              el.setAttribute('tabindex', '-1');
            }
            el.focus({ preventScroll: true });
          } else {
            window.scrollTo({ top: 0, behavior: scrollBehavior });
          }
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: scrollBehavior });
      }
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handleCardKeyDown = (
    e: KeyboardEvent<HTMLDivElement>,
    view: 'tasks' | 'finance' | 'chat'
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setActiveView(view);
    }
  };

  // --- ÖFFENTLICHE UNTERSEITEN UNTER SONAR-HUB.DE ---
  if (route === 'home') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return <PublicHubHome onNavigate={navigateTo as any} />;
  }

  if (route === 'cockpit') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return <PublicCockpitPage onNavigate={navigateTo as any} />;
  }

  if (route === 'foerdercockpit') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return <PublicFoerderPage onNavigate={navigateTo as any} />;
  }

  if (route === 'managercockpit') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return <PublicManagerPage onNavigate={navigateTo as any} />;
  }

  if (
    route === 'impressum' ||
    route === 'datenschutz' ||
    route === 'rechtliches' ||
    route === 'barrierefreiheit'
  ) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return <PublicLegalPage activePage={route as any} onNavigate={navigateTo as any} />;
  }

  // --- GESCHÜTZTE ROUTE: INTERNES SONAR MANAGER COCKPIT (/management & management.sonar-hub.de) ---
  if (!session) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#0b0f19', color: '#f9fafb', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <style>{styleSheet}</style>
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '1.25rem 1.5rem 0 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            className="back-btn"
            onClick={() => navigateTo('home')}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.15)',
              color: '#9ca3af',
              padding: '0.45rem 0.9rem',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '0.85rem',
              fontWeight: 600
            }}
          >
            ← Zurück zu sonar-hub.de
          </button>
          <span style={{ fontSize: '0.75rem', color: '#6b7280', fontFamily: 'monospace' }}>
            INTERNES HQ • MANAGEMENT-LOGIN
          </span>
        </div>
        <Login />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0b0f19', color: '#f9fafb', padding: '2rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <style>{styleSheet}</style>

      <header style={{ marginBottom: '3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: '800px', margin: '0 auto 3rem auto', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span aria-hidden="true" style={{ color: '#ec4899', fontSize: '2rem', fontWeight: '600', letterSpacing: '1px' }}>
            ((o))
          </span>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: '300', color: '#ffffff', letterSpacing: '0.05em' }}>
            SONAR <span style={{ fontWeight: '200' }}>MANAGER COCKPIT</span>
          </h1>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="back-btn"
            onClick={() => navigateTo('home')}
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: 'transparent',
              color: '#06b6d4',
              border: '1px solid rgba(6, 182, 212, 0.35)',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '0.85rem'
            }}
          >
            Öffentliche Seite
          </button>

          {activeView !== 'dashboard' && (
            <button
              type="button"
              className="fade-in back-btn"
              onClick={() => setActiveView('dashboard')}
              style={{
                padding: '0.75rem 1.5rem',
                backgroundColor: '#1f2937',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.2)'
              }}
            >
              ← Zurück zum Dashboard
            </button>
          )}

          <button
            type="button"
            className="logout-btn"
            onClick={handleLogout}
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: 'transparent',
              color: '#9ca3af',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600',
            }}
          >
            Logout
          </button>
        </div>
      </header>

      {activeView === 'dashboard' && (
        <main
          id="hauptinhalt"
          tabIndex={-1}
          className="fade-in"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '2rem',
            maxWidth: '800px',
            margin: '0 auto'
          }}
        >
          <div
            role="button"
            tabIndex={0}
            aria-label="Aufgaben öffnen – 25 gesamt, 10 verfristet"
            className="hover-scale"
            onClick={() => setActiveView('tasks')}
            onKeyDown={(e) => handleCardKeyDown(e, 'tasks')}
            style={{
              background: 'linear-gradient(135deg, #f43f5e 0%, #fb923c 100%)',
              borderRadius: '16px',
              padding: '2rem',
              cursor: 'pointer',
              border: 'none',
              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#ffffff' }}>📋 Aufgaben</h2>
            </div>
            <div style={{ fontSize: '0.95rem', backgroundColor: 'rgba(0,0,0,0.2)', padding: '1.25rem', borderRadius: '12px', color: '#ffffff' }}>
              <div style={{ marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>Gesamt:</span> <strong>25</strong>
              </div>
              <div style={{ color: '#fee2e2', display: 'flex', justifyContent: 'space-between' }}>
                <span>Verfristet:</span> <strong>10</strong>
              </div>
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label="Finanzen öffnen – Gesamtumsatz 125.000 Euro, Fördermittel 45.000 Euro"
            className="hover-scale"
            onClick={() => setActiveView('finance')}
            onKeyDown={(e) => handleCardKeyDown(e, 'finance')}
            style={{
              background: 'linear-gradient(135deg, #4f46e5 0%, #d946ef 100%)',
              borderRadius: '16px',
              padding: '2rem',
              cursor: 'pointer',
              border: 'none',
              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#ffffff' }}>💰 Finanzen</h2>
            </div>
            <div style={{ fontSize: '0.95rem', backgroundColor: 'rgba(0,0,0,0.2)', padding: '1.25rem', borderRadius: '12px', color: '#ffffff' }}>
              <div style={{ marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>Gesamtumsatz:</span> <strong>125.000 €</strong>
              </div>
              <div style={{ color: '#e0e7ff', display: 'flex', justifyContent: 'space-between' }}>
                <span>Fördermittel:</span> <strong>45.000 €</strong>
              </div>
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label="Interner Chat öffnen – 100 Nachrichten gesamt, 2 neu und ungelesen"
            className="hover-scale"
            onClick={() => setActiveView('chat')}
            onKeyDown={(e) => handleCardKeyDown(e, 'chat')}
            style={{
              background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
              borderRadius: '16px',
              padding: '2rem',
              cursor: 'pointer',
              border: 'none',
              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#ffffff' }}>💬 Interner Chat</h2>
            </div>
            <div style={{ fontSize: '0.95rem', backgroundColor: 'rgba(0,0,0,0.2)', padding: '1.25rem', borderRadius: '12px', color: '#ffffff' }}>
              <div style={{ marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>Nachrichten gesamt:</span> <strong>100</strong>
              </div>
              <div style={{ color: '#fce7f3', display: 'flex', justifyContent: 'space-between' }}>
                <span>Neu &amp; ungelesen:</span> <strong>2</strong>
              </div>
            </div>
          </div>
        </main>
      )}

      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        {activeView === 'tasks' && <TaskManager />}
        {activeView === 'finance' && <FinanceLedger />}
        {activeView === 'chat' && (
          <div className="fade-in">
            <InternalChat />
          </div>
        )}
      </div>
    </div>
  );
}
