// src/App.tsx
// Haupt-Router für sonar-hub.de (Startseite, Produkt-Landingpages, Rechts-Unterseiten) & das geschützte interne Manager-Cockpit

import { useState, useEffect } from 'react';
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

export type RouteMode = PublicRoute;

const ROUTE_PATHS: Record<RouteMode, string> = {
  home: '/',
  cockpit: '/cockpit',
  foerdercockpit: '/foerdercockpit',
  managercockpit: '/managercockpit',
  impressum: '/impressum',
  datenschutz: '/datenschutz',
  rechtliches: '/rechtliches',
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
  management: 'SONAR Manager Cockpit – Internes HQ',
};

function detectCurrentRoute(): RouteMode {
  if (typeof window === 'undefined') return 'home';
  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';

  // Subdomain management.sonar-hub.de oder Pfad /management öffnet das geschützte interne Manager-Cockpit
  if (host.startsWith('management.') || path === '/management' || path.startsWith('/management/')) {
    return 'management';
  }

  // Produkt-Landingpage: SONAR Cockpit
  if (path === '/cockpit' || path === '/cockpit.html' || path === '/sonar-cockpit') {
    return 'cockpit';
  }

  // Produkt-Landingpage: SONAR Fördercockpit
  if (path === '/foerdercockpit' || path === '/foerder-cockpit' || path === '/foerder') {
    return 'foerdercockpit';
  }

  // Produkt-Landingpage: SONAR Managercockpit
  if (path === '/managercockpit' || path === '/manager-cockpit') {
    return 'managercockpit';
  }

  // Eigenständige Rechts-Unterseiten
  if (path === '/impressum') return 'impressum';
  if (path === '/datenschutz') return 'datenschutz';
  if (path === '/rechtliches' || path === '/agb' || path === '/haftung') return 'rechtliches';

  // Standard: Öffentliche Dachmarken-Startseite (sonar-hub.de)
  return 'home';
}

// --- ANIMATIONEN & STYLES (INTERNES MANAGER COCKPIT) ---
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
`;

// --- UNTERSEITEN (MANAGER COCKPIT - UNVERÄNDERT ERHALTEN) ---
const TaskManager = () => (
  <div className="fade-in" style={{ padding: '2.5rem', backgroundColor: '#111827', borderRadius: '16px', minHeight: '70vh', color: '#f9fafb', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)', borderTop: '4px solid #f43f5e' }}>
    <h2 style={{ marginTop: 0, color: '#f43f5e', fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>📋 Aufgaben</h2>
    <p style={{ color: '#9ca3af', fontSize: '1.1rem' }}>Hier entsteht das detaillierte Wiedervorlage-Modul (Tasks)...</p>
  </div>
);

const FinanceLedger = () => (
  <div className="fade-in" style={{ padding: '2.5rem', backgroundColor: '#111827', borderRadius: '16px', minHeight: '70vh', color: '#f9fafb', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)', borderTop: '4px solid #4f46e5' }}>
    <h2 style={{ marginTop: 0, color: '#4f46e5', fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>💰 Finanzen</h2>
    <p style={{ color: '#9ca3af', fontSize: '1.1rem' }}>Hier entsteht der detaillierte Cashflow-Tracker...</p>
  </div>
);

export default function App() {
  const [route, setRoute] = useState<RouteMode>(() => detectCurrentRoute());
  const [session, setSession] = useState<Session | null>(null);
  const [activeView, setActiveView] = useState<'dashboard' | 'tasks' | 'finance' | 'chat'>('dashboard');

  // Partner-/Affiliate-Parameter (?ref=...) beim Einstieg sichern & Browser-Zurück/Vorwärts überwachen
  useEffect(() => {
    captureAffiliateRefFromUrl();

    const handlePopState = () => {
      setRoute(detectCurrentRoute());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Dynamischer Dokument-Titel passend zur aktiven Unterseite
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = ROUTE_TITLES[route] || ROUTE_TITLES.home;
    }
  }, [route]);

  // Sauberer SPA-Seitenwechsel ohne Neuladen unter Beibehaltung aktiver Query-Parameter
  const navigateTo = (target: RouteMode, anchorId?: string) => {
    if (typeof window !== 'undefined') {
      const currentSearch = window.location.search || '';
      const nextPath = ROUTE_PATHS[target] || '/';
      const nextUrl = `${nextPath}${currentSearch}${anchorId ? `#${anchorId}` : ''}`;
      window.history.pushState({}, '', nextUrl);
      setRoute(target);

      if (anchorId) {
        setTimeout(() => {
          const el = document.getElementById(anchorId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  // Supabase Auth Listener (wird für das geschützte Management-Cockpit genutzt)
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

  // --- ÖFFENTLICHE ROUTEN UNTER SONAR-HUB.DE ---
  if (route === 'home') {
    return <PublicHubHome onNavigate={navigateTo} />;
  }

  if (route === 'cockpit') {
    return <PublicCockpitPage onNavigate={navigateTo} />;
  }

  if (route === 'foerdercockpit') {
    return <PublicFoerderPage onNavigate={navigateTo} />;
  }

  if (route === 'managercockpit') {
    return <PublicManagerPage onNavigate={navigateTo} />;
  }

  if (route === 'impressum' || route === 'datenschutz' || route === 'rechtliches') {
    return <PublicLegalPage activePage={route} onNavigate={navigateTo} />;
  }

  // --- GESCHÜTZTE ROUTE: INTERNES SONAR MANAGER COCKPIT (/management & management.sonar-hub.de) ---
  if (!session) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#0b0f19', color: '#f9fafb', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <style>{styleSheet}</style>
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '1.25rem 1.5rem 0 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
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

  // Wenn eingeloggt -> Zeige Manager-Dashboard
  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0b0f19', color: '#f9fafb', padding: '2rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      
      {/* StyleSheet injizieren */}
      <style>{styleSheet}</style>

      {/* Header mit SONAR Logo */}
      <header style={{ marginBottom: '3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: '800px', margin: '0 auto 3rem auto', flexWrap: 'wrap', gap: '1rem' }}>
        
        {/* LOGO BEREICH */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ color: '#ec4899', fontSize: '2rem', fontWeight: '600', letterSpacing: '1px' }}>
            ((o))
          </span>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: '300', color: '#ffffff', letterSpacing: '0.05em' }}>
            SONAR <span style={{ fontWeight: '200' }}>MANAGER COCKPIT</span>
          </h1>
        </div>

        {/* BEDIENELEMENTE (Zur Webseite / Zurück / Logout) */}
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
      
      {/* DASHBOARD ANSICHT */}
      {activeView === 'dashboard' && (
        <main className="fade-in" style={{ 
          display: 'flex', 
          flexDirection: 'column',
          gap: '2rem',
          maxWidth: '800px',
          margin: '0 auto'
        }}>
          
          {/* AUFGABEN KACHEL */}
          <div 
            className="hover-scale"
            onClick={() => setActiveView('tasks')}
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

          {/* FINANZEN KACHEL */}
          <div 
            className="hover-scale"
            onClick={() => setActiveView('finance')}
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

          {/* CHAT KACHEL */}
          <div 
            className="hover-scale"
            onClick={() => setActiveView('chat')}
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
                <span>Neu & ungelesen:</span> <strong>2</strong>
              </div>
            </div>
          </div>

        </main>
      )}

      {/* DETAIL ANSICHTEN */}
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