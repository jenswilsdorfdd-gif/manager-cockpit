// src/components/SaasControlCenter.tsx
// SaaS-Mandanten, Firmen-Slots, Zusatzpakete & Berater-Lizenzen im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import { useManagement } from '../lib/managementContext';

const PROTECTED_OWNER_EMAILS = new Set([
  'jenswilsdorfdd@gmail.com',
  'post@wilsdorf.org',
  'mail@agenturbooster.de',
  'nico.afritsch@gmail.com',
]);

const PATIENT_ZERO_TENANT_ID = '00000000-0000-0000-0000-000000000201';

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
  .sc-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.8rem; margin-bottom: 1.2rem; }
  .sc-kpi { padding: 0.9rem 1.05rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .sc-kpi-alert { background: var(--mgmt-orange-soft, #FFF7ED); border-color: rgba(194,65,12,0.4); }
  .sc-in { padding: 0.52rem 0.75rem; border-radius: 8px; background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); font-size: 0.84rem; box-sizing: border-box; }
  .sc-btn { padding: 0.52rem 0.92rem; border-radius: 8px; font-weight: 600; font-size: 0.83rem; cursor: pointer; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); transition: all 0.16s ease; }
  .sc-btn:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .sc-btn-pri { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .sc-btn-pri:hover { background: #0B2E54; border-color: #0B2E54; color: #FDFCF9; }
  .sc-chip { padding: 0.3rem 0.65rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer; background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); transition: all 0.14s ease; }
  .sc-chip:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .sc-chip-pri { background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .sc-chip-alert { color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.4); }
  .sc-chip-alert:hover { background: var(--mgmt-orange-soft, #FFF7ED); border-color: var(--mgmt-orange, #C2410C); color: var(--mgmt-orange, #C2410C); }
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
  const { isHqWorkspace } = useManagement();

  const [subTab, setSubTab] = useState<'cockpit' | 'tickets' | 'addons' | 'foerder'>('cockpit');
  const [cockpitTenants, setCockpitTenants] = useState<CockpitTenantRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [addonOrders, setAddonOrders] = useState<AddonOrderRow[]>([]);
  const [foerderTenants, setFoerderTenants] = useState<FoerderBeraterRow[]>([]);
  const [foerderEvents, setFoerderEvents] = useState<FoerderCaseEventRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
      const { data, error } = await supabase.rpc('hq_get_saas_control_snapshot');
      if (error) throw error;

      const cList = (data?.cockpit_tenants as CockpitTenantRow[]) || [];
      const tList = (data?.slot_and_upgrade_tickets as SupportTicketRow[]) || [];
      const aList = (data?.addon_orders as AddonOrderRow[]) || [];
      const fList = (data?.foerder_tenants as FoerderBeraterRow[]) || [];
      const eList = (data?.foerder_case_events as FoerderCaseEventRow[]) || [];

      setCockpitTenants(cList);
      setTickets(tList);
      setAddonOrders(aList);
      setFoerderTenants(fList);
      setFoerderEvents(eList);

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
          Die globale SaaS-Mandanten-, Slot- und Zusatzpaket-Steuerung ist exklusiv für die HQ-Owner
          freigeschaltet.
        </p>
      </div>
    );
  }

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
            SaaS-Mandanten, Firmen-Slots, Zusatzpakete &amp; Berater-Lizenzen
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)' }}>
            Zentrale Lizenz-, Kontingent- &amp; Abrechnungs-Steuerung (Setup 3.500 € · +500 € Zusatzfirma · +50 €/Mon. Extra-Zugang · ZUGFeRD EN16931)
          </span>
        </div>
        <button type="button" className="sc-btn" onClick={loadSnapshot}>
          Live-Daten aktualisieren
        </button>
      </div>

      {/* KPIs */}
      <div className="sc-kpis" style={{ marginTop: '1.2rem' }}>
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
          Lade SaaS-Mandanten &amp; Kontingente...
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
