// src/App.tsx
// Haupt-Router für sonar-hub.de (Startseite, 3 Produkt-Unterseiten, 4 Rechts- & Barrierefreiheits-Unterseiten)
// sowie das geschützte 2-Flügel-Managercockpit (/management, management.sonar-hub.de & management-standby.agenturbooster.de)

import { useState, useEffect, useCallback, type KeyboardEvent } from 'react';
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
import {
  HQ_WORKSPACE_ID,
  ManagementProvider,
  useManagement,
} from './lib/managementContext';
import TaskManager from './components/TaskManager';
import FinanceAndBillingCenter from './components/FinanceAndBillingCenter';
import CrmPipelineCenter from './components/CrmPipelineCenter';
import SaasControlCenter from './components/SaasControlCenter';
import TechControlRoom from './components/TechControlRoom';
import LegalDocsManager from './components/LegalDocsManager';
import HqSecurityGate from './components/HqSecurityGate';
import MobileEmergencyScreen from './components/MobileEmergencyScreen';

export type RouteMode = PublicRoute | 'barrierefreiheit';
type ManagementView = 'dashboard' | 'tasks' | 'finance' | 'crm' | 'saas' | 'legal' | 'chat' | 'tech';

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

function getEmergencyTokenFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (new URLSearchParams(window.location.search).get('emergency_token') || '').trim();
  } catch {
    return '';
  }
}

function clearEmergencyTokenFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete('emergency_token');
    const qs = nextUrl.searchParams.toString();
    window.history.replaceState({}, '', `${nextUrl.pathname}${qs ? `?${qs}` : ''}${nextUrl.hash}`);
  } catch {
    // Ignorieren
  }
}

function detectCurrentRoute(): RouteMode {
  if (typeof window === 'undefined') return 'home';
  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';

  // Nur Subdomain management.sonar-hub.de, Standby-Spiegel management-standby.agenturbooster.de
  // oder expliziter Pfad /management öffnet das interne Cockpit
  if (
    host.startsWith('management.') ||
    host === 'management-standby.agenturbooster.de' ||
    host.startsWith('management-standby.') ||
    path === '/management' ||
    path.startsWith('/management/')
  ) {
    return 'management';
  }
  if (path === '/cockpit' || path === '/cockpit.html' || path === '/sonar-cockpit') {
    return 'cockpit';
  }
  if (path === '/foerdercockpit' || path === '/foerder-cockpit' || path === '/foerder') {
    return 'foerdercockpit';
  }
  if (path === '/managercockpit' || path === '/manager-cockpit') {
    return 'managercockpit';
  }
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
  } catch {
    // Ignorieren im Privatmodus
  }
  return Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const styleSheet = `
  .fade-in { animation: fadeIn 0.28s ease-out forwards; }
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(12px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .hover-scale { transition: transform 0.18s ease, box-shadow 0.18s ease; }
  .hover-scale:hover { transform: translateY(-3px); box-shadow: 0 15px 22px -5px rgba(0, 0, 0, 0.45) !important; }
  .hover-scale:focus-visible,
  .back-btn:focus-visible,
  .logout-btn:focus-visible,
  .mgmt-nav-btn:focus-visible,
  .mgmt-ws-select:focus-visible {
    outline: 3px solid #00E5FF !important;
    outline-offset: 3px !important;
  }
  .back-btn, .logout-btn, .mgmt-nav-btn { transition: all 0.18s ease; }
  .back-btn:hover { background-color: #374151 !important; }
  .logout-btn:hover { background-color: rgba(244, 63, 94, 0.14) !important; color: #fda4af !important; }
  .mgmt-shell { max-width: 1280px; margin: 0 auto; }
  .mgmt-nav { display: flex; gap: 0.45rem; flex-wrap: wrap; padding: 0.7rem; background: #111827; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; margin-bottom: 1.6rem; align-items: center; }
  .mgmt-nav-btn { padding: 0.5rem 0.9rem; border-radius: 8px; border: 1px solid transparent; background: transparent; color: #cbd5e1; font-weight: 600; font-size: 0.84rem; cursor: pointer; }
  .mgmt-nav-btn:hover { background: rgba(255,255,255,0.06); color: #ffffff; }
  .mgmt-nav-active { background: #1f2937 !important; color: #ffffff !important; border-color: rgba(6,182,212,0.55) !important; }
  .mgmt-grid-a { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 1.2rem; }
  .mgmt-card { border-radius: 16px; padding: 1.45rem; cursor: pointer; border: 1px solid rgba(255,255,255,0.1); box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3); color: #ffffff; display: flex; flex-direction: column; justify-content: space-between; gap: 0.95rem; }
  .mgmt-card-box { font-size: 0.9rem; background: rgba(0,0,0,0.24); padding: 0.9rem 1.05rem; border-radius: 12px; display: flex; flex-direction: column; gap: 0.38rem; }
  .mgmt-row { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
  .mgmt-skip { position: absolute; left: -9999px; top: 0; background: #00E5FF; color: #0b0f19; padding: 0.6rem 1rem; font-weight: 800; z-index: 100; border-radius: 0 0 8px 0; }
  .mgmt-skip:focus { left: 0; }
  @media (prefers-reduced-motion: reduce) {
    .fade-in { animation: none !important; }
    .hover-scale, .back-btn, .logout-btn, .mgmt-nav-btn { transition: none !important; }
    .hover-scale:hover { transform: none !important; }
  }
`;

