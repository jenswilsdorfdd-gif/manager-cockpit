// src/components/SaasControlCenter.tsx
// Flügel A: SaaS-Mandanten, Zugangs-Freischaltungen (6.6d), Firmen-Slots, Zusatzpakete & Berater-Lizenzen
// im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';

const PROTECTED_OWNER_EMAILS = new Set([
  'jenswilsdorfdd@gmail.com',
  'post@wilsdorf.org',
  'mail@agenturbooster.de',
  'nico.afritsch@gmail.com',
]);

const PATIENT_ZERO_TENANT_ID = '00000000-0000-0000-0000-000000000201';
const COCKPIT_LOGIN_URL = 'https://cockpit.sonar-hub.de';

const ACCESS_MAIL_OPERATOR = {
  supportSenderName: 'SONAR Support-Team',
  supportMailSignOffName: 'Nicolas Luca Afritsch',
  supportMailSignOffCompany: 'Unternehmensberatung Nicolas Luca Afritsch',
  contactEmail: 'mail@agenturbooster.de',
};

interface DemoAccessRequestRow {
  id: string;
  email: string;
  name: string | null;
  firma: string | null;
  telefon?: string | null;
  webseite?: string | null;
  status: string;
  created_at: string;
  approved_at?: string | null;
  rejected_at?: string | null;
  disclaimer_accepted_at?: string | null;
}

interface CockpitTenantRow {
  user_id: string;
  account_email: string;
  company_name: string | null;
  contact_person: string | null;
  legal_form: string | null;
  phone: string | null;
  tier_id: string;
  is_unlimited: boolean;
  promo_50pct_active: boolean;
  promo_valid_until: string | null;
  max_companies: number;
  extra_company_slots: number;
  used_companies: number;
  warroom_used: number;
  warroom_limit: number;
  extra_warroom_credits: number;
  warroom_grace_unlocked: boolean;
  scans_used: number;
  scan_limit: number;
  extra_scan_credits: number;
  scan_grace_unlocked: boolean;
  fax_pages_used: number;
  fax_pages_limit: number;
  extra_fax_pages_credits: number;
  fax_pages_grace_unlocked: boolean;
  grace_buffer_unlocked: boolean;
  lead_status: string | null;
  tariff_active_from: string | null;
  updated_at: string;
}

interface SupportTicketRow {
  id: string;
  user_id: string | null;
  user_email: string;
  user_name: string | null;
  user_firma: string | null;
  ticket_type: string;
  subject: string;
  status: string;
  unread_by_owner: boolean;
  created_at: string;
}

interface AddonOrderRow {
  id: string;
  user_id: string;
  user_email: string | null;
  company_name?: string | null;
  tier_id: string | null;
  metric: string;
  credits_added: number;
  price_eur_net: number;
  billing_status: string;
  created_at: string;
}

interface FoerderBeraterRow {
  id: string;
  slug: string;
  kanzlei_name: string;
  inhaber_name: string | null;
  email: string;
  plan_tier: string;
  license_status: string;
  is_unlimited: boolean;
  included_seats: number;
  extra_seats: number;
  active_seats: number;
  included_cases: number;
  extra_case_credits: number;
  used_cases_count: number;
  base_monthly_eur: number;
  price_per_case_eur: number;
  unbilled_events_count: number;
}

interface FoerderCaseEventRow {
  id: string;
  berater_tenant_id: string;
  kanzlei_name: string;
  vorgang_id: string | null;
  event_type: string;
  is_billable: boolean;
  amount_eur_net: number;
  billing_status: string;
  created_at: string;
}

const TIER_LABELS: Record<string, { label: string; priceHint: string; isAlert?: boolean }> = {
  demo: { label: 'DEMO', priceHint: '0 € Test' },
  bronze: { label: 'BRONZE (1 Zugang / 1 Firma)', priceHint: '250 € / 125 € Aktion' },
  silber: { label: 'SILBER (bis 3 Zugänge / 3 Firmen)', priceHint: '450 € / 225 € Aktion' },
  gold: { label: 'GOLD (bis 10 Zugänge / 10 Firmen)', priceHint: '750 € / 375 € Aktion' },
  enterprise: { label: 'ENTERPRISE / BYOK', priceHint: 'ab 24.000 € Setup' },
  enterprise_byok: { label: 'ENTERPRISE / BYOK', priceHint: 'ab 24.000 € Setup' },
};

const ADDON_METRIC_LABELS: Record<string, string> = {
  warroom: '+10 KI-Tiefenläufe (40 €)',
  warroom_cases: '+10 KI-Tiefenläufe (40 €)',
  scan: '+100 KI-Scans (15 €)',
  scans: '+100 KI-Scans (15 €)',
  fax: '+100 Fax-Seiten (20 €)',
  fax_pages: '+100 Fax-Seiten (20 €)',
};

function generateSecurePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let part = '';
  for (let i = 0; i < 8; i++) {
    part += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `Sonar-${part}!`;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getAddonDisplayLabel(order: AddonOrderRow): string {
  const m = String(order.metric || '').toLowerCase();
  const net = Number(order.price_eur_net || 0);
  if (m.includes('war')) {
    return `+10 KI-Tiefenläufe (${(net > 0 ? net : 40).toLocaleString('de-DE')} €)`;
  }
  if (m.includes('fax')) {
    return `+100 Fax-Seiten (${(net > 0 ? net : 20).toLocaleString('de-DE')} €)`;
  }
  if (m.includes('scan')) {
    return `+100 KI-Scans (${(net > 0 ? net : 15).toLocaleString('de-DE')} €)`;
  }
  return ADDON_METRIC_LABELS[order.metric] || `+${order.credits_added} ${order.metric}`;
}

const saasStyles = `
  .sc-wrap { padding: 1.75rem; background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); border-top: 4px solid var(--mgmt-blue, #0F3D6E); border-radius: 14px; min-height: 74vh; color: var(--mgmt-text, #121722); box-shadow: var(--mgmt-shadow, 0 2px 10px rgba(18,23,34,0.06)); }
  .sc-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.8rem; }
  .sc-tabs { display: flex; gap: 0.5rem; flex-wrap: wrap; margin: 1.2rem 0; border-bottom: 1px solid var(--mgmt-border, #D6DCE5); padding-bottom: 0.85rem; }
  .sc-tab { padding: 0.52rem 1rem; border-radius: 8px; font-weight: 700; font-size: 0.84rem; cursor: pointer; background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-muted, #475569); border: 1px solid var(--mgmt-border, #D6DCE5); transition: all 0.16s ease; }
  .sc-tab:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .sc-tab-active { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); }
  .sc-tab-active:hover { background: #0B2E54; color: #FDFCF9; border-color: #0B2E54; }
  .sc-tab-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: var(--mgmt-orange, #C2410C); }
  .sc-tab-alert:hover { background: var(--mgmt-orange, #C2410C); color: #FDFCF9; border-color: var(--mgmt-orange, #C2410C); }
  .sc-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 0.8rem; margin-bottom: 1.2rem; }
  .sc-kpi { padding: 0.9rem 1.05rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .sc-kpi-alert { background: var(--mgmt-orange-soft, #FFF7ED); border-color: rgba(194,65,12,0.4); }
  .sc-in { padding: 0.52rem 0.75rem; border-radius: 8px; background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); font-size: 0.84rem; box-sizing: border-box; }
  .sc-btn { padding: 0.52rem 0.92rem; border-radius: 8px; font-weight: 600; font-size: 0.83rem; cursor: pointer; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); transition: all 0.16s ease; }
  .sc-btn:hover:not(:disabled) { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .sc-btn:disabled { opacity: 0.6; cursor: not-allowed; }
  .sc-btn-pri { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .sc-btn-pri:hover:not(:disabled) { background: #0B2E54; border-color: #0B2E54; color: #FDFCF9; }
  .sc-chip { padding: 0.3rem 0.65rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer; background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); transition: all 0.14s ease; }
  .sc-chip:hover:not(:disabled) { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .sc-chip:disabled { opacity: 0.6; cursor: not-allowed; }
  .sc-chip-pri { background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .sc-chip-alert { color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.4); }
  .sc-chip-alert:hover:not(:disabled) { background: var(--mgmt-orange-soft, #FFF7ED); border-color: var(--mgmt-orange, #C2410C); color: var(--mgmt-orange, #C2410C); }
  .sc-card { padding: 1.05rem 1.2rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); display: flex; flex-direction: column; gap: 0.7rem; }
  .sc-meters { display: grid; grid-template-columns: repeat(auto-fit, minmax(195px, 1fr)); gap: 0.65rem; }
  .sc-meter { padding: 0.65rem 0.8rem; border-radius: 8px; background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); font-size: 0.78rem; }
  .sc-badge { padding: 0.16rem 0.55rem; border-radius: 6px; font-size: 0.73rem; font-weight: 700; background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .sc-badge-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.4); }
  .sc-in:focus-visible, .sc-btn:focus-visible, .sc-chip:focus-visible, .sc-tab:focus-visible { outline: 2px solid var(--mgmt-focus, #0F3D6E) !important; outline-offset: 2px !important; }
`;

function formatEur(val: number): string {
  return Number(val || 0).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getErrText(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message?: unknown }).message || fallback);
  }
  return fallback;
}

export default function SaasControlCenter({ onDataChanged }: { onDataChanged?: () => void }) {
  const { isHqWorkspace, actorId, actorEmail, actorName } = useManagement();

  const [subTab, setSubTab] = useState<'access' | 'cockpit' | 'tickets' | 'addons' | 'foerder'>('cockpit');
  const [accessRequests, setAccessRequests] = useState<DemoAccessRequestRow[]>([]);
  const [cockpitTenants, setCockpitTenants] = useState<CockpitTenantRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [addonOrders, setAddonOrders] = useState<AddonOrderRow[]>([]);
  const [foerderTenants, setFoerderTenants] = useState<FoerderBeraterRow[]>([]);
  const [foerderEvents, setFoerderEvents] = useState<FoerderCaseEventRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Zugangs-Freischaltungen (Flügel A – umgezogen aus SONAR_COCKPIT)
  const [passwordMap, setPasswordMap] = useState<Record<string, string>>({});
  const [showAccessHistory, setShowAccessHistory] = useState(false);
  const [showDirectCreate, setShowDirectCreate] = useState(false);
  const [directEmail, setDirectEmail] = useState('');
  const [directName, setDirectName] = useState('');
  const [directFirma, setDirectFirma] = useState('');
  const [directPassword, setDirectPassword] = useState(() => generateSecurePassword());
  const [directSendMail, setDirectSendMail] = useState(true);

  // Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [addonFilter, setAddonFilter] = useState<'all' | 'credited_pending_invoice' | 'invoiced'>('all');

  // Lokale Edit-Drafts für Cockpit-Tarifschaltung & Förderberater-Lizenzen
  const [tierDrafts, setTierDrafts] = useState<Record<string, { tier: string; promo: boolean }>>({});
  const [foerderDrafts, setFoerderDrafts] = useState<Record<string, Partial<FoerderBeraterRow>>>({});

  const loadSnapshot = useCallback(async () => {
    if (!isHqWorkspace) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);

    try {
      const [snapRes, accRes] = await Promise.all([
        supabase.rpc('hq_get_saas_control_snapshot'),
        supabase
          .from('demo_access_requests')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(120),
      ]);
      if (snapRes.error) throw snapRes.error;

      const data = snapRes.data;
      const cList = (data?.cockpit_tenants as CockpitTenantRow[]) || [];
      const tList = (data?.slot_and_upgrade_tickets as SupportTicketRow[]) || [];
      const aList = (data?.addon_orders as AddonOrderRow[]) || [];
      const fList = (data?.foerder_tenants as FoerderBeraterRow[]) || [];
      const eList = (data?.foerder_case_events as FoerderCaseEventRow[]) || [];
      const accList = !accRes.error && Array.isArray(accRes.data) ? (accRes.data as DemoAccessRequestRow[]) : [];

      setAccessRequests(accList);
      setCockpitTenants(cList);
      setTickets(tList);
      setAddonOrders(aList);
      setFoerderTenants(fList);
      setFoerderEvents(eList);

      // Offenen Zugangs-Anfragen direkt ein vorgeschlagenes Passwort vorlegen
      setPasswordMap((prev) => {
        const next = { ...prev };
        for (const r of accList) {
          if (r.status === 'pending' && !next[r.id]) {
            next[r.id] = generateSecurePassword();
          }
        }
        return next;
      });

      const nextTierDrafts: Record<string, { tier: string; promo: boolean }> = {};
      for (const c of cList) {
        const normalizedTier = c.tier_id === 'enterprise_byok' ? 'enterprise' : (c.tier_id || 'demo');
        nextTierDrafts[c.user_id] = {
          tier: normalizedTier,
          promo: Boolean(c.promo_50pct_active),
        };
      }
      setTierDrafts(nextTierDrafts);

      const nextFoerderDrafts: Record<string, Partial<FoerderBeraterRow>> = {};
      for (const f of fList) {
        nextFoerderDrafts[f.id] = {
          plan_tier: f.plan_tier,
          license_status: f.license_status,
          included_seats: f.included_seats,
          extra_seats: f.extra_seats,
          included_cases: f.included_cases,
          extra_case_credits: f.extra_case_credits,
          base_monthly_eur: f.base_monthly_eur,
          price_per_case_eur: f.price_per_case_eur,
        };
      }
      setFoerderDrafts(nextFoerderDrafts);
    } catch (err: unknown) {
      setErrorMsg(
        getErrText(
          err,
          'SaaS-Steuerungsdaten konnten nicht geladen werden (bitte SQL-Migration 4.D1 prüfen).'
        )
      );
    } finally {
      setLoading(false);
    }
  }, [isHqWorkspace]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  if (!isHqWorkspace) {
    return (
      <div className="fade-in sc-wrap">
        <style>{saasStyles}</style>
        <h2 style={{ margin: 0, color: 'var(--mgmt-orange, #C2410C)' }}>
          Nur im SONAR HQ-Workspace verfügbar
        </h2>
        <p style={{ color: 'var(--mgmt-muted, #475569)', marginTop: '0.75rem' }}>
          Die globale SaaS-Mandanten-, Zugangs-, Slot- und Zusatzpaket-Steuerung ist exklusiv für die HQ-Owner
          freigeschaltet.
        </p>
      </div>
    );
  }

  // --- ZUGANGS-FREISCHALTUNG: AUTH-USER ANLEGEN / PASSWORT SETZEN + OPTIONAL MAIL ---
  const provisionCockpitUser = async ({
    email,
    password,
    name,
    firma,
    requestRowId = null,
    sendMail = true,
  }: {
    email: string;
    password: string;
    name?: string | null;
    firma?: string | null;
    requestRowId?: string | null;
    sendMail?: boolean;
  }) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '').trim();
    const cleanName = String(name || '').trim();
    const cleanFirma = String(firma || '').trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Bitte eine gültige E-Mail-Adresse angeben.');
    }
    if (cleanPassword.length < 6) {
      throw new Error('Das Passwort muss mindestens 6 Zeichen lang sein.');
    }

    const { data: provRes, error: provErr } = await supabase.functions.invoke('sonar-send-email', {
      body: {
        action: 'admin_provision_user',
        targetEmail: cleanEmail,
        targetPassword: cleanPassword,
        userName: cleanName,
        userFirma: cleanFirma,
      },
    });
    if (provErr || provRes?.error) {
      throw new Error(provErr?.message || provRes?.error || 'Benutzer-Einrichtung in Supabase Auth fehlgeschlagen.');
    }

    const nowIso = new Date().toISOString();

    if (requestRowId) {
      const { error: dbErr } = await supabase
        .from('demo_access_requests')
        .update({ status: 'approved', approved_at: nowIso, rejected_at: null })
        .eq('id', requestRowId);
      if (dbErr) throw dbErr;
    } else {
      const existingReq = accessRequests.find(
        (r) => String(r.email || '').trim().toLowerCase() === cleanEmail
      );
      if (existingReq) {
        await supabase
          .from('demo_access_requests')
          .update({
            status: 'approved',
            name: cleanName || existingReq.name || null,
            firma: cleanFirma || existingReq.firma || null,
            approved_at: nowIso,
            rejected_at: null,
          })
          .eq('id', existingReq.id);
      } else {
        await supabase.from('demo_access_requests').insert([
          {
            email: cleanEmail,
            name: cleanName || null,
            firma: cleanFirma || null,
            status: 'approved',
            approved_at: nowIso,
            created_at: nowIso,
          },
        ]);
      }
    }

    // Willkommens-Nachricht im Support-Verlauf hinterlegen (falls noch nicht vorhanden)
    const { data: existingWelcome } = await supabase
      .from('support_tickets')
      .select('id')
      .eq('ticket_type', 'access_request')
      .ilike('user_email', cleanEmail)
      .limit(1);

    if (!existingWelcome || existingWelcome.length === 0) {
      await supabase.from('support_tickets').insert([
        {
          user_id: provRes?.userId || null,
          user_email: cleanEmail,
          user_name: cleanName || null,
          user_firma: cleanFirma || null,
          organ: 'cockpit',
          sla_class: 'P4',
          ticket_type: 'access_request',
          subject: 'Zugangs-Freischaltung & Willkommen im SONAR Cockpit',
          status: 'answered',
          messages: [
            {
              id: `msg_${Date.now()}`,
              sender: 'admin',
              sender_name: ACCESS_MAIL_OPERATOR.supportSenderName,
              text: `Herzlich willkommen im SMART SONAR COCKPIT! Ihr Zugang (${cleanEmail}) wurde erfolgreich eingerichtet. Falls Sie Fragen haben oder Unterstützung wünschen, können Sie uns jederzeit direkt über den Support-Bereich schreiben.`,
              created_at: nowIso,
            },
          ],
          unread_by_owner: false,
          unread_by_user: true,
          created_at: nowIso,
          updated_at: nowIso,
        },
      ]);
    }

    let mailWarning: string | null = null;
    if (sendMail) {
      const salutation = cleanName ? `Guten Tag ${cleanName},` : 'Guten Tag,';
      const mailText = [
        salutation,
        '',
        'Ihr persönlicher Zugang für das KI-gestützte Unternehmens-, Dokumenten- & Compliance-System SMART SONAR COCKPIT ist ab sofort aktiv.',
        '',
        'IHRE PERSÖNLICHEN ZUGANGSDATEN (REITER „MANDANTEN-LOGIN“):',
        `• Cockpit-Link: ${COCKPIT_LOGIN_URL}`,
        `• E-Mail-Adresse: ${cleanEmail}`,
        `• Passwort: ${cleanPassword}`,
        '',
        'SO MELDEN SIE SICH AN:',
        `1. Öffnen Sie das Cockpit unter: ${COCKPIT_LOGIN_URL}`,
        '2. Bleiben Sie im ersten Reiter „Mandanten-Login“.',
        '3. Geben Sie Ihre E-Mail-Adresse und Ihr oben stehendes Passwort ein und klicken Sie auf „Im Cockpit anmelden“.',
        '',
        'Für Rückfragen steht Ihnen direkt oben rechts im Cockpit jederzeit der Button „Support“ zur Verfügung.',
        '',
        'Mit freundlichen Grüßen',
        ACCESS_MAIL_OPERATOR.supportMailSignOffName,
        ACCESS_MAIL_OPERATOR.supportMailSignOffCompany,
      ].join('\n');

      const mailHtml = `
        <div style="font-family: system-ui, -apple-system, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #0f172a; max-width: 620px;">
          <p>${escapeHtml(salutation)}</p>
          <p>Ihr persönlicher Zugang für unser KI-gestütztes Unternehmens-, Dokumenten- &amp; Compliance-System <strong>SMART SONAR COCKPIT</strong> ist ab sofort eingerichtet!</p>
          <div style="padding: 14px 18px; background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #0F3D6E; border-radius: 8px; margin: 16px 0;">
            <div style="font-weight: bold; color: #0f172a; margin-bottom: 8px;">Ihre Anmeldedaten (Reiter „Mandanten-Login“):</div>
            <div><strong>E-Mail-Adresse:</strong> ${escapeHtml(cleanEmail)}</div>
            <div style="margin-top: 4px;"><strong>Passwort:</strong> <code style="background: #e2e8f0; padding: 2px 7px; border-radius: 4px; font-size: 14px; font-weight: bold; color: #0f172a;">${escapeHtml(cleanPassword)}</code></div>
          </div>
          <p><strong>So melden Sie sich direkt an:</strong></p>
          <ol style="padding-left: 20px;">
            <li style="margin-bottom: 6px;">Öffnen Sie das SONAR Cockpit über den untenstehenden Button.</li>
            <li style="margin-bottom: 6px;">Nutzen Sie direkt den voreingestellten Reiter <strong>„Mandanten-Login“</strong>.</li>
            <li>Geben Sie Ihre E-Mail-Adresse und das oben genannte Passwort ein.</li>
          </ol>
          <p style="margin: 22px 0;">
            <a href="${COCKPIT_LOGIN_URL}" style="display: inline-block; background: #0F3D6E; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 22px; border-radius: 8px;">
              Jetzt im SONAR Cockpit anmelden
            </a>
          </p>
          <p style="font-size: 12.5px; color: #475569;">
            Bei Fragen erreichen Sie uns jederzeit direkt im Cockpit über den Button <strong>„Support“</strong> oben rechts.
          </p>
          <p>Mit freundlichen Grüßen<br/><strong>${escapeHtml(ACCESS_MAIL_OPERATOR.supportMailSignOffName)}</strong><br/>${escapeHtml(ACCESS_MAIL_OPERATOR.supportMailSignOffCompany)}</p>
        </div>
      `;

      const { data: mailRes, error: mailErr } = await supabase.functions.invoke('sonar-send-email', {
        body: {
          to: cleanEmail,
          subject: 'Ihre Zugangsdaten für das SMART SONAR COCKPIT',
          text: mailText,
          html: mailHtml,
          isOwnerAccount: false,
          isFullAccessAccount: true,
          userLoginEmail: ACCESS_MAIL_OPERATOR.contactEmail,
          unsereFirma: ACCESS_MAIL_OPERATOR.supportMailSignOffCompany,
          mandantProfil: {
            firmenname: ACCESS_MAIL_OPERATOR.supportMailSignOffCompany,
            email: ACCESS_MAIL_OPERATOR.contactEmail,
          },
          skipPdfAttachment: true,
          skipOwnerCc: true,
        },
      });

      if (mailErr || mailRes?.error) {
        mailWarning = String(mailErr?.message || mailRes?.error || 'E-Mail-Versand fehlgeschlagen');
      }
    }

    await supabase.from('management_audit_log').insert([
      {
        workspace_id: HQ_WORKSPACE_ID,
        actor_id: actorId,
        actor_email: actorEmail || null,
        actor_name: actorName || null,
        domain: 'saas',
        action: 'provision_cockpit_access',
        entity_type: 'demo_access_requests',
        entity_id: requestRowId || cleanEmail,
        summary: `Cockpit-Zugang für ${cleanEmail} eingerichtet/aktualisiert (Mail: ${sendMail ? 'ja' : 'nein'}).`,
      },
    ]);

    return { mode: String(provRes?.mode || 'created'), mailWarning };
  };

  const handleApproveAccess = async (req: DemoAccessRequestRow, sendMail: boolean) => {
    const chosenPwd = (passwordMap[req.id] || '').trim();
    if (chosenPwd.length < 6) {
      setErrorMsg('Bitte ein Passwort mit mindestens 6 Zeichen angeben (oder auf „Neu“ klicken).');
      return;
    }
    setBusyKey(`acc:${req.id}`);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const { mode, mailWarning } = await provisionCockpitUser({
        email: req.email,
        password: chosenPwd,
        name: req.name,
        firma: req.firma,
        requestRowId: req.id,
        sendMail,
      });
      const label = mode === 'updated' ? 'Passwort aktualisiert' : 'Zugang angelegt';
      setFeedbackMsg(
        !sendMail
          ? `${label} für ${req.email} (ohne E-Mail-Versand).`
          : mailWarning
          ? `${label} für ${req.email} (E-Mail-Hinweis: ${mailWarning}).`
          : `${label} für ${req.email} & Zugangsdaten per E-Mail gesendet.`
      );
      setPasswordMap((prev) => ({ ...prev, [req.id]: '' }));
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Zugangs-Freischaltung fehlgeschlagen.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleDirectCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusyKey('acc:direct');
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const cleanMail = directEmail.trim().toLowerCase();
      const { mode, mailWarning } = await provisionCockpitUser({
        email: cleanMail,
        password: directPassword.trim(),
        name: directName.trim(),
        firma: directFirma.trim(),
        requestRowId: null,
        sendMail: directSendMail,
      });
      const label = mode === 'updated' ? 'Passwort aktualisiert' : 'Konto erstellt';
      setFeedbackMsg(
        !directSendMail
          ? `${label}: ${cleanMail} kann sich sofort auf cockpit.sonar-hub.de anmelden.`
          : mailWarning
          ? `${label} für ${cleanMail} (E-Mail-Hinweis: ${mailWarning}).`
          : `${label} & Zugangsdaten per E-Mail an ${cleanMail} gesendet.`
      );
      setDirectEmail('');
      setDirectName('');
      setDirectFirma('');
      setDirectPassword(generateSecurePassword());
      setShowDirectCreate(false);
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Direkt-Anlage fehlgeschlagen.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleRejectOrRevokeAccess = async (req: DemoAccessRequestRow, isRevoke: boolean) => {
    const msg = isRevoke
      ? `Zugang für "${req.email}" sofort sperren (inkl. Login-Sperre in Supabase Auth)?`
      : `Zugangs-Anfrage von "${req.email}" ablehnen?`;
    if (!window.confirm(msg)) return;

    setBusyKey(`acc:${req.id}`);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      if (isRevoke) {
        const { data: banRes, error: banErr } = await supabase.functions.invoke('sonar-send-email', {
          body: { action: 'admin_ban_user', targetEmail: req.email },
        });
        if (banErr || banRes?.error) {
          throw new Error(banErr?.message || banRes?.error || 'Auth-Sperre fehlgeschlagen.');
        }
      }
      const { error } = await supabase
        .from('demo_access_requests')
        .update({ status: 'rejected', rejected_at: new Date().toISOString() })
        .eq('id', req.id);
      if (error) throw error;

      setFeedbackMsg(
        isRevoke ? `Zugang & Login für ${req.email} gesperrt.` : `Anfrage von ${req.email} abgelehnt.`
      );
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Sperren/Ablehnen fehlgeschlagen.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteAccessEntry = async (req: DemoAccessRequestRow) => {
    if (!window.confirm(`Eintrag "${req.email}" aus der Zugangsliste entfernen?`)) return;
    setBusyKey(`acc:${req.id}`);
    setErrorMsg(null);
    try {
      const { error } = await supabase.from('demo_access_requests').delete().eq('id', req.id);
      if (error) throw error;
      setFeedbackMsg(`Eintrag ${req.email} aus der Zugangsliste entfernt.`);
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Eintrag konnte nicht entfernt werden.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleSwitchCockpitTariff = async (row: CockpitTenantRow) => {
    const draft = tierDrafts[row.user_id] || {
      tier: row.tier_id,
      promo: row.promo_50pct_active,
    };
    setBusyKey(`tier:${row.user_id}`);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const { error } = await supabase.rpc('hq_switch_cockpit_tariff', {
        p_user_id: row.user_id,
        p_new_tier: draft.tier,
        p_promo_50pct: draft.promo,
      });
      if (error) throw error;
      setFeedbackMsg(
        `Tarif für "${row.company_name || row.account_email}" auf ${draft.tier.toUpperCase()} umgestellt.`
      );
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Tarifwechsel fehlgeschlagen.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleAdjustSlots = async (
    userId: string | null,
    label: string,
    delta: number,
    resolveTicketId?: string
  ) => {
    if (!userId) {
      setErrorMsg('Diesem Ticket ist noch keine user_id in tenant_quotas zugeordnet.');
      return;
    }
    setBusyKey(resolveTicketId ? `ticket:${resolveTicketId}` : `slot:${userId}`);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const { error } = await supabase.rpc('hq_adjust_company_slots', {
        p_user_id: userId,
        p_delta: delta,
        p_resolve_ticket_id: resolveTicketId || null,
      });
      if (error) throw error;
      setFeedbackMsg(
        resolveTicketId
          ? `+1 Firmen-Slot für "${label}" freigeschaltet und Support-Ticket geschlossen.`
          : `Firmen-Slots für "${label}" um ${delta > 0 ? `+${delta}` : delta} angepasst.`
      );
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Firmen-Slot-Anpassung fehlgeschlagen.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleCloseTicketOnly = async (ticket: SupportTicketRow) => {
    setBusyKey(`close:${ticket.id}`);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from('support_tickets')
        .update({
          status: 'resolved',
          unread_by_owner: false,
          unread_by_user: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', ticket.id);
      if (error) throw error;
      setFeedbackMsg(`Ticket "${ticket.subject}" als erledigt markiert.`);
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Ticket konnte nicht geschlossen werden.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleInvoiceAddonOrder = async (order: AddonOrderRow, createBillingDoc: boolean) => {
    setBusyKey(`addon:${order.id}`);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const { data, error } = await supabase.rpc('hq_mark_addon_order_invoiced', {
        p_order_id: order.id,
        p_create_billing_doc: createBillingDoc,
      });
      if (error) throw error;
      const invNr = data?.rechnungs_nummer ? ` (Beleg ${data.rechnungs_nummer})` : '';
      setFeedbackMsg(
        `Zusatzpaket für ${order.user_email || order.user_id} auf "invoiced" gesetzt${invNr}.`
      );
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Zusatzpaket-Abrechnung fehlgeschlagen.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveFoerderTenant = async (row: FoerderBeraterRow) => {
    const d = foerderDrafts[row.id] || {};
    setBusyKey(`ft:${row.id}`);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const { error } = await supabase.rpc('hq_update_foerder_berater_license', {
        p_tenant_id: row.id,
        p_plan_tier: d.plan_tier ?? row.plan_tier,
        p_license_status: d.license_status ?? row.license_status,
        p_included_seats: Number(d.included_seats ?? row.included_seats),
        p_extra_seats: Number(d.extra_seats ?? row.extra_seats),
        p_included_cases: Number(d.included_cases ?? row.included_cases),
        p_extra_case_credits: Number(d.extra_case_credits ?? row.extra_case_credits),
        p_base_monthly_eur: Number(d.base_monthly_eur ?? row.base_monthly_eur),
        p_price_per_case_eur: Number(d.price_per_case_eur ?? row.price_per_case_eur),
      });
      if (error) throw error;
      setFeedbackMsg(`Lizenz- & Seat-Parameter für "${row.kanzlei_name}" gespeichert.`);
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Speichern der Berater-Lizenz fehlgeschlagen.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleBillFoerderCaseEvent = async (ev: FoerderCaseEventRow, createBillingDoc: boolean) => {
    setBusyKey(`ev:${ev.id}`);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const { data, error } = await supabase.rpc('hq_mark_foerder_case_event_billed', {
        p_event_id: ev.id,
        p_create_billing_doc: createBillingDoc,
      });
      if (error) throw error;
      const invNr = data?.rechnungs_nummer ? ` (Beleg ${data.rechnungs_nummer})` : '';
      setFeedbackMsg(`Förderfall-Gebühr für "${ev.kanzlei_name}" abgerechnet${invNr}.`);
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrText(err, 'Fall-Abrechnung fehlgeschlagen.'));
    } finally {
      setBusyKey(null);
    }
  };

  // --- KENNZAHLEN ---
  const pendingAccessList = accessRequests.filter((r) => r.status === 'pending');
  const processedAccessList = accessRequests.filter((r) => r.status !== 'pending');
  const paidCockpitCount = cockpitTenants.filter(
    (c) =>
      !c.is_unlimited &&
      ['bronze', 'silber', 'gold', 'enterprise', 'enterprise_byok'].includes(c.tier_id)
  ).length;
  const openSlotTicketCount = tickets.filter(
    (t) =>
      t.subject.toUpperCase().includes('SLOT') ||
      t.ticket_type.toLowerCase().includes('slot') ||
      t.ticket_type.toLowerCase().includes('quota')
  ).length;
  const pendingAddonOrders = addonOrders.filter((a) => a.billing_status === 'credited_pending_invoice');
  const pendingAddonEur = pendingAddonOrders.reduce((s, a) => s + Number(a.price_eur_net || 0), 0);
  const externalFoerderCount = foerderTenants.filter((f) => f.id !== PATIENT_ZERO_TENANT_ID).length;

  const filteredCockpit = cockpitTenants.filter((c) => {
    if (tierFilter === 'grace_active') {
      const anyGrace =
        c.grace_buffer_unlocked ||
        c.warroom_grace_unlocked ||
        c.scan_grace_unlocked ||
        c.fax_pages_grace_unlocked;
      if (!anyGrace) return false;
    } else if (tierFilter === 'enterprise') {
      if (c.tier_id !== 'enterprise' && c.tier_id !== 'enterprise_byok') return false;
    } else if (tierFilter !== 'all' && c.tier_id !== tierFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!`${c.account_email} ${c.company_name || ''} ${c.contact_person || ''}`.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const filteredAddons = addonOrders.filter((a) =>
    addonFilter === 'all' ? true : a.billing_status === addonFilter
  );

  return (
    <div className="fade-in sc-wrap">
      <style>{saasStyles}</style>

      <div className="sc-between">
        <div>
          <h2 style={{ margin: 0, color: 'var(--mgmt-blue, #0F3D6E)', fontSize: '1.5rem', fontWeight: 700 }}>
            SaaS-Mandanten, Zugänge, Firmen-Slots &amp; Zusatzpakete
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)' }}>
            Flügel A · Zugangs-Freischaltungen, Tarife &amp; Abrechnung (Setup 3.500 € · +500 € Zusatzfirma · +50 €/Mon. Extra-Zugang · ZUGFeRD EN16931)
          </span>
        </div>
        <button type="button" className="sc-btn" onClick={loadSnapshot}>
          Live-Daten aktualisieren
        </button>
      </div>

      {/* KPIs */}
      <div className="sc-kpis" style={{ marginTop: '1.2rem' }}>
        <div
          className={`sc-kpi ${pendingAccessList.length > 0 ? 'sc-kpi-alert' : ''}`}
          style={{ cursor: 'pointer' }}
          onClick={() => setSubTab('access')}
          title="Zu den Zugangs-Freischaltungen & Passwort-Vergaben wechseln"
        >
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Zugangs-Anfragen (Offen)
          </div>
          <div
            style={{
              fontSize: '1.45rem',
              fontWeight: 800,
              color: pendingAccessList.length > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
              marginTop: '0.2rem',
            }}
          >
            {pendingAccessList.length} ({accessRequests.length} ges.)
          </div>
        </div>
        <div className="sc-kpi">
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Cockpit-Mandanten (Aktiv / Gesamt)
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.2rem' }}>
            {paidCockpitCount} / {cockpitTenants.length}
          </div>
        </div>
        <div className={`sc-kpi ${openSlotTicketCount > 0 ? 'sc-kpi-alert' : ''}`}>
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Offene Slot- &amp; Upgrade-Tickets
          </div>
          <div
            style={{
              fontSize: '1.45rem',
              fontWeight: 800,
              color: openSlotTicketCount > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
              marginTop: '0.2rem',
            }}
          >
            {tickets.length} ({openSlotTicketCount} Slot)
          </div>
        </div>
        <div className={`sc-kpi ${pendingAddonOrders.length > 0 ? 'sc-kpi-alert' : ''}`}>
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Offene Zusatzpakete (netto)
          </div>
          <div
            style={{
              fontSize: '1.45rem',
              fontWeight: 800,
              color: pendingAddonOrders.length > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
              marginTop: '0.2rem',
            }}
          >
            {formatEur(pendingAddonEur)} € ({pendingAddonOrders.length})
          </div>
        </div>
        <div className="sc-kpi">
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Externe Förderberater-SaaS
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.2rem' }}>
            {externalFoerderCount} (+ Patient 0)
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="sc-tabs">
        <button
          type="button"
          className={`sc-tab ${
            subTab === 'access' ? 'sc-tab-active' : pendingAccessList.length > 0 ? 'sc-tab-alert' : ''
          }`}
          onClick={() => setSubTab('access')}
        >
          Zugangs-Freischaltungen{pendingAccessList.length > 0 ? ` (${pendingAccessList.length} offen)` : ` (${accessRequests.length})`}
        </button>
        <button
          type="button"
          className={`sc-tab ${subTab === 'cockpit' ? 'sc-tab-active' : ''}`}
          onClick={() => setSubTab('cockpit')}
        >
          Cockpit-Tarife &amp; Firmen-Slots ({cockpitTenants.length})
        </button>
        <button
          type="button"
          className={`sc-tab ${subTab === 'tickets' ? 'sc-tab-active' : ''}`}
          onClick={() => setSubTab('tickets')}
        >
          Slot- &amp; Upgrade-Anfragen ({tickets.length})
        </button>
        <button
          type="button"
          className={`sc-tab ${subTab === 'addons' ? 'sc-tab-active' : ''}`}
          onClick={() => setSubTab('addons')}
        >
          Zusatzpakete 40€/20€/15€ ({pendingAddonOrders.length} offen)
        </button>
        <button
          type="button"
          className={`sc-tab ${subTab === 'foerder' ? 'sc-tab-active' : ''}`}
          onClick={() => setSubTab('foerder')}
        >
          Förderberater-SaaS ({foerderTenants.length})
        </button>
      </div>

      {feedbackMsg && (
        <div
          style={{
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            background: 'var(--mgmt-blue-soft, #EBF4FC)',
            border: '1px solid var(--mgmt-blue, #0F3D6E)',
            color: 'var(--mgmt-blue, #0F3D6E)',
            fontSize: '0.86rem',
            fontWeight: 600,
          }}
        >
          {feedbackMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          style={{
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            background: 'var(--mgmt-orange-soft, #FFF7ED)',
            border: '1px solid var(--mgmt-orange, #C2410C)',
            color: 'var(--mgmt-orange, #C2410C)',
            fontSize: '0.86rem',
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--mgmt-muted, #475569)' }}>
          Lade SaaS-Mandanten, Zugänge &amp; Kontingente...
        </div>
      ) : subTab === 'access' ? (
        /* TAB 0: ZUGANGS-FREISCHALTUNGEN & PASSWORT-VERGABE (UMGEZOGEN AUS SONAR_COCKPIT) */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="sc-between">
            <div style={{ fontSize: '0.84rem', color: 'var(--mgmt-muted, #475569)' }}>
              {pendingAccessList.length > 0
                ? `${pendingAccessList.length} offene Zugangs-Anfrage(n) warten auf Passwort-Freigabe für cockpit.sonar-hub.de.`
                : 'Aktuell warten keine neuen E-Mail-Adressen auf Freischaltung.'}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={showDirectCreate ? 'sc-btn' : 'sc-btn sc-btn-pri'}
                onClick={() => setShowDirectCreate((v) => !v)}
              >
                {showDirectCreate ? 'Direkt-Anlage schließen' : '+ Zugang direkt mit Passwort anlegen'}
              </button>
              {processedAccessList.length > 0 && (
                <button
                  type="button"
                  className="sc-btn"
                  onClick={() => setShowAccessHistory((v) => !v)}
                >
                  {showAccessHistory
                    ? 'Bearbeitete Zugänge ausblenden'
                    : `Freigegebene / gesperrte Zugänge (${processedAccessList.length})`}
                </button>
              )}
            </div>
          </div>

          {showDirectCreate && (
            <form
              onSubmit={handleDirectCreateSubmit}
              className="sc-card"
              style={{ borderLeft: '4px solid var(--mgmt-blue, #0F3D6E)' }}
            >
              <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)', fontSize: '0.94rem' }}>
                Neuen Mandanten- / Partner-Zugang direkt einrichten (cockpit.sonar-hub.de)
              </strong>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '0.65rem' }}>
                <input
                  type="email"
                  required
                  className="sc-in"
                  style={{ background: 'var(--mgmt-surface, #FDFCF9)' }}
                  placeholder="E-Mail-Adresse*"
                  value={directEmail}
                  onChange={(e) => setDirectEmail(e.target.value)}
                />
                <input
                  type="text"
                  className="sc-in"
                  style={{ background: 'var(--mgmt-surface, #FDFCF9)' }}
                  placeholder="Name (optional)"
                  value={directName}
                  onChange={(e) => setDirectName(e.target.value)}
                />
                <input
                  type="text"
                  className="sc-in"
                  style={{ background: 'var(--mgmt-surface, #FDFCF9)' }}
                  placeholder="Firma / Kanzlei (optional)"
                  value={directFirma}
                  onChange={(e) => setDirectFirma(e.target.value)}
                />
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <input
                    type="text"
                    required
                    className="sc-in"
                    style={{
                      flex: 1,
                      background: 'var(--mgmt-surface, #FDFCF9)',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontWeight: 700,
                    }}
                    value={directPassword}
                    onChange={(e) => setDirectPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="sc-btn"
                    onClick={() => setDirectPassword(generateSecurePassword())}
                  >
                    Neu
                  </button>
                </div>
              </div>
              <div className="sc-between">
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontSize: '0.82rem',
                    color: 'var(--mgmt-text, #121722)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={directSendMail}
                    onChange={(e) => setDirectSendMail(e.target.checked)}
                  />
                  <span>Zugangsdaten (E-Mail + Passwort) sofort per E-Mail zusenden</span>
                </label>
                <button type="submit" disabled={busyKey === 'acc:direct'} className="sc-btn sc-btn-pri">
                  {busyKey === 'acc:direct'
                    ? 'Richtet ein...'
                    : directSendMail
                    ? 'Zugang aktivieren & E-Mail senden'
                    : 'Zugang aktivieren (ohne Mail)'}
                </button>
              </div>
            </form>
          )}

          {pendingAccessList.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {pendingAccessList.map((req) => {
                const isBusy = busyKey === `acc:${req.id}`;
                const itemPwd = passwordMap[req.id] ?? '';
                return (
                  <div
                    key={req.id}
                    className="sc-card"
                    style={{ borderLeft: '4px solid var(--mgmt-orange, #C2410C)' }}
                  >
                    <div className="sc-between">
                      <div>
                        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className="sc-badge sc-badge-alert">OFFEN</span>
                          <strong style={{ fontSize: '0.96rem', color: 'var(--mgmt-text, #121722)' }}>
                            {req.name || 'Ohne Namensangabe'}
                            {req.firma ? ` (${req.firma})` : ''}
                          </strong>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-blue, #0F3D6E)', fontWeight: 700, marginTop: '0.2rem' }}>
                          {req.email}
                          {req.telefon ? ` · Tel: ${req.telefon}` : ''}
                          {req.webseite ? ` · ${req.webseite}` : ''}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.15rem' }}>
                          Angefragt am {new Date(req.created_at).toLocaleString('de-DE')}
                        </div>
                      </div>
                    </div>

                    <div className="sc-between" style={{ paddingTop: '0.6rem', borderTop: '1px solid var(--mgmt-border, #D6DCE5)' }}>
                      <div style={{ display: 'flex', gap: '0.4rem', flex: '1 1 240px', maxWidth: '340px' }}>
                        <input
                          type="text"
                          className="sc-in"
                          style={{
                            flex: 1,
                            background: 'var(--mgmt-surface, #FDFCF9)',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontWeight: 700,
                          }}
                          placeholder="Passwort festlegen..."
                          value={itemPwd}
                          onChange={(e) => setPasswordMap((p) => ({ ...p, [req.id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          className="sc-btn"
                          onClick={() => setPasswordMap((p) => ({ ...p, [req.id]: generateSecurePassword() }))}
                        >
                          Neu
                        </button>
                      </div>
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          disabled={isBusy}
                          className="sc-btn sc-btn-pri"
                          onClick={() => handleApproveAccess(req, true)}
                        >
                          {isBusy ? 'Richtet ein...' : 'Konto anlegen & Passwort senden'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          className="sc-btn"
                          onClick={() => handleApproveAccess(req, false)}
                        >
                          Nur Passwort setzen
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          className="sc-chip sc-chip-alert"
                          onClick={() => handleRejectOrRevokeAccess(req, false)}
                        >
                          Ablehnen
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {(showAccessHistory || pendingAccessList.length === 0) && processedAccessList.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <strong style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase' }}>
                Bereits eingerichtete / bearbeitete Zugänge ({processedAccessList.length})
              </strong>
              {processedAccessList.map((item) => {
                const isApproved = item.status === 'approved';
                const isBusy = busyKey === `acc:${item.id}`;
                const itemPwd = passwordMap[item.id] ?? '';
                return (
                  <div
                    key={item.id}
                    className="sc-card"
                    style={{
                      padding: '0.85rem 1.05rem',
                      borderLeft: `4px solid ${isApproved ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)'}`,
                    }}
                  >
                    <div className="sc-between">
                      <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className={`sc-badge ${isApproved ? '' : 'sc-badge-alert'}`}>
                          {isApproved ? 'FREIGEGEBEN' : 'GESPERRT'}
                        </span>
                        <strong>{item.email}</strong>
                        {(item.name || item.firma) && (
                          <span style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)' }}>
                            ({[item.name, item.firma].filter(Boolean).join(' · ')})
                          </span>
                        )}
                        {item.disclaimer_accepted_at && (
                          <span className="sc-badge">Bedingungen bestätigt</span>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {isApproved && (
                          <button
                            type="button"
                            disabled={isBusy}
                            className="sc-chip sc-chip-alert"
                            onClick={() => handleRejectOrRevokeAccess(item, true)}
                          >
                            Zugang sperren
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          className="sc-chip"
                          onClick={() => handleDeleteAccessEntry(item)}
                        >
                          Entfernen
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        type="text"
                        className="sc-in"
                        style={{
                          flex: '1 1 200px',
                          maxWidth: '270px',
                          background: 'var(--mgmt-surface, #FDFCF9)',
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          fontSize: '0.8rem',
                        }}
                        placeholder="Neues Passwort setzen..."
                        value={itemPwd}
                        onChange={(e) => setPasswordMap((p) => ({ ...p, [item.id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        className="sc-chip"
                        onClick={() => setPasswordMap((p) => ({ ...p, [item.id]: generateSecurePassword() }))}
                      >
                        Neu
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="sc-chip sc-chip-pri"
                        onClick={() => handleApproveAccess(item, true)}
                      >
                        {isApproved ? 'Passwort setzen & senden' : 'Wieder freigeben & senden'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="sc-chip"
                        onClick={() => handleApproveAccess(item, false)}
                      >
                        Nur speichern
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : subTab === 'cockpit' ? (
        /* TAB 1: COCKPIT-MANDANTEN, TARIFSCHALTUNG & FIRMEN-SLOTS */
        <>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.1rem' }}>
            <input
              type="search"
              className="sc-in"
              style={{ flex: 1, minWidth: '220px' }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="E-Mail, Firma oder Ansprechpartner suchen..."
            />
            <select className="sc-in" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
              <option value="all">Alle Tarife</option>
              <option value="demo">Nur Demo</option>
              <option value="bronze">Bronze (1 Zugang / 1 Firma)</option>
              <option value="silber">Silber (bis 3 Zugänge / 3 Firmen)</option>
              <option value="gold">Gold (bis 10 Zugänge / 10 Firmen)</option>
              <option value="enterprise">Enterprise / BYOK (ab 24.000 €)</option>
              <option value="grace_active">Aktiver 0-€-Kulanzpuffer</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {filteredCockpit.map((c) => {
              const isOwnerProtected =
                c.is_unlimited || PROTECTED_OWNER_EMAILS.has(String(c.account_email || '').toLowerCase());
              const tierInfo = TIER_LABELS[c.tier_id] || {
                label: String(c.tier_id || 'demo').toUpperCase(),
                priceHint: '',
              };
              const totalCompanyLimit = Number(c.max_companies || 1) + Number(c.extra_company_slots || 0);
              const anyGrace =
                c.grace_buffer_unlocked ||
                c.warroom_grace_unlocked ||
                c.scan_grace_unlocked ||
                c.fax_pages_grace_unlocked;
              const draft = tierDrafts[c.user_id] || {
                tier: c.tier_id === 'enterprise_byok' ? 'enterprise' : (c.tier_id || 'demo'),
                promo: Boolean(c.promo_50pct_active),
              };

              return (
                <div
                  key={c.user_id}
                  className="sc-card"
                  style={{
                    borderLeft: `4px solid ${
                      anyGrace ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)'
                    }`,
                  }}
                >
                  <div className="sc-between">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1.02rem', color: 'var(--mgmt-text, #121722)' }}>
                          {c.company_name || c.account_email}
                        </strong>
                        <span className="sc-badge">
                          {isOwnerProtected ? 'HQ OWNER (UNLIMITIERT)' : tierInfo.label}
                        </span>
                        {c.promo_50pct_active && (
                          <span className="sc-badge">-50% Rabatt (12M Bindung)</span>
                        )}
                        {anyGrace && (
                          <span className="sc-badge sc-badge-alert">0-€-Kulanzpuffer aktiv</span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.2rem' }}>
                        {c.account_email}
                        {c.contact_person ? ` · Kontakt: ${c.contact_person}` : ''}
                        {c.phone ? ` · Tel: ${c.phone}` : ''}
                      </div>
                    </div>

                    {/* 1-Klick-Tarifschaltung (gesperrt für unlimitierte HQ-Owner) */}
                    {!isOwnerProtected && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <select
                          aria-label="Ziel-Tarif wählen"
                          className="sc-in"
                          style={{ background: 'var(--mgmt-surface, #FDFCF9)' }}
                          value={draft.tier}
                          onChange={(e) =>
                            setTierDrafts((prev) => ({
                              ...prev,
                              [c.user_id]: { ...draft, tier: e.target.value },
                            }))
                          }
                        >
                          <option value="demo">Demo (Test)</option>
                          <option value="bronze">Bronze (250 € · 1 Zugang)</option>
                          <option value="silber">Silber (450 € · bis 3 Zugänge)</option>
                          <option value="gold">Gold (750 € · bis 10 Zugänge)</option>
                          <option value="enterprise">Enterprise / BYOK (ab 24.000 €)</option>
                        </select>
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            fontSize: '0.76rem',
                            color: 'var(--mgmt-muted, #475569)',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={draft.promo}
                            onChange={(e) =>
                              setTierDrafts((prev) => ({
                                ...prev,
                                [c.user_id]: { ...draft, promo: e.target.checked },
                              }))
                            }
                          />
                          -50% (12M)
                        </label>
                        <button
                          type="button"
                          disabled={busyKey === `tier:${c.user_id}`}
                          className="sc-btn sc-btn-pri"
                          onClick={() => handleSwitchCockpitTariff(c)}
                        >
                          {busyKey === `tier:${c.user_id}` ? 'Schaltet...' : 'Tarif schalten'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Live-Auslastung: Firmen-Slots + 3 Kontingent-Säulen */}
                  <div className="sc-meters">
                    <div className="sc-meter">
                      <div className="sc-between">
                        <span style={{ color: 'var(--mgmt-muted, #475569)' }}>Firmen-Slots (ohne Privat):</span>
                        <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>
                          {isOwnerProtected ? `${c.used_companies} / ∞` : `${c.used_companies} / ${totalCompanyLimit}`}
                        </strong>
                      </div>
                      <div className="sc-between" style={{ marginTop: '0.4rem' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)' }}>
                          Basis {c.max_companies} + Extra {c.extra_company_slots}
                        </span>
                        {!isOwnerProtected && (
                          <div style={{ display: 'flex', gap: '0.3rem' }}>
                            {c.extra_company_slots > 0 && (
                              <button
                                type="button"
                                className="sc-chip sc-chip-alert"
                                disabled={busyKey === `slot:${c.user_id}`}
                                onClick={() =>
                                  handleAdjustSlots(c.user_id, c.company_name || c.account_email, -1)
                                }
                              >
                                -1
                              </button>
                            )}
                            <button
                              type="button"
                              className="sc-chip sc-chip-pri"
                              disabled={busyKey === `slot:${c.user_id}`}
                              onClick={() =>
                                handleAdjustSlots(c.user_id, c.company_name || c.account_email, 1)
                              }
                            >
                              +1 Slot
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="sc-meter">
                      <div className="sc-between">
                        <span style={{ color: 'var(--mgmt-muted, #475569)' }}>KI-Tiefenläufe:</span>
                        <strong>
                          {isOwnerProtected
                            ? `${c.warroom_used} / ∞`
                            : `${c.warroom_used} / ${c.warroom_limit + c.extra_warroom_credits}`}
                        </strong>
                      </div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          color: c.warroom_grace_unlocked ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-muted, #475569)',
                          marginTop: '0.35rem',
                          fontWeight: c.warroom_grace_unlocked ? 700 : 400,
                        }}
                      >
                        Extra-Credits: +{c.extra_warroom_credits}
                        {c.warroom_grace_unlocked ? ' · Kulanz aktiv' : ''}
                      </div>
                    </div>

                    <div className="sc-meter">
                      <div className="sc-between">
                        <span style={{ color: 'var(--mgmt-muted, #475569)' }}>KI-Scans:</span>
                        <strong>
                          {isOwnerProtected
                            ? `${c.scans_used} / ∞`
                            : `${c.scans_used} / ${c.scan_limit + c.extra_scan_credits}`}
                        </strong>
                      </div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          color: c.scan_grace_unlocked ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-muted, #475569)',
                          marginTop: '0.35rem',
                          fontWeight: c.scan_grace_unlocked ? 700 : 400,
                        }}
                      >
                        Extra-Credits: +{c.extra_scan_credits}
                        {c.scan_grace_unlocked ? ' · Kulanz aktiv' : ''}
                      </div>
                    </div>

                    <div className="sc-meter">
                      <div className="sc-between">
                        <span style={{ color: 'var(--mgmt-muted, #475569)' }}>Fax-Seiten:</span>
                        <strong>
                          {isOwnerProtected
                            ? `${c.fax_pages_used} / ∞`
                            : `${c.fax_pages_used} / ${c.fax_pages_limit + c.extra_fax_pages_credits}`}
                        </strong>
                      </div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          color: c.fax_pages_grace_unlocked ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-muted, #475569)',
                          marginTop: '0.35rem',
                          fontWeight: c.fax_pages_grace_unlocked ? 700 : 400,
                        }}
                      >
                        Extra-Credits: +{c.extra_fax_pages_credits}
                        {c.fax_pages_grace_unlocked ? ' · Kulanz aktiv' : ''}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : subTab === 'tickets' ? (
        /* TAB 2: OFFENE FIRMEN-SLOT- & UPGRADE-ANFRAGEN AUS SUPPORT_TICKETS */
        tickets.length === 0 ? (
          <div
            style={{
              padding: '2.5rem',
              textAlign: 'center',
              color: 'var(--mgmt-muted, #475569)',
              background: 'var(--mgmt-bg, #F4F3EE)',
              border: '1px solid var(--mgmt-border, #D6DCE5)',
              borderRadius: '12px',
            }}
          >
            Aktuell keine offenen Slot- oder Upgrade-Tickets vorhanden.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            {tickets.map((t) => {
              const isSlotRequest =
                t.subject.toUpperCase().includes('FIRMEN-SLOT') ||
                t.subject.toUpperCase().includes('SLOT') ||
                t.ticket_type.toLowerCase().includes('slot');
              return (
                <div
                  key={t.id}
                  className="sc-card"
                  style={{
                    borderLeft: `4px solid ${
                      isSlotRequest ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)'
                    }`,
                  }}
                >
                  <div className="sc-between">
                    <div>
                      <span
                        className={`sc-badge ${isSlotRequest ? 'sc-badge-alert' : ''}`}
                        style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                      >
                        {t.ticket_type.toUpperCase()}
                      </span>
                      <span
                        style={{
                          marginLeft: '0.55rem',
                          fontSize: '0.74rem',
                          color: 'var(--mgmt-muted, #475569)',
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        }}
                      >
                        {new Date(t.created_at).toLocaleString('de-DE')}
                      </span>
                      <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '0.3rem', color: 'var(--mgmt-text, #121722)' }}>
                        {t.subject}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.15rem' }}>
                        {t.user_firma || t.user_name || t.user_email} ({t.user_email})
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {t.user_id && (
                        <button
                          type="button"
                          disabled={busyKey === `ticket:${t.id}`}
                          className="sc-btn sc-btn-pri"
                          onClick={() =>
                            handleAdjustSlots(t.user_id, t.user_firma || t.user_email, 1, t.id)
                          }
                        >
                          {busyKey === `ticket:${t.id}`
                            ? 'Schaltet frei...'
                            : '+1 Firmen-Slot freigeben & Ticket lösen'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyKey === `close:${t.id}`}
                        className="sc-btn"
                        onClick={() => handleCloseTicketOnly(t)}
                      >
                        Erledigt
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : subTab === 'addons' ? (
        /* TAB 3: KONSOLIDIERTE ZUSATZPAKET-STEUERUNG (TENANT_QUOTA_ADDON_ORDERS) */
        <>
          <div className="sc-between" style={{ marginBottom: '1rem' }}>
            <div style={{ fontSize: '0.83rem', color: 'var(--mgmt-muted, #475569)' }}>
              Verbindlicher 3er-Katalog: <strong style={{ color: 'var(--mgmt-text, #121722)' }}>+10 KI-Tiefenläufe = 40 €</strong> ·{' '}
              <strong style={{ color: 'var(--mgmt-text, #121722)' }}>+100 Fax-Seiten = 20 €</strong> ·{' '}
              <strong style={{ color: 'var(--mgmt-text, #121722)' }}>+100 KI-Scans = 15 €</strong> (netto, Abrechnung zum 1. des Folgemonats per ZUGFeRD EN16931)
            </div>
            <select
              className="sc-in"
              value={addonFilter}
              onChange={(e) =>
                setAddonFilter(e.target.value as 'all' | 'credited_pending_invoice' | 'invoiced')
              }
            >
              <option value="all">Alle Bestellungen ({addonOrders.length})</option>
              <option value="credited_pending_invoice">
                Noch abzurechnen: credited_pending_invoice ({pendingAddonOrders.length})
              </option>
              <option value="invoiced">Bereits abgerechnet: invoiced</option>
            </select>
          </div>

          {filteredAddons.length === 0 ? (
            <div
              style={{
                padding: '2.5rem',
                textAlign: 'center',
                color: 'var(--mgmt-muted, #475569)',
                background: 'var(--mgmt-bg, #F4F3EE)',
                border: '1px solid var(--mgmt-border, #D6DCE5)',
                borderRadius: '12px',
              }}
            >
              Keine Zusatzpaket-Buchungen in dieser Ansicht vorhanden.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {filteredAddons.map((a) => {
                const isPending = a.billing_status === 'credited_pending_invoice';
                return (
                  <div
                    key={a.id}
                    className="sc-card"
                    style={{
                      borderLeft: `4px solid ${
                        isPending ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)'
                      }`,
                    }}
                  >
                    <div className="sc-between">
                      <div>
                        <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <strong style={{ color: 'var(--mgmt-text, #121722)' }}>
                            {getAddonDisplayLabel(a)}
                          </strong>
                          <span
                            className={`sc-badge ${isPending ? 'sc-badge-alert' : ''}`}
                            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                          >
                            {a.billing_status}
                          </span>
                          <span
                            style={{
                              fontSize: '0.74rem',
                              color: 'var(--mgmt-muted, #475569)',
                              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            }}
                          >
                            {new Date(a.created_at).toLocaleString('de-DE')}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.2rem' }}>
                          Mandant: {a.company_name ? `${a.company_name} (${a.user_email})` : a.user_email || a.user_id}
                          {a.tier_id ? ` · Tarif: ${a.tier_id.toUpperCase()}` : ''}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1.05rem', color: 'var(--mgmt-text, #121722)' }}>
                          {formatEur(Number(a.price_eur_net))} € netto
                        </strong>
                        {isPending && (
                          <>
                            <button
                              type="button"
                              disabled={busyKey === `addon:${a.id}`}
                              className="sc-btn sc-btn-pri"
                              onClick={() => handleInvoiceAddonOrder(a, true)}
                            >
                              {busyKey === `addon:${a.id}`
                                ? 'Erstellt...'
                                : 'Abrechnen (+ ZUGFeRD-Beleg)'}
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `addon:${a.id}`}
                              className="sc-chip"
                              onClick={() => handleInvoiceAddonOrder(a, false)}
                            >
                              Nur Status: invoiced
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* TAB 4: EXTERNE SAAS-FÖRDERMITTELBERATER (SEAT-BASISPREIS + VARIABLE FALL-GEBÜHR) */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {foerderTenants.map((ft) => {
              const isPatientZero = ft.id === PATIENT_ZERO_TENANT_ID || ft.is_unlimited;
              const isAlertStatus = ['past_due', 'suspended', 'cancelled'].includes(ft.license_status);
              const d = foerderDrafts[ft.id] || {};

              return (
                <div
                  key={ft.id}
                  className="sc-card"
                  style={{
                    borderLeft: `4px solid ${
                      isAlertStatus ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)'
                    }`,
                  }}
                >
                  <div className="sc-between">
                    <div>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1.02rem', color: 'var(--mgmt-text, #121722)' }}>
                          {ft.kanzlei_name}
                        </strong>
                        <span className={`sc-badge ${isAlertStatus ? 'sc-badge-alert' : ''}`}>
                          {isPatientZero
                            ? 'PATIENT 0 / HQ (UNLIMITIERT)'
                            : `${String(ft.plan_tier).toUpperCase()} · ${ft.license_status}`}
                        </span>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--mgmt-muted, #475569)',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          }}
                        >
                          ?berater={ft.slug}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.2rem' }}>
                        Inhaber: {ft.inhaber_name || '-'} · {ft.email} · Belegte Seats:{' '}
                        <strong style={{ color: 'var(--mgmt-text, #121722)' }}>{ft.active_seats}</strong> · Genutzte Fälle:{' '}
                        <strong style={{ color: 'var(--mgmt-text, #121722)' }}>{ft.used_cases_count}</strong>
                      </div>
                    </div>

                    {!isPatientZero && (
                      <button
                        type="button"
                        disabled={busyKey === `ft:${ft.id}`}
                        className="sc-btn sc-btn-pri"
                        onClick={() => handleSaveFoerderTenant(ft)}
                      >
                        {busyKey === `ft:${ft.id}` ? 'Speichert...' : 'Lizenz & Preise speichern'}
                      </button>
                    )}
                  </div>

                  {!isPatientZero && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                        gap: '0.55rem',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', marginBottom: '0.2rem', fontWeight: 600 }}>
                          Tarif
                        </div>
                        <select
                          className="sc-in"
                          style={{ width: '100%', background: 'var(--mgmt-surface, #FDFCF9)' }}
                          value={d.plan_tier ?? ft.plan_tier}
                          onChange={(e) =>
                            setFoerderDrafts((p) => ({
                              ...p,
                              [ft.id]: { ...d, plan_tier: e.target.value },
                            }))
                          }
                        >
                          <option value="demo">Demo</option>
                          <option value="starter">Starter</option>
                          <option value="professional">Professional</option>
                          <option value="enterprise">Enterprise</option>
                        </select>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', marginBottom: '0.2rem', fontWeight: 600 }}>
                          Status
                        </div>
                        <select
                          className="sc-in"
                          style={{ width: '100%', background: 'var(--mgmt-surface, #FDFCF9)' }}
                          value={d.license_status ?? ft.license_status}
                          onChange={(e) =>
                            setFoerderDrafts((p) => ({
                              ...p,
                              [ft.id]: { ...d, license_status: e.target.value },
                            }))
                          }
                        >
                          <option value="trial">trial</option>
                          <option value="active">active</option>
                          <option value="past_due">past_due</option>
                          <option value="suspended">suspended</option>
                          <option value="cancelled">cancelled</option>
                        </select>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', marginBottom: '0.2rem', fontWeight: 600 }}>
                          Inkl. Seats
                        </div>
                        <input
                          type="number"
                          min={1}
                          className="sc-in"
                          style={{ width: '100%', background: 'var(--mgmt-surface, #FDFCF9)' }}
                          value={d.included_seats ?? ft.included_seats}
                          onChange={(e) =>
                            setFoerderDrafts((p) => ({
                              ...p,
                              [ft.id]: { ...d, included_seats: Number(e.target.value) },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', marginBottom: '0.2rem', fontWeight: 600 }}>
                          Extra Seats
                        </div>
                        <input
                          type="number"
                          min={0}
                          className="sc-in"
                          style={{ width: '100%', background: 'var(--mgmt-surface, #FDFCF9)' }}
                          value={d.extra_seats ?? ft.extra_seats}
                          onChange={(e) =>
                            setFoerderDrafts((p) => ({
                              ...p,
                              [ft.id]: { ...d, extra_seats: Number(e.target.value) },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', marginBottom: '0.2rem', fontWeight: 600 }}>
                          Inkl. Fälle
                        </div>
                        <input
                          type="number"
                          min={0}
                          className="sc-in"
                          style={{ width: '100%', background: 'var(--mgmt-surface, #FDFCF9)' }}
                          value={d.included_cases ?? ft.included_cases}
                          onChange={(e) =>
                            setFoerderDrafts((p) => ({
                              ...p,
                              [ft.id]: { ...d, included_cases: Number(e.target.value) },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', marginBottom: '0.2rem', fontWeight: 600 }}>
                          Extra Fälle
                        </div>
                        <input
                          type="number"
                          min={0}
                          className="sc-in"
                          style={{ width: '100%', background: 'var(--mgmt-surface, #FDFCF9)' }}
                          value={d.extra_case_credits ?? ft.extra_case_credits}
                          onChange={(e) =>
                            setFoerderDrafts((p) => ({
                              ...p,
                              [ft.id]: { ...d, extra_case_credits: Number(e.target.value) },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', marginBottom: '0.2rem', fontWeight: 600 }}>
                          Basis €/Mon.
                        </div>
                        <input
                          type="number"
                          step="0.01"
                          className="sc-in"
                          style={{ width: '100%', background: 'var(--mgmt-surface, #FDFCF9)' }}
                          value={d.base_monthly_eur ?? ft.base_monthly_eur}
                          onChange={(e) =>
                            setFoerderDrafts((p) => ({
                              ...p,
                              [ft.id]: { ...d, base_monthly_eur: Number(e.target.value) },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', marginBottom: '0.2rem', fontWeight: 600 }}>
                          €/Fall variabel
                        </div>
                        <input
                          type="number"
                          step="0.01"
                          className="sc-in"
                          style={{ width: '100%', background: 'var(--mgmt-surface, #FDFCF9)' }}
                          value={d.price_per_case_eur ?? ft.price_per_case_eur}
                          onChange={(e) =>
                            setFoerderDrafts((p) => ({
                              ...p,
                              [ft.id]: { ...d, price_per_case_eur: Number(e.target.value) },
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Variable Fall-Abrechnungs-Events externer Förderberater */}
          <div>
            <h3 style={{ margin: '0 0 0.65rem 0', fontSize: '1rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
              Variable Fall-Ereignisse (foerder_tenant_case_events)
            </h3>
            {foerderEvents.length === 0 ? (
              <div
                style={{
                  padding: '1.5rem',
                  textAlign: 'center',
                  color: 'var(--mgmt-muted, #475569)',
                  background: 'var(--mgmt-bg, #F4F3EE)',
                  border: '1px solid var(--mgmt-border, #D6DCE5)',
                  borderRadius: '10px',
                  fontSize: '0.84rem',
                }}
              >
                Aktuell keine abrechenbaren Förderfall-Events externer SaaS-Berater vorhanden.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {foerderEvents.map((ev) => {
                  const isInvoiced = ev.billing_status === 'invoiced';
                  return (
                    <div
                      key={ev.id}
                      className="sc-card"
                      style={{
                        padding: '0.85rem 1.1rem',
                        borderLeft: `4px solid ${
                          isInvoiced ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)'
                        }`,
                      }}
                    >
                      <div className="sc-between">
                        <div style={{ fontSize: '0.84rem' }}>
                          <strong>{ev.kanzlei_name}</strong> · Event: <code>{ev.event_type}</code> ·{' '}
                          <span style={{ color: 'var(--mgmt-muted, #475569)' }}>
                            {new Date(ev.created_at).toLocaleString('de-DE')}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                          <strong>{formatEur(Number(ev.amount_eur_net))} € netto</strong>
                          {!isInvoiced ? (
                            <button
                              type="button"
                              disabled={busyKey === `ev:${ev.id}`}
                              className="sc-chip sc-chip-pri"
                              onClick={() => handleBillFoerderCaseEvent(ev, true)}
                            >
                              Abrechnen (+ Beleg)
                            </button>
                          ) : (
                            <span className="sc-badge">invoiced</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
