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
import PublicAdvisorWidget, { type AdvisorProductRoute } from './components/PublicAdvisorWidget';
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
import ContactsAndCalendarCenter from './components/ContactsAndCalendarCenter';
import AffiliateCenter from './components/AffiliateCenter';
import HqBookingsCenter from './components/HqBookingsCenter';
import SaasControlCenter from './components/SaasControlCenter';
import TechControlRoom from './components/TechControlRoom';
import LegalDocsManager from './components/LegalDocsManager';
import HqSecurityGate from './components/HqSecurityGate';
import MobileEmergencyScreen from './components/MobileEmergencyScreen';

export type RouteMode = PublicRoute | 'barrierefreiheit';
type ManagementView =
  | 'dashboard'
  | 'tasks'
  | 'finance'
  | 'crm'
  | 'contacts'
  | 'affiliate'
  | 'bookings'
  | 'saas'
  | 'legal'
  | 'chat'
  | 'tech';
type ThemeMode = 'light' | 'dark';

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

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem('sonar_mgmt_theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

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
  if (path === '/cockpit' || path === '/cockpit.html' || path === '/sonar-cockpit') return 'cockpit';
  if (path === '/foerdercockpit' || path === '/foerder-cockpit' || path === '/foerder') return 'foerdercockpit';
  if (path === '/managercockpit' || path === '/manager-cockpit') return 'managercockpit';
  if (path === '/impressum') return 'impressum';
  if (path === '/datenschutz') return 'datenschutz';
  if (path === '/rechtliches' || path === '/agb' || path === '/haftung') return 'rechtliches';
  if (path === '/barrierefreiheit' || path === '/barrierefreiheitserklaerung' || path === '/accessibility') {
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
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

const styleSheet = `
  .mgmt-root {
    --mgmt-bg: #F4F3EE;
    --mgmt-surface: #FDFCF9;
    --mgmt-surface-soft: #EBF4FC;
    --mgmt-border: #D6DCE5;
    --mgmt-text: #121722;
    --mgmt-muted: #475569;
    --mgmt-blue: #0F3D6E;
    --mgmt-blue-soft: #EBF4FC;
    --mgmt-orange: #C2410C;
    --mgmt-orange-soft: #FFF7ED;
    --mgmt-focus: #0F3D6E;
    --mgmt-shadow: 0 2px 10px rgba(18, 23, 34, 0.06);
    --mgmt-shadow-hover: 0 10px 24px rgba(15, 61, 110, 0.12);
    min-height: 100vh;
    background-color: var(--mgmt-bg);
    color: var(--mgmt-text);
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  .mgmt-root[data-theme="dark"] {
    --mgmt-bg: #121722;
    --mgmt-surface: #1A2233;
    --mgmt-surface-soft: #222D42;
    --mgmt-border: #2C3952;
    --mgmt-text: #F4F3EE;
    --mgmt-muted: #9FB0C8;
    --mgmt-blue: #3B82C4;
    --mgmt-blue-soft: rgba(59, 130, 196, 0.16);
    --mgmt-orange: #EA580C;
    --mgmt-orange-soft: rgba(234, 88, 12, 0.16);
    --mgmt-focus: #EBF4FC;
    --mgmt-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
    --mgmt-shadow-hover: 0 12px 26px rgba(0, 0, 0, 0.42);
  }
  .fade-in { animation: fadeIn 0.22s ease-out forwards; }
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .hover-scale { transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease; }
  .hover-scale:hover { transform: translateY(-2px); box-shadow: var(--mgmt-shadow-hover) !important; border-color: var(--mgmt-blue) !important; }
  .hover-scale:focus-visible,
  .mgmt-btn:focus-visible,
  .mgmt-nav-btn:focus-visible,
  .mgmt-ws-select:focus-visible {
    outline: 3px solid var(--mgmt-focus) !important;
    outline-offset: 2px !important;
  }
  .mgmt-shell { max-width: 1280px; margin: 0 auto; padding: 1.5rem 1.75rem 3rem 1.75rem; }
  .mgmt-header { margin-bottom: 1.15rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; padding-bottom: 1rem; border-bottom: 1px solid var(--mgmt-border); }
  .mgmt-btn { padding: 0.52rem 0.95rem; border-radius: 8px; border: 1px solid var(--mgmt-border); background: var(--mgmt-surface); color: var(--mgmt-text); cursor: pointer; font-weight: 600; font-size: 0.84rem; transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease; }
  .mgmt-btn:hover { background: var(--mgmt-blue-soft); border-color: var(--mgmt-blue); color: var(--mgmt-blue); }
  .mgmt-btn-primary { background: var(--mgmt-blue); border-color: var(--mgmt-blue); color: #FDFCF9; }
  .mgmt-btn-primary:hover { background: #0B2E54; border-color: #0B2E54; color: #FDFCF9; }
  .mgmt-btn-danger { color: var(--mgmt-orange); border-color: rgba(194, 65, 12, 0.35); background: transparent; }
  .mgmt-btn-danger:hover { background: var(--mgmt-orange-soft); border-color: var(--mgmt-orange); color: var(--mgmt-orange); }
  .mgmt-ws-select { padding: 0.52rem 0.85rem; border-radius: 8px; background: var(--mgmt-surface); color: var(--mgmt-blue); border: 1px solid var(--mgmt-blue); font-weight: 700; font-size: 0.84rem; cursor: pointer; }
  .mgmt-nav { display: flex; gap: 0.4rem; flex-wrap: wrap; padding: 0.55rem 0.65rem; background: var(--mgmt-surface); border: 1px solid var(--mgmt-border); border-radius: 12px; margin-bottom: 1.6rem; align-items: center; box-shadow: var(--mgmt-shadow); }
  .mgmt-nav-sep { color: var(--mgmt-muted); font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; padding: 0 0.35rem; }
  .mgmt-nav-btn { padding: 0.48rem 0.88rem; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--mgmt-muted); font-weight: 600; font-size: 0.84rem; cursor: pointer; transition: all 0.16s ease; }
  .mgmt-nav-btn:hover { background: var(--mgmt-blue-soft); color: var(--mgmt-blue); }
  .mgmt-nav-active { background: var(--mgmt-blue) !important; color: #FDFCF9 !important; border-color: var(--mgmt-blue) !important; }
  .mgmt-nav-alert { color: var(--mgmt-orange) !important; border-color: rgba(194, 65, 12, 0.35) !important; background: var(--mgmt-orange-soft) !important; }
  .mgmt-nav-alert.mgmt-nav-active { background: var(--mgmt-orange) !important; color: #FDFCF9 !important; border-color: var(--mgmt-orange) !important; }
  .mgmt-grid-a { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 1.15rem; }
  .mgmt-card { border-radius: 14px; padding: 1.35rem; cursor: pointer; background: var(--mgmt-surface); border: 1px solid var(--mgmt-border); border-top: 3px solid var(--mgmt-blue); box-shadow: var(--mgmt-shadow); color: var(--mgmt-text); display: flex; flex-direction: column; justify-content: space-between; gap: 0.9rem; }
  .mgmt-card-alert { border-top-color: var(--mgmt-orange); }
  .mgmt-card-title { margin: 0; font-size: 1.1rem; font-weight: 700; color: var(--mgmt-text); letter-spacing: -0.01em; }
  .mgmt-card-box { font-size: 0.88rem; background: var(--mgmt-bg); border: 1px solid var(--mgmt-border); padding: 0.8rem 0.95rem; border-radius: 10px; display: flex; flex-direction: column; gap: 0.38rem; }
  .mgmt-row { display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; }
  .mgmt-section-label { font-size: 0.76rem; font-weight: 700; color: var(--mgmt-blue); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.8rem; }
  .mgmt-badge { font-size: 0.78rem; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; padding: 0.25rem 0.65rem; border-radius: 999px; background: var(--mgmt-blue-soft); color: var(--mgmt-blue); font-weight: 700; border: 1px solid var(--mgmt-border); }
  .mgmt-badge-alert { background: var(--mgmt-orange-soft); color: var(--mgmt-orange); border-color: rgba(194, 65, 12, 0.35); }
  .mgmt-skip { position: absolute; left: -9999px; top: 0; background: var(--mgmt-blue); color: #FDFCF9; padding: 0.6rem 1rem; font-weight: 700; z-index: 100; border-radius: 0 0 8px 0; text-decoration: none; }
  .mgmt-skip:focus { left: 0; }
  @media (prefers-reduced-motion: reduce) {
    .fade-in { animation: none !important; }
    .hover-scale, .mgmt-btn, .mgmt-nav-btn { transition: none !important; }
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
  contactsCount: number;
  contactsOptInCount: number;
  upcomingCalendarEvents: number;
  affiliateActivePartners: number;
  affiliateEligibleEur: number;
  upcomingBookings: number;
  upcomingBookingsJens: number;
  upcomingBookingsNico: number;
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
  contactsCount: 0,
  contactsOptInCount: 0,
  upcomingCalendarEvents: 0,
  affiliateActivePartners: 0,
  affiliateEligibleEur: 0,
  upcomingBookings: 0,
  upcomingBookingsJens: 0,
  upcomingBookingsNico: 0,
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
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const wsId = activeWorkspaceId || HQ_WORKSPACE_ID;

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      try {
        window.localStorage.setItem('sonar_mgmt_theme', next);
      } catch {
        // Ignorieren im Privatmodus
      }
      return next;
    });
  };

  // Beim Wechsel auf einen Nicht-HQ-Workspace HQ-exklusive Ansichten automatisch verlassen
  useEffect(() => {
    if (
      !isHqWorkspace &&
      (activeView === 'bookings' ||
        activeView === 'saas' ||
        activeView === 'legal' ||
        activeView === 'tech')
    ) {
      setActiveView('dashboard');
    }
  }, [isHqWorkspace, activeView]);

  const loadKpis = useCallback(async () => {
    if (!authorized) return;
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    const since24h = new Date(nowMs - 86400000).toISOString();

    const [
      tasksRes,
      docsRes,
      txRes,
      crmRes,
      contactsRes,
      calEventsRes,
      chatRes,
      affPartnersRes,
      affCommRes,
    ] = await Promise.allSettled([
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
        .from('sonar_contacts')
        .select('birthday_opt_in')
        .eq('workspace_id', wsId)
        .eq('is_archived', false),
      supabase
        .from('sonar_calendar_events')
        .select('starts_at, status')
        .eq('workspace_id', wsId)
        .neq('status', 'cancelled')
        .gte('starts_at', nowIso),
      supabase
        .from('chat_messages')
        .select('sender_id, recipient_id, created_at')
        .eq('workspace_id', wsId),
      supabase
        .from('affiliate_partners')
        .select('status')
        .eq('workspace_id', wsId),
      supabase
        .from('affiliate_commissions')
        .select('commission_net_eur')
        .eq('workspace_id', wsId)
        .eq('status', 'eligible'),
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

    const contactRows: Array<{ birthday_opt_in?: boolean | null }> =
      contactsRes.status === 'fulfilled' ? contactsRes.value.data || [] : [];
    const contactsCount = contactRows.length;
    const contactsOptInCount = contactRows.filter((c) => Boolean(c.birthday_opt_in)).length;
    const upcomingCalendarEvents =
      calEventsRes.status === 'fulfilled' ? (calEventsRes.value.data || []).length : 0;

    const rawChat: Array<{
      sender_id?: string | null;
      recipient_id?: string | null;
      created_at?: string | null;
    }> = chatRes.status === 'fulfilled' ? chatRes.value.data || [] : [];
    const chatRows = rawChat.filter(
      (m) => m.recipient_id === null || m.recipient_id === actorId || m.sender_id === actorId
    );
    const recentChat = chatRows.filter((m) => Boolean(m.created_at && m.created_at >= since24h)).length;

    const affPartners: Array<{ status?: string | null }> =
      affPartnersRes.status === 'fulfilled' ? affPartnersRes.value.data || [] : [];
    const affiliateActivePartners = affPartners.filter((p) => p.status === 'active').length;

    const affCommRows: Array<{ commission_net_eur?: number | null }> =
      affCommRes.status === 'fulfilled' ? affCommRes.value.data || [] : [];
    const affiliateEligibleEur = affCommRows.reduce(
      (s, c) => s + Number(c.commission_net_eur || 0),
      0
    );

    let upcomingBookings = 0;
    let upcomingBookingsJens = 0;
    let upcomingBookingsNico = 0;
    let activeSaasTenants = 0;
    let openSlotAndAddons = 0;
    let lastCheckStatus = 'OK';
    let lastCheckRatio = '–';
    let openTechAlerts = 0;

    if (isHqWorkspace) {
      const [quotasRes, addonsRes, ticketsRes, checkRes, bookingsRes] = await Promise.allSettled([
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
        session?.access_token
          ? supabase.functions.invoke('sonar-public-advisor_index', {
              body: { action: 'hq_list' },
              headers: { Authorization: `Bearer ${session.access_token}` },
            })
          : Promise.resolve({ data: null, error: null }),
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

      if (bookingsRes.status === 'fulfilled' && bookingsRes.value?.data?.bookings) {
        const bRows = bookingsRes.value.data.bookings as Array<{
          status?: string;
          host_key?: string;
          slot_end?: string;
        }>;
        for (const b of bRows) {
          if (b.status === 'confirmed' && b.slot_end && Date.parse(b.slot_end) >= nowMs) {
            upcomingBookings += 1;
            if (b.host_key === 'jens') upcomingBookingsJens += 1;
            if (b.host_key === 'nico') upcomingBookingsNico += 1;
          }
        }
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
      contactsCount,
      contactsOptInCount,
      upcomingCalendarEvents,
      affiliateActivePartners,
      affiliateEligibleEur,
      upcomingBookings,
      upcomingBookingsJens,
      upcomingBookingsNico,
      activeSaasTenants,
      openSlotAndAddons,
      totalChatMessages: chatRows.length,
      recentChatMessages: recentChat,
      lastCheckStatus,
      lastCheckRatio,
      openTechAlerts,
    });
  }, [authorized, wsId, actorId, isHqWorkspace, session?.access_token]);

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
      <div className="mgmt-root" data-theme={theme}>
        <style>{styleSheet}</style>
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '1.25rem 1.5rem 0 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button type="button" className="mgmt-btn" onClick={onNavigateHome}>
            ← Zurück zu sonar-hub.de
          </button>
          <span style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontWeight: 700, letterSpacing: '0.06em' }}>
            INTERNES HQ · MANAGEMENT-LOGIN
          </span>
        </div>
        <Login />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mgmt-root" data-theme={theme} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: 'var(--mgmt-muted)' }}>
        <style>{styleSheet}</style>
        Prüfe Management-Workspace &amp; Berechtigung...
      </div>
    );
  }

  // HARTE ISOLATIONS-SCHRANKE (geteilte Supabase-Instanz): Fremde Cockpit-/Mandanten-Sessions sperren
  if (!authorized) {
    return (
      <div className="mgmt-root" data-theme={theme} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
        <style>{styleSheet}</style>
        <div role="alert" style={{ maxWidth: '520px', width: '100%', background: 'var(--mgmt-surface)', border: '1px solid var(--mgmt-border)', borderTop: '4px solid var(--mgmt-orange)', borderRadius: '14px', padding: '2rem', textAlign: 'center', boxShadow: 'var(--mgmt-shadow)' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--mgmt-orange)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.45rem' }}>
            Zugriff verweigert
          </div>
          <h1 style={{ margin: '0 0 0.75rem 0', fontSize: '1.3rem', color: 'var(--mgmt-text)' }}>
            Kein Zugriff auf das SONAR Managercockpit
          </h1>
          <p style={{ color: 'var(--mgmt-muted)', fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            Das angemeldete Konto (<strong style={{ color: 'var(--mgmt-text)' }}>{actorEmail || 'Unbekannt'}</strong>) besitzt keine Freigabe für einen Management-Workspace. Fremde Cockpit- oder Portal-Sessions haben hier keinen Zugriff.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="mgmt-btn" onClick={onNavigateHome}>
              ← Zu sonar-hub.de
            </button>
            <button type="button" className="mgmt-btn mgmt-btn-danger" onClick={onLogout}>
              Abmelden &amp; Konto wechseln
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <HqSecurityGate onLogout={onLogout} onNavigateHome={onNavigateHome}>
      <div className="mgmt-root" data-theme={theme}>
        <style>{styleSheet}</style>
        <a href="#hauptinhalt" className="mgmt-skip">Direkt zum Hauptinhalt springen</a>

        <div className="mgmt-shell">
          <header className="mgmt-header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                <span aria-hidden="true" style={{ color: 'var(--mgmt-blue)', fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.04em' }}>
                  ((o))
                </span>
                <h1 style={{ margin: 0, fontSize: '1.48rem', fontWeight: 400, color: 'var(--mgmt-text)', letterSpacing: '0.03em' }}>
                  SONAR <span style={{ fontWeight: 700, color: 'var(--mgmt-blue)' }}>MANAGER COCKPIT</span>
                </h1>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted)', marginTop: '0.28rem' }}>
                <strong style={{ color: 'var(--mgmt-text)' }}>{actorName}</strong> ({actorEmail}) · Workspace: {activeWorkspace?.name || 'SONAR HQ'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center', flexWrap: 'wrap' }}>
              {workspaces.length > 1 && (
                <select
                  aria-label="Aktiven Management-Workspace wählen"
                  className="mgmt-ws-select"
                  value={wsId}
                  onChange={(e) => setActiveWorkspaceId(e.target.value)}
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.is_hq ? 'HQ: ' : 'Workspace: '}
                      {w.name}
                    </option>
                  ))}
                </select>
              )}

              <button type="button" className="mgmt-btn" onClick={toggleTheme} aria-label="Farbschema umschalten">
                {theme === 'light' ? 'Dunkelmodus' : 'Papier-Weiß'}
              </button>

              <button type="button" className="mgmt-btn" onClick={onNavigateHome}>
                Öffentliche Seite
              </button>

              {activeView !== 'dashboard' && (
                <button type="button" className="mgmt-btn mgmt-btn-primary" onClick={() => setActiveView('dashboard')}>
                  ← Übersicht
                </button>
              )}

              <button type="button" className="mgmt-btn mgmt-btn-danger" onClick={onLogout}>
                Logout
              </button>
            </div>
          </header>

          {/* 2-Flügel-Schnellnavigation */}
          <nav aria-label="Bereiche im Managercockpit" className="mgmt-nav">
            <button type="button" className={`mgmt-nav-btn ${activeView === 'dashboard' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('dashboard')}>
              Übersicht
            </button>
            <span className="mgmt-nav-sep">| Flügel A</span>
            <button type="button" className={`mgmt-nav-btn ${activeView === 'tasks' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('tasks')}>
              Aufgaben ({kpis.openTasks})
            </button>
            <button type="button" className={`mgmt-nav-btn ${activeView === 'finance' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('finance')}>
              Buchhaltung &amp; ZUGFeRD
            </button>
            <button type="button" className={`mgmt-nav-btn ${activeView === 'crm' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('crm')}>
              CRM &amp; Pipeline ({kpis.activeLeads})
            </button>
            <button
              type="button"
              className={`mgmt-nav-btn ${activeView === 'contacts' ? 'mgmt-nav-active' : ''}`}
              onClick={() => setActiveView('contacts')}
            >
              Kontakte &amp; Kalender ({kpis.contactsCount})
            </button>
            <button
              type="button"
              className={`mgmt-nav-btn ${kpis.affiliateEligibleEur >= 50 ? 'mgmt-nav-alert' : ''} ${activeView === 'affiliate' ? 'mgmt-nav-active' : ''}`}
              onClick={() => setActiveView('affiliate')}
            >
              Affiliate ({kpis.affiliateActivePartners})
            </button>
            {isHqWorkspace && (
              <button type="button" className={`mgmt-nav-btn ${activeView === 'bookings' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('bookings')}>
                Buchungen ({kpis.upcomingBookings})
              </button>
            )}
            {isHqWorkspace && (
              <button type="button" className={`mgmt-nav-btn ${activeView === 'saas' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('saas')}>
                SaaS &amp; Slots{kpis.openSlotAndAddons > 0 ? ` (${kpis.openSlotAndAddons})` : ''}
              </button>
            )}
            {isHqWorkspace && (
              <button type="button" className={`mgmt-nav-btn ${activeView === 'legal' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('legal')}>
                Recht &amp; Auto-Info
              </button>
            )}
            <button type="button" className={`mgmt-nav-btn ${activeView === 'chat' ? 'mgmt-nav-active' : ''}`} onClick={() => setActiveView('chat')}>
              Team-Chat
            </button>
            {isHqWorkspace && (
              <>
                <span className="mgmt-nav-sep" style={{ marginLeft: 'auto' }}>Flügel B</span>
                <button
                  type="button"
                  className={`mgmt-nav-btn ${kpis.openTechAlerts > 0 ? 'mgmt-nav-alert' : ''} ${activeView === 'tech' ? 'mgmt-nav-active' : ''}`}
                  onClick={() => setActiveView('tech')}
                >
                  Technik-Leitwarte {kpis.openTechAlerts > 0 ? `(Alarm: ${kpis.openTechAlerts})` : `(${kpis.lastCheckStatus})`}
                </button>
              </>
            )}
          </nav>

          <main id="hauptinhalt" tabIndex={-1} style={{ outline: 'none' }}>
            {activeView === 'dashboard' && (
              <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.85rem' }}>
                <section aria-label="Flügel A – Operativ und Kaufmännisch">
                  <div className="mgmt-section-label">
                    Flügel A · Operativ, Kaufmännisch, Vertrieb &amp; Team
                  </div>
                  <div className="mgmt-grid-a">
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Aufgaben und Wiedervorlagen öffnen"
                      className={`hover-scale mgmt-card ${kpis.overdueTasks > 0 ? 'mgmt-card-alert' : ''}`}
                      onClick={() => setActiveView('tasks')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'tasks')}
                    >
                      <h2 className="mgmt-card-title">Aufgaben &amp; Fristen</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row">
                          <span style={{ color: 'var(--mgmt-muted)' }}>Offen / Aktiv</span>
                          <strong>{kpis.openTasks}</strong>
                        </div>
                        <div className="mgmt-row" style={{ color: kpis.overdueTasks > 0 ? 'var(--mgmt-orange)' : 'var(--mgmt-muted)' }}>
                          <span>Überfällig</span>
                          <strong>{kpis.overdueTasks}</strong>
                        </div>
                      </div>
                    </div>

                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Buchhaltung und ZUGFeRD-Rechnungen öffnen"
                      className="hover-scale mgmt-card"
                      onClick={() => setActiveView('finance')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'finance')}
                    >
                      <h2 className="mgmt-card-title">Buchhaltung &amp; ZUGFeRD</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row">
                          <span style={{ color: 'var(--mgmt-muted)' }}>Bezahlt (Ist)</span>
                          <strong>{fmtEur(kpis.paidRevenueEur)} €</strong>
                        </div>
                        <div className="mgmt-row" style={{ color: kpis.openReceivablesEur > 0 ? 'var(--mgmt-orange)' : 'var(--mgmt-muted)' }}>
                          <span>Offene Posten</span>
                          <strong>{fmtEur(kpis.openReceivablesEur)} €</strong>
                        </div>
                      </div>
                    </div>

                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="CRM, Sales-Pipeline und Fördercockpit-Übergabe öffnen"
                      className="hover-scale mgmt-card"
                      onClick={() => setActiveView('crm')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'crm')}
                    >
                      <h2 className="mgmt-card-title">CRM &amp; Sales-Pipeline</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row">
                          <span style={{ color: 'var(--mgmt-muted)' }}>Aktive Leads</span>
                          <strong>{kpis.activeLeads} ({kpis.pipelineEur.toLocaleString('de-DE')} €)</strong>
                        </div>
                        <div className="mgmt-row">
                          <span style={{ color: 'var(--mgmt-muted)' }}>Ans Fördercockpit</span>
                          <strong style={{ color: 'var(--mgmt-blue)' }}>{kpis.handedOffFoerder}</strong>
                        </div>
                      </div>
                    </div>

                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Adressbuch, CSV- und vCard-Import, Geburtstagsgrüße und Kalender öffnen"
                      className="hover-scale mgmt-card"
                      onClick={() => setActiveView('contacts')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'contacts')}
                    >
                      <h2 className="mgmt-card-title">Kontakte &amp; Kalender</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row">
                          <span style={{ color: 'var(--mgmt-muted)' }}>Kontakte / Gruß-Opt-in</span>
                          <strong>{kpis.contactsCount} / {kpis.contactsOptInCount}</strong>
                        </div>
                        <div className="mgmt-row">
                          <span style={{ color: 'var(--mgmt-muted)' }}>Anstehende Termine</span>
                          <strong style={{ color: 'var(--mgmt-blue)' }}>{kpis.upcomingCalendarEvents}</strong>
                        </div>
                      </div>
                    </div>

                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Affiliate-Programm und ZUGFeRD-Gutschriften öffnen"
                      className={`hover-scale mgmt-card ${kpis.affiliateEligibleEur >= 50 ? 'mgmt-card-alert' : ''}`}
                      onClick={() => setActiveView('affiliate')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'affiliate')}
                    >
                      <h2 className="mgmt-card-title">Affiliate &amp; Gutschriften</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row">
                          <span style={{ color: 'var(--mgmt-muted)' }}>Aktive Empfehler</span>
                          <strong style={{ color: 'var(--mgmt-blue)' }}>{kpis.affiliateActivePartners}</strong>
                        </div>
                        <div className="mgmt-row" style={{ color: kpis.affiliateEligibleEur >= 50 ? 'var(--mgmt-orange)' : 'var(--mgmt-muted)' }}>
                          <span>Auszahlungsreif (Netto)</span>
                          <strong>{fmtEur(kpis.affiliateEligibleEur)} €</strong>
                        </div>
                      </div>
                    </div>

                    {isHqWorkspace && (
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label="Gemeinsamen HQ-Buchungskalender öffnen"
                        className="hover-scale mgmt-card"
                        onClick={() => setActiveView('bookings')}
                        onKeyDown={(e) => handleCardKeyDown(e, 'bookings')}
                      >
                        <h2 className="mgmt-card-title">HQ-Buchungskalender</h2>
                        <div className="mgmt-card-box">
                          <div className="mgmt-row">
                            <span style={{ color: 'var(--mgmt-muted)' }}>Anstehende Erstgespräche</span>
                            <strong style={{ color: 'var(--mgmt-blue)' }}>{kpis.upcomingBookings}</strong>
                          </div>
                          <div className="mgmt-row">
                            <span style={{ color: 'var(--mgmt-muted)' }}>Aufteilung Jens / Nico</span>
                            <strong>{kpis.upcomingBookingsJens} / {kpis.upcomingBookingsNico}</strong>
                          </div>
                        </div>
                      </div>
                    )}

                    {isHqWorkspace && (
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label="SaaS-Mandanten, Firmen-Slots und Zusatzpakete öffnen"
                        className={`hover-scale mgmt-card ${kpis.openSlotAndAddons > 0 ? 'mgmt-card-alert' : ''}`}
                        onClick={() => setActiveView('saas')}
                        onKeyDown={(e) => handleCardKeyDown(e, 'saas')}
                      >
                        <h2 className="mgmt-card-title">SaaS, Slots &amp; Addons</h2>
                        <div className="mgmt-card-box">
                          <div className="mgmt-row">
                            <span style={{ color: 'var(--mgmt-muted)' }}>Aktive SaaS-Mandanten</span>
                            <strong>{kpis.activeSaasTenants}</strong>
                          </div>
                          <div className="mgmt-row" style={{ color: kpis.openSlotAndAddons > 0 ? 'var(--mgmt-orange)' : 'var(--mgmt-muted)' }}>
                            <span>Offene Tickets / Addons</span>
                            <strong>{kpis.openSlotAndAddons}</strong>
                          </div>
                        </div>
                      </div>
                    )}

                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Internen Team-Chat öffnen"
                      className="hover-scale mgmt-card"
                      onClick={() => setActiveView('chat')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'chat')}
                    >
                      <h2 className="mgmt-card-title">Interner Team-Chat</h2>
                      <div className="mgmt-card-box">
                        <div className="mgmt-row">
                          <span style={{ color: 'var(--mgmt-muted)' }}>Nachrichten im Workspace</span>
                          <strong>{kpis.totalChatMessages}</strong>
                        </div>
                        <div className="mgmt-row">
                          <span style={{ color: 'var(--mgmt-muted)' }}>Letzte 24 Stunden</span>
                          <strong style={{ color: 'var(--mgmt-blue)' }}>{kpis.recentChatMessages}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {isHqWorkspace && (
                  <section aria-label="Flügel B – Technische Leitwarte">
                    <div className="mgmt-section-label">
                      Flügel B · Technische Leitwarte, 7-Säulen-Diagnose &amp; Organ-Überwachung (HQ-Exklusiv)
                    </div>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Flügel B Technische Leitwarte öffnen"
                      className={`hover-scale mgmt-card ${kpis.openTechAlerts > 0 ? 'mgmt-card-alert' : ''}`}
                      onClick={() => setActiveView('tech')}
                      onKeyDown={(e) => handleCardKeyDown(e, 'tech')}
                    >
                      <div className="mgmt-row" style={{ flexWrap: 'wrap' }}>
                        <h2 className="mgmt-card-title">
                          Flügel B: Technische Leitwarte &amp; Actor-Audit
                        </h2>
                        <span className={`mgmt-badge ${kpis.openTechAlerts > 0 ? 'mgmt-badge-alert' : ''}`}>
                          Status: {kpis.lastCheckStatus} ({kpis.lastCheckRatio}) · Offene Tech-Alarme: {kpis.openTechAlerts}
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
            {activeView === 'contacts' && <ContactsAndCalendarCenter onDataChanged={loadKpis} />}
            {activeView === 'affiliate' && <AffiliateCenter onDataChanged={loadKpis} />}
            {activeView === 'bookings' && isHqWorkspace && <HqBookingsCenter onDataChanged={loadKpis} />}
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

  // Öffentliche Start- & Produktseiten inkl. SONAR-Berater-Widget
  // (Gemeinsamer Block hält Chat-Verlauf beim Seitenwechsel erhalten und schaltet live zwischen Blau/Grün um)
  if (
    route === 'home' ||
    route === 'cockpit' ||
    route === 'foerdercockpit' ||
    route === 'managercockpit'
  ) {
    const productRoute: AdvisorProductRoute = route;
    return (
      <>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {route === 'home' && <PublicHubHome onNavigate={navigateTo as any} />}
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {route === 'cockpit' && <PublicCockpitPage onNavigate={navigateTo as any} />}
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {route === 'foerdercockpit' && <PublicFoerderPage onNavigate={navigateTo as any} />}
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {route === 'managercockpit' && <PublicManagerPage onNavigate={navigateTo as any} />}
        <PublicAdvisorWidget currentRoute={productRoute} />
      </>
    );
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