interface DashboardKpis {
  openTasks: number;
  overdueTasks: number;
  paidRevenueEur: number;
  openReceivablesEur: number;
  activeLeads: number;
  pipelineEur: number;
  handedOffFoerder: number;
  activeSaasTenants: number;
  openSlotAndAddons: number;
  totalChatMessages: number;
  recentChatMessages: number;
  lastCheckStatus: string;
  lastCheckRatio: string;
  openTechAlerts: number;
}

const INITIAL_KPIS: DashboardKpis = {
  openTasks: 0,
  overdueTasks: 0,
  paidRevenueEur: 0,
  openReceivablesEur: 0,
  activeLeads: 0,
  pipelineEur: 0,
  handedOffFoerder: 0,
  activeSaasTenants: 0,
  openSlotAndAddons: 0,
  totalChatMessages: 0,
  recentChatMessages: 0,
  lastCheckStatus: 'BEREIT',
  lastCheckRatio: '–',
  openTechAlerts: 0,
};

const fmtEur = (n: number) =>
  n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function ManagementWorkspaceGuard({
  session,
  onNavigateHome,
  onLogout,
}: {
  session: Session | null;
  onNavigateHome: () => void;
  onLogout: () => Promise<void>;
}) {
  const {
    loading,
    authenticated,
    authorized,
    actorId,
    actorEmail,
    actorName,
    workspaces,
    activeWorkspaceId,
    setActiveWorkspaceId,
    activeWorkspace,
    isHqWorkspace,
  } = useManagement();

  const [activeView, setActiveView] = useState<ManagementView>('dashboard');
  const [kpis, setKpis] = useState<DashboardKpis>(INITIAL_KPIS);
  const wsId = activeWorkspaceId || HQ_WORKSPACE_ID;

  // Beim Wechsel auf einen Nicht-HQ-Workspace HQ-exklusive Ansichten automatisch verlassen
  useEffect(() => {
    if (!isHqWorkspace && (activeView === 'saas' || activeView === 'legal' || activeView === 'tech')) {
      setActiveView('dashboard');
    }
  }, [isHqWorkspace, activeView]);

  const loadKpis = useCallback(async () => {
    if (!authorized) return;
    const nowIso = new Date().toISOString();
    const since24h = new Date(Date.now() - 86400000).toISOString();

    const [tasksRes, docsRes, txRes, crmRes, chatRes] = await Promise.allSettled([
      supabase.from('tasks').select('status, due_date').eq('workspace_id', wsId),
      supabase
        .from('sonar_billing_documents')
        .select('doc_category, rechnungs_nummer, brutto_betrag, zahlbetrag, zahlungs_status')
        .eq('workspace_id', wsId),
      supabase
        .from('transactions')
        .select('amount, direction, status, reference_code')
        .eq('workspace_id', wsId),
      supabase
        .from('management_crm_leads')
        .select('estimated_value_eur, foerder_firma_id')
        .eq('workspace_id', wsId)
        .eq('is_archived', false),
      supabase
        .from('chat_messages')
        .select('sender_id, recipient_id, created_at')
        .eq('workspace_id', wsId),
    ]);

    const taskRows: Array<{ status?: string | null; due_date?: string | null }> =
      tasksRes.status === 'fulfilled' ? tasksRes.value.data || [] : [];
    const activeTasks = taskRows.filter((t) => t.status !== 'done');
    const overdueTasks = activeTasks.filter((t) => Boolean(t.due_date && t.due_date < nowIso)).length;

    const docRows: Array<{
      doc_category?: string;
      rechnungs_nummer?: string;
      brutto_betrag?: number;
      zahlbetrag?: number;
      zahlungs_status?: string;
    }> = docsRes.status === 'fulfilled' ? docsRes.value.data || [] : [];
    const txRows: Array<{
      amount?: number;
      direction?: string;
      status?: string;
      reference_code?: string | null;
    }> = txRes.status === 'fulfilled' ? txRes.value.data || [] : [];

    const bookedRefs = new Set(txRows.map((t) => t.reference_code).filter(Boolean));
    const paidTx = txRows
      .filter((t) => t.direction === 'income' && t.status === 'paid')
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const unmirroredPaidDocs = docRows
      .filter(
        (d) =>
          d.doc_category === 'rechnung' &&
          String(d.zahlungs_status || '').toLowerCase() === 'bezahlt' &&
          !bookedRefs.has(d.rechnungs_nummer)
      )
      .reduce((s, d) => s + Number(d.brutto_betrag || 0), 0);
    const openDocs = docRows
      .filter(
        (d) =>
          d.doc_category === 'rechnung' &&
          String(d.zahlungs_status || '').toLowerCase() === 'offen'
      )
      .reduce((s, d) => s + Number(d.zahlbetrag ?? d.brutto_betrag ?? 0), 0);
    const openTx = txRows
      .filter((t) => t.direction === 'income' && t.status === 'open' && !t.reference_code)
      .reduce((s, t) => s + Number(t.amount || 0), 0);

    const crmRows: Array<{ estimated_value_eur?: number; foerder_firma_id?: string | null }> =
      crmRes.status === 'fulfilled' ? crmRes.value.data || [] : [];
    const pipelineEur = crmRows.reduce((s, l) => s + Number(l.estimated_value_eur || 0), 0);
    const handedOffFoerder = crmRows.filter((l) => Boolean(l.foerder_firma_id)).length;

    const rawChat: Array<{
      sender_id?: string | null;
      recipient_id?: string | null;
      created_at?: string | null;
    }> = chatRes.status === 'fulfilled' ? chatRes.value.data || [] : [];
    const chatRows = rawChat.filter(
      (m) => m.recipient_id === null || m.recipient_id === actorId || m.sender_id === actorId
    );
    const recentChat = chatRows.filter((m) => Boolean(m.created_at && m.created_at >= since24h)).length;

    let activeSaasTenants = 0;
    let openSlotAndAddons = 0;
    let lastCheckStatus = 'OK';
    let lastCheckRatio = '–';
    let openTechAlerts = 0;

    if (isHqWorkspace) {
      const [quotasRes, addonsRes, ticketsRes, checkRes] = await Promise.allSettled([
        supabase.from('tenant_quotas').select('tier_id, is_unlimited'),
        supabase
          .from('tenant_quota_addon_orders')
          .select('id')
          .eq('billing_status', 'credited_pending_invoice'),
        supabase
          .from('support_tickets')
          .select('subject, ticket_type, status')
          .not('status', 'in', '("closed","resolved")'),
        supabase
          .from('system_check_logs')
          .select('overall_status, passed_checks, total_checks')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      const qRows: Array<{ tier_id?: string; is_unlimited?: boolean }> =
        quotasRes.status === 'fulfilled' ? quotasRes.value.data || [] : [];
      activeSaasTenants = qRows.filter(
        (q) => !q.is_unlimited && ['bronze', 'silber', 'gold', 'enterprise'].includes(String(q.tier_id))
      ).length;

      const pendingAddons = addonsRes.status === 'fulfilled' ? (addonsRes.value.data || []).length : 0;
      const openTickets: Array<{ subject?: string; ticket_type?: string }> =
        ticketsRes.status === 'fulfilled' ? ticketsRes.value.data || [] : [];
      openTechAlerts = openTickets.filter((t) => {
        const subj = String(t.subject || '');
        const tp = String(t.ticket_type || '').toLowerCase();
        return (
          subj.toUpperCase().includes('SONAR-TECH') ||
          tp.includes('tech') ||
          tp.includes('system') ||
          subj.toLowerCase().includes('reparatur')
        );
      }).length;
      openSlotAndAddons = pendingAddons + openTickets.length;

      if (checkRes.status === 'fulfilled' && checkRes.value.data) {
        const chk = checkRes.value.data as {
          overall_status?: string;
          passed_checks?: number;
          total_checks?: number;
        };
        lastCheckStatus = String(chk.overall_status || 'ok').toUpperCase();
        lastCheckRatio = `${chk.passed_checks ?? 0}/${chk.total_checks ?? 0} OK`;
      }
    }

    setKpis({
      openTasks: activeTasks.length,
      overdueTasks,
      paidRevenueEur: paidTx + unmirroredPaidDocs,
      openReceivablesEur: openDocs + openTx,
      activeLeads: crmRows.length,
      pipelineEur,
      handedOffFoerder,
      activeSaasTenants,
      openSlotAndAddons,
      totalChatMessages: chatRows.length,
      recentChatMessages: recentChat,
      lastCheckStatus,
      lastCheckRatio,
      openTechAlerts,
    });
  }, [authorized, wsId, actorId, isHqWorkspace]);

  useEffect(() => {
    loadKpis();
  }, [loadKpis]);

  const handleCardKeyDown = (e: KeyboardEvent<HTMLDivElement>, view: ManagementView) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setActiveView(view);
    }
  };

  if (!session || (!loading && !authenticated)) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#0b0f19', color: '#f9fafb', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <style>{styleSheet}</style>
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '1.25rem 1.5rem 0 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            className="back-btn"
            onClick={onNavigateHome}
            style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.15)', color: '#9ca3af', padding: '0.45rem 0.9rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 }}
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

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#0b0f19', color: '#9ca3af', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'monospace' }}>
        <style>{styleSheet}</style>
        Prüfe Management-Workspace &amp; Berechtigung...
      </div>
    );
  }

  // HARTE ISOLATIONS-SCHRANKE (geteilte Supabase-Instanz): Fremde Cockpit-/Mandanten-Sessions sperren
  if (!authorized) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#0b0f19', color: '#f9fafb', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <style>{styleSheet}</style>
        <div role="alert" style={{ maxWidth: '520px', width: '100%', background: '#111827', border: '1px solid rgba(244,63,94,0.45)', borderTop: '4px solid #f43f5e', borderRadius: '16px', padding: '2rem', textAlign: 'center' }}>
          <h1 style={{ margin: '0 0 0.75rem 0', fontSize: '1.35rem', color: '#fda4af' }}>
            🔒 Kein Zugriff auf das SONAR Managercockpit
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            Das angemeldete Konto (<strong>{actorEmail || 'Unbekannt'}</strong>) besitzt keine Freigabe für einen Management-Workspace. Fremde Cockpit- oder Portal-Sessions haben hier keinen Zugriff.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="back-btn" onClick={onNavigateHome} style={{ padding: '0.65rem 1.1rem', borderRadius: '8px', background: '#1f2937', color: '#e5e7eb', border: '1px solid rgba(255,255,255,0.14)', cursor: 'pointer', fontWeight: 600 }}>
              ← Zu sonar-hub.de
            </button>
            <button type="button" className="logout-btn" onClick={onLogout} style={{ padding: '0.65rem 1.1rem', borderRadius: '8px', background: 'rgba(244,63,94,0.18)', color: '#fda4af', border: '1px solid rgba(244,63,94,0.4)', cursor: 'pointer', fontWeight: 700 }}>
              Abmelden &amp; Konto wechseln
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <HqSecurityGate onLogout={onLogout} onNavigateHome={onNavigateHome}>
      <div style={{ minHeight: '100vh', backgroundColor: '#0b0f19', color: '#f9fafb', padding: '1.5rem 1.75rem 3rem 1.75rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <style>{styleSheet}</style>
        <a href="#hauptinhalt" className="mgmt-skip">Direkt zum Hauptinhalt springen</a>

        <div className="mgmt-shell">
          <header style={{ marginBottom: '1.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span aria-hidden="true" style={{ color: '#ec4899', fontSize: '1.9rem', fontWeight: 700 }}>
                  ((o))
                </span>
                <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 300, color: '#ffffff', letterSpacing: '0.04em' }}>
                  SONAR <span style={{ fontWeight: 600 }}>MANAGER COCKPIT</span>
                </h1>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#9ca3af', fontFamily: 'monospace', marginTop: '0.25rem' }}>
                👤 {actorName} ({actorEmail}) • Workspace: {activeWorkspace?.name || 'SONAR HQ'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
              {workspaces.length > 1 && (
                <select
                  aria-label="Aktiven Management-Workspace wählen"
                  className="mgmt-ws-select"
                  value={wsId}
                  onChange={(e) => setActiveWorkspaceId(e.target.value)}
                  style={{ padding: '0.58rem 0.9rem', borderRadius: '8px', background: '#111827', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.45)', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.is_hq ? '👑 ' : '🏢 '}
                      {w.name}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                className="back-btn"
                onClick={onNavigateHome}
                style={{ padding: '0.58rem 0.95rem', backgroundColor: 'transparent', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.35)', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.84rem' }}
              >
                Öffentliche Seite
              </button>

              {activeView !== 'dashboard' && (
                <button
                  type="button"
                  className="back-btn"
                  onClick={() => setActiveView('dashboard')}
                  style={{ padding: '0.58rem 1rem', backgroundColor: '#1f2937', color: '#ffffff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.84rem' }}
                >
                  ← Zurück zum Dashboard
                </button>
              )}

              <button
                type="button"
                className="logout-btn"
                onClick={onLogout}
                style={{ padding: '0.58rem 0.95rem', backgroundColor: 'transparent', color: '#9ca3af', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.84rem' }}
              >
                Logout
              </button>
            </div>
          </header>

          {/* 2-Flügel-Schnellnavigation */}
          <nav aria-label="Bereiche im Managercockpit" className="mgmt-nav">
            <button type="button" className={`mgmt-nav-btn ${activeView === 'dashboard' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('dashboard')}>
              🏠 Übersicht
            </button>
            <span style={{ color: '#4b5563', fontSize: '0.78rem', padding: '0 0.2rem' }}>| Flügel A:</span>
            <button type="button" className={`mgmt-nav-btn ${activeView === 'tasks' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('tasks')}>
              📋 Aufgaben ({kpis.openTasks})
            </button>
            <button type="button" className={`mgmt-nav-btn ${activeView === 'finance' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('finance')}>
              💰 Buchhaltung &amp; ZUGFeRD
            </button>
            <button type="button" className={`mgmt-nav-btn ${activeView === 'crm' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('crm')}>
              🎯 CRM &amp; Pipeline ({kpis.activeLeads})
            </button>
            {isHqWorkspace && (
              <button type="button" className={`mgmt-nav-btn ${activeView === 'saas' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('saas')}>
                🏢 SaaS &amp; Slots {kpis.openSlotAndAddons > 0 ? `(${kpis.openSlotAndAddons})` : ''}
              </button>
            )}
            {isHqWorkspace && (
              <button type="button" className={`mgmt-nav-btn ${activeView === 'legal' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('legal')}>
                ⚖️ Recht &amp; Auto-Info
              </button>
            )}
            <button type="button" className={`mgmt-nav-btn ${activeView === 'chat' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('chat')}>
              💬 Team-Chat
            </button>
            {isHqWorkspace && (
              <>
                <span style={{ color: '#4b5563', fontSize: '0.78rem', padding: '0 0.2rem', marginLeft: 'auto' }}>Flügel B:</span>
                <button
                  type="button"
                  className={`mgmt-nav-btn ${activeView === 'tech' ? 'mgmt-nav-active' : ''}`}
                  style={{ color: kpis.openTechAlerts > 0 ? '#fda4af' : '#6ee7b7' }}
                  onClick={() => setActiveView('tech')}
                >
                  🛡️ Technik-Leitwarte {kpis.openTechAlerts > 0 ? `(🚨 ${kpis.openTechAlerts})` : `(${kpis.lastCheckStatus})`}
                </button>
              </>
            )}
          </nav>

          <main id="hauptinhalt" tabIndex={-1} style={{ outline: 'none' }}>
            {activeView === 'dashboard' && (
              <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.9rem' }}>
                <section aria-label="Flügel A – Operativ und Kaufmännisch">
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.85rem' }}>
                    Flügel A • Operativ, Kaufmännisch, Vertrieb &amp; Team
                  </div>
                  <div className="mgmt-grid-a">
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Aufgaben und Wiedervorlagen öffnen"
                      className="hover-scale mgmt-card"
                      style={{ background: 'linear-gradient(135deg, #e11d48 0%, #ea580c 100%)' }}
                      onClick={() => setActiveView('tasks')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'tasks')}
                    >
                      <h2 style={{ margin: 0, fontSize: '1.28rem' }}>📋 Aufgaben &amp; Fristen</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row"><span>Offen / Aktiv:</span><strong>{kpis.openTasks}</strong></div>
                        <div className="mgmt-row" style={{ color: '#fee2e2' }}><span>Überfällig:</span><strong>{kpis.overdueTasks}</strong></div>
                      </div>
                    </div>

                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Buchhaltung und ZUGFeRD-Rechnungen öffnen"
                      className="hover-scale mgmt-card"
                      style={{ background: 'linear-gradient(135deg, #4338ca 0%, #9333ea 100%)' }}
                      onClick={() => setActiveView('finance')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'finance')}
                    >
                      <h2 style={{ margin: 0, fontSize: '1.28rem' }}>💰 Buchhaltung &amp; ZUGFeRD</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row"><span>Bezahlt (Ist):</span><strong>{fmtEur(kpis.paidRevenueEur)} €</strong></div>
                        <div className="mgmt-row" style={{ color: '#fef08a' }}><span>Offene Posten:</span><strong>{fmtEur(kpis.openReceivablesEur)} €</strong></div>
                      </div>
                    </div>

                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="CRM, Sales-Pipeline und Fördercockpit-Übergabe öffnen"
                      className="hover-scale mgmt-card"
                      style={{ background: 'linear-gradient(135deg, #0e7490 0%, #0284c7 100%)' }}
                      onClick={() => setActiveView('crm')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'crm')}
                    >
                      <h2 style={{ margin: 0, fontSize: '1.28rem' }}>🎯 CRM &amp; Sales-Pipeline</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row"><span>Aktive Leads:</span><strong>{kpis.activeLeads} ({kpis.pipelineEur.toLocaleString('de-DE')} €)</strong></div>
                        <div className="mgmt-row" style={{ color: '#bae6fd' }}><span>Ans Fördercockpit:</span><strong>{kpis.handedOffFoerder}</strong></div>
                      </div>
                    </div>

                    {isHqWorkspace && (
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label="SaaS-Mandanten, Firmen-Slots und Zusatzpakete öffnen"
                        className="hover-scale mgmt-card"
                        style={{ background: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)' }}
                        onClick={() => setActiveView('saas')}
                        onKeyDown={(e) => handleCardKeyDown(e, 'saas')}
                      >
                        <h2 style={{ margin: 0, fontSize: '1.28rem' }}>🏢 SaaS, Slots &amp; Addons</h2>
                        <div className="mgmt-card-box">
                          <div className="mgmt-row"><span>Aktive SaaS-Mandanten:</span><strong>{kpis.activeSaasTenants}</strong></div>
                          <div className="mgmt-row" style={{ color: '#fef3c7' }}><span>Offene Tickets / Addons:</span><strong>{kpis.openSlotAndAddons}</strong></div>
                        </div>
                      </div>
                    )}

                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Internen Team-Chat öffnen"
                      className="hover-scale mgmt-card"
                      style={{ background: 'linear-gradient(135deg, #9333ea 0%, #db2777 100%)' }}
                      onClick={() => setActiveView('chat')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'chat')}
                    >
                      <h2 style={{ margin: 0, fontSize: '1.28rem' }}>💬 Interner Team-Chat</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row"><span>Nachrichten im Workspace:</span><strong>{kpis.totalChatMessages}</strong></div>
                        <div className="mgmt-row" style={{ color: '#fbcfe8' }}><span>Letzte 24 Stunden:</span><strong>{kpis.recentChatMessages}</strong></div>
                      </div>
                    </div>
                  </div>
                </section>

                {isHqWorkspace && (
                  <section aria-label="Flügel B – Technische Leitwarte">
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#6ee7b7', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.85rem' }}>
                      Flügel B • Technische Leitwarte, 6-Säulen-Diagnose &amp; Organ-Überwachung (HQ-Exklusiv)
                    </div>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Flügel B Technische Leitwarte öffnen"
                      className="hover-scale mgmt-card"
                      style={{ background: 'linear-gradient(135deg, #065f46 0%, #0f766e 100%)' }}
                      onClick={() => setActiveView('tech')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'tech')}
                    >
                      <div className="mgmt-row" style={{ flexWrap: 'wrap' }}>
                        <h2 style={{ margin: 0, fontSize: '1.28rem' }}>
                          🛡️ Flügel B: Technische Leitwarte &amp; Actor-Audit
                        </h2>
                        <span style={{ fontSize: '0.82rem', fontFamily: 'monospace', padding: '0.25rem 0.65rem', borderRadius: '99px', background: 'rgba(0,0,0,0.3)' }}>
                          Status: {kpis.lastCheckStatus} ({kpis.lastCheckRatio}) • Offene Tech-Alarme: {kpis.openTechAlerts}
                        </span>
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )}

            {activeView === 'tasks' && <TaskManager onDataChanged={loadKpis} />}
            {activeView === 'finance' && <FinanceAndBillingCenter onDataChanged={loadKpis} />}
            {activeView === 'crm' && <CrmPipelineCenter onDataChanged={loadKpis} />}
            {activeView === 'saas' && isHqWorkspace && <SaasControlCenter onDataChanged={loadKpis} />}
            {activeView === 'legal' && isHqWorkspace && <LegalDocsManager onDataChanged={loadKpis} />}
            {activeView === 'tech' && isHqWorkspace && <TechControlRoom onDataChanged={loadKpis} />}
            {activeView === 'chat' && (
              <div className="fade-in">
                <InternalChat />
              </div>
            )}
          </main>
        </div>
      </div>
    </HqSecurityGate>
  );
}

export default function App() {
  const [route, setRoute] = useState<RouteMode>(() => detectCurrentRoute());
  const [session, setSession] = useState<Session | null>(null);
  const [emergencyToken, setEmergencyToken] = useState<string>(() => getEmergencyTokenFromUrl());

  useEffect(() => {
    captureAffiliateRefFromUrl();
    if (typeof document !== 'undefined') {
      document.documentElement.lang = 'de';
    }
    const handlePopState = () => {
      setRoute(detectCurrentRoute());
      setEmergencyToken(getEmergencyTokenFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = emergencyToken
        ? 'DEFCON Notfallschalter – SONAR'
        : ROUTE_TITLES[route] || ROUTE_TITLES.home;
    }
  }, [route, emergencyToken]);

  const navigateTo = (target: RouteMode, anchorId?: string) => {
    if (typeof window === 'undefined') return;
    const currentSearch = window.location.search || '';
    const nextPath = ROUTE_PATHS[target] ?? '/';
    window.history.pushState({}, '', `${nextPath}${currentSearch}${anchorId ? `#${anchorId}` : ''}`);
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
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => setSession(s));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (emergencyToken) {
    return (
      <MobileEmergencyScreen
        token={emergencyToken}
        onExitToCockpit={() => {
          clearEmergencyTokenFromUrl();
          setEmergencyToken('');
          navigateTo('management');
        }}
      />
    );
  }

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

  return (
    <ManagementProvider key={session?.user?.id || 'anon'}>
      <ManagementWorkspaceGuard
        session={session}
        onNavigateHome={() => navigateTo('home')}
        onLogout={handleLogout}
      />
    </ManagementProvider>
  );
}