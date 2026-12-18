// src/components/SupportControlPanel.tsx
// Stufe 6.6d (Gehirn-vs.-Organe): Zentrale Pflege von Support-Nummer, Erreichbarkeit & Wartungshinweis
// sowie organübergreifender Support- & Störungs-Leitstand mit SLA-Klassen (P1–P4) & HQ-Backlog-Verknüpfung
// im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';

export interface SupportControlPanelProps {
  onDataChanged?: () => void;
  onFeedback?: (msg: string) => void;
  onError?: (msg: string) => void;
}

interface SupportSettingsState {
  support_phone: string;
  support_hours: string;
  support_email: string;
  support_notice: string;
  maintenance_active: boolean;
  maintenance_message: string;
  updated_at: string | null;
}

interface TicketMessage {
  sender?: string;
  sender_email?: string;
  text?: string;
  created_at?: string;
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
  organ: string;
  sla_class: 'P1' | 'P2' | 'P3' | 'P4' | string;
  sla_due_at: string | null;
  first_response_at: string | null;
  resolved_at: string | null;
  assigned_to_email: string | null;
  linked_task_id: string | null;
  messages: TicketMessage[] | null;
  unread_by_owner: boolean;
  unread_by_user: boolean;
  created_at: string;
  updated_at: string;
}

const ORGAN_LABELS: Record<string, string> = {
  cockpit: 'SONAR COCKPIT',
  foerdercockpit: 'FÖRDERCOCKPIT',
  managercockpit: 'MANAGERCOCKPIT',
  radar: 'SONAR RADAR',
  hub: 'SONAR HUB',
};

const SLA_LABELS: Record<string, string> = {
  P1: 'P1 Kritisch (2h)',
  P2: 'P2 Hoch (8h)',
  P3: 'P3 Normal (24h)',
  P4: 'P4 Niedrig (48h)',
};

const STATUS_LABELS: Record<string, string> = {
  open: 'Offen',
  in_progress: 'In Bearbeitung',
  waiting_customer: 'Wartet auf Kunde',
  resolved: 'Gelöst',
  closed: 'Geschlossen',
};

const panelStyles = `
  .sc-grid { display: flex; flex-direction: column; gap: 1.25rem; }
  .sc-section { padding: 1.15rem 1.25rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .sc-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; }
  .sc-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.85rem; margin-top: 0.9rem; }
  .sc-field { display: flex; flex-direction: column; gap: 0.32rem; }
  .sc-label { font-size: 0.75rem; font-weight: 700; color: var(--mgmt-muted, #475569); text-transform: uppercase; letter-spacing: 0.03em; }
  .sc-input, .sc-select, .sc-textarea { padding: 0.52rem 0.72rem; border-radius: 8px; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); font-size: 0.86rem; font-family: inherit; }
  .sc-input:focus, .sc-select:focus, .sc-textarea:focus { outline: 2px solid var(--mgmt-focus, #0F3D6E); outline-offset: 1px; }
  .sc-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0.75rem; }
  .sc-kpi { padding: 0.8rem 0.95rem; border-radius: 10px; background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .sc-kpi-alert { background: var(--mgmt-orange-soft, #FFF7ED); border-color: rgba(194,65,12,0.45); }
  .sc-ticket { padding: 0.95rem 1.1rem; border-radius: 10px; background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); display: flex; flex-direction: column; gap: 0.65rem; }
  .sc-badge { padding: 0.16rem 0.52rem; border-radius: 6px; font-size: 0.72rem; font-weight: 700; background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border: 1px solid var(--mgmt-border, #D6DCE5); display: inline-flex; align-items: center; }
  .sc-badge-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.45); }
  .sc-badge-danger { background: #FEF2F2; color: #991B1B; border-color: #FCA5A5; }
  .sc-badge-muted { background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-muted, #475569); }
  .sc-msg-list { display: flex; flex-direction: column; gap: 0.5rem; max-height: 260px; overflow-y: auto; padding: 0.7rem; border-radius: 8px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .sc-msg { padding: 0.55rem 0.75rem; border-radius: 8px; font-size: 0.83rem; line-height: 1.48; }
  .sc-msg-user { background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); align-self: flex-start; max-width: 92%; }
  .sc-msg-owner { background: var(--mgmt-blue-soft, #EBF4FC); border: 1px solid rgba(15,61,110,0.3); align-self: flex-end; max-width: 92%; }
  .sc-btn { padding: 0.48rem 0.88rem; border-radius: 8px; font-weight: 600; font-size: 0.83rem; cursor: pointer; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); }
  .sc-btn:hover:not(:disabled) { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .sc-btn:disabled { opacity: 0.6; cursor: not-allowed; }
  .sc-btn-pri { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .sc-btn-pri:hover:not(:disabled) { background: #0B2E54; border-color: #0B2E54; color: #FDFCF9; }
  .sc-btn-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.5); font-weight: 700; }
  .sc-btn-alert:hover:not(:disabled) { background: var(--mgmt-orange, #C2410C); color: #FDFCF9; }
`;

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || fallback)
    : fallback;
}

function formatSlaRemaining(dueIso: string | null, status: string): { label: string; overdue: boolean } {
  if (status === 'resolved' || status === 'closed') {
    return { label: 'SLA abgeschlossen', overdue: false };
  }
  if (!dueIso) {
    return { label: 'Keine SLA-Frist', overdue: false };
  }
  const diffMs = new Date(dueIso).getTime() - Date.now();
  const absMins = Math.round(Math.abs(diffMs) / 60000);
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;
  const durationText = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  if (diffMs < 0) {
    return { label: `SLA überfällig (${durationText})`, overdue: true };
  }
  return { label: `SLA noch ${durationText}`, overdue: false };
}

export default function SupportControlPanel({
  onDataChanged,
  onFeedback,
  onError,
}: SupportControlPanelProps) {
  const { actorId, actorEmail, actorName } = useManagement();

  const [settings, setSettings] = useState<SupportSettingsState>({
    support_phone: '+49 176 81559491',
    support_hours: 'Mo–Fr, 09:00–17:00 Uhr',
    support_email: 'support@sonar-hub.de',
    support_notice: '',
    maintenance_active: false,
    maintenance_message: '',
    updated_at: null,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('active');
  const [organFilter, setOrganFilter] = useState<string>('all');
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoadingTickets(true);
    try {
      const [settingsRes, ticketsRes] = await Promise.all([
        supabase.rpc('get_support_system_settings'),
        supabase.rpc('hq_list_support_tickets', {
          p_status: statusFilter,
          p_organ: organFilter,
        }),
      ]);

      if (settingsRes.error) throw settingsRes.error;
      if (settingsRes.data && typeof settingsRes.data === 'object') {
        const d = settingsRes.data as Record<string, unknown>;
        setSettings({
          support_phone: String(d.support_phone || '+49 176 81559491'),
          support_hours: String(d.support_hours || 'Mo–Fr, 09:00–17:00 Uhr'),
          support_email: String(d.support_email || 'support@sonar-hub.de'),
          support_notice: d.support_notice ? String(d.support_notice) : '',
          maintenance_active: Boolean(d.maintenance_active),
          maintenance_message: String(d.maintenance_message || ''),
          updated_at: d.updated_at ? String(d.updated_at) : null,
        });
      }

      if (ticketsRes.error) throw ticketsRes.error;
      setTickets(Array.isArray(ticketsRes.data) ? (ticketsRes.data as SupportTicketRow[]) : []);
    } catch (err: unknown) {
      onError?.(errMsg(err, 'Support-Leitstand konnte nicht geladen werden.'));
    } finally {
      setLoadingTickets(false);
    }
  }, [statusFilter, organFilter, onError]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const { error } = await supabase.rpc('hq_update_support_system_settings', {
        p_support_phone: settings.support_phone.trim(),
        p_support_hours: settings.support_hours.trim(),
        p_support_email: settings.support_email.trim(),
        p_support_notice: settings.support_notice.trim(),
        p_maintenance_active: settings.maintenance_active,
        p_maintenance_message: settings.maintenance_message.trim(),
      });
      if (error) throw error;

      await supabase.from('management_audit_log').insert([
        {
          workspace_id: HQ_WORKSPACE_ID,
          actor_id: actorId,
          actor_email: actorEmail || null,
          actor_name: actorName || null,
          domain: 'support',
          action: 'update_support_system_settings',
          entity_type: 'system_settings',
          entity_id: 'global',
          summary: `Zentrale Support-Daten aktualisiert (Tel: ${settings.support_phone.trim()}, Wartungshinweis: ${settings.maintenance_active ? 'AKTIV' : 'AUS'}).`,
        },
      ]);

      onFeedback?.('Zentrale Support- & Wartungseinstellungen für alle SONAR-Organe gespeichert.');
      await loadAll();
      onDataChanged?.();
    } catch (err: unknown) {
      onError?.(errMsg(err, 'Support-Einstellungen konnten nicht gespeichert werden.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateTicket = async (
    ticket: SupportTicketRow,
    patch: {
      status?: string;
      sla_class?: string;
      reply_text?: string;
      assigned_to_email?: string;
      linked_task_id?: string;
    },
    successText: string
  ) => {
    setBusyTicketId(ticket.id);
    try {
      const { error } = await supabase.rpc('hq_update_support_ticket', {
        p_ticket_id: ticket.id,
        p_status: patch.status ?? null,
        p_sla_class: patch.sla_class ?? null,
        p_reply_text: patch.reply_text ?? null,
        p_assigned_to_email: patch.assigned_to_email ?? null,
        p_linked_task_id: patch.linked_task_id ?? null,
      });
      if (error) throw error;

      if (patch.reply_text) {
        setReplyDrafts((prev) => ({ ...prev, [ticket.id]: '' }));
      }
      onFeedback?.(successText);
      await loadAll();
      onDataChanged?.();
    } catch (err: unknown) {
      onError?.(errMsg(err, 'Ticket konnte nicht aktualisiert werden.'));
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleLinkTicketToBacklog = async (ticket: SupportTicketRow) => {
    if (ticket.linked_task_id) return;
    setBusyTicketId(ticket.id);
    try {
      const taskPrio =
        ticket.sla_class === 'P1'
          ? 'critical'
          : ticket.sla_class === 'P2'
          ? 'high'
          : ticket.sla_class === 'P3'
          ? 'medium'
          : 'low';

      const firstMsgText =
        Array.isArray(ticket.messages) && ticket.messages[0]?.text
          ? String(ticket.messages[0].text).slice(0, 600)
          : '';

      const { data: taskRow, error: taskErr } = await supabase
        .from('tasks')
        .insert([
          {
            workspace_id: HQ_WORKSPACE_ID,
            title: `[SUPPORT ${ticket.sla_class} · ${ORGAN_LABELS[ticket.organ] || ticket.organ.toUpperCase()}] ${ticket.subject}`,
            description: `Gemeldet von ${ticket.user_name || ticket.user_email}${ticket.user_firma ? ` (${ticket.user_firma})` : ''} am ${new Date(ticket.created_at).toLocaleString('de-DE')}.\n\n${firstMsgText}`,
            priority: taskPrio,
            status: 'open',
            assigned_to: actorId,
            source_organ: ticket.organ || 'cockpit',
            source_ref_id: ticket.id,
            actor_id: actorId,
            actor_email: actorEmail || null,
          },
        ])
        .select('id')
        .single();

      if (taskErr || !taskRow?.id) throw taskErr || new Error('Aufgabe konnte nicht angelegt werden.');

      const { error: linkErr } = await supabase.rpc('hq_update_support_ticket', {
        p_ticket_id: ticket.id,
        p_status: ticket.status === 'open' ? 'in_progress' : null,
        p_linked_task_id: taskRow.id,
      });
      if (linkErr) throw linkErr;

      onFeedback?.(`Ticket "${ticket.subject}" erfolgreich als HQ-Aufgabe ins Backlog übernommen.`);
      await loadAll();
      onDataChanged?.();
    } catch (err: unknown) {
      onError?.(errMsg(err, 'Ticket konnte nicht ins Backlog übernommen werden.'));
    } finally {
      setBusyTicketId(null);
    }
  };

  const activeTickets = tickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed');
  const overdueCount = activeTickets.filter(
    (t) => t.sla_due_at && new Date(t.sla_due_at).getTime() < Date.now()
  ).length;
  const p1Count = activeTickets.filter((t) => t.sla_class === 'P1').length;
  const unreadCount = activeTickets.filter((t) => t.unread_by_owner).length;

  return (
    <div className="sc-grid">
      <style>{panelStyles}</style>

      {/* 1. Zentrale Support- & Wartungs-Konfiguration */}
      <form className="sc-section" onSubmit={handleSaveSettings}>
        <div className="sc-between">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
              Zentrale Support-Nummer &amp; Wartungshinweis (Single Source of Truth)
            </h3>
            <div style={{ fontSize: '0.79rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.2rem' }}>
              Änderungen hier wirken sofort in allen angeschlossenen SONAR-Organen (Cockpit, Fördercockpit, Managercockpit).
            </div>
          </div>
          <button type="submit" disabled={savingSettings} className="sc-btn sc-btn-pri">
            {savingSettings ? 'Speichert...' : 'Zentral speichern'}
          </button>
        </div>

        <div className="sc-form-grid">
          <div className="sc-field">
            <label htmlFor="sc-support-phone" className="sc-label">
              Support-Telefonnummer
            </label>
            <input
              id="sc-support-phone"
              type="text"
              className="sc-input"
              required
              value={settings.support_phone}
              onChange={(e) => setSettings((s) => ({ ...s, support_phone: e.target.value }))}
              placeholder="+49 176 81559491"
            />
          </div>

          <div className="sc-field">
            <label htmlFor="sc-support-hours" className="sc-label">
              Erreichbarkeitszeiten
            </label>
            <input
              id="sc-support-hours"
              type="text"
              className="sc-input"
              required
              value={settings.support_hours}
              onChange={(e) => setSettings((s) => ({ ...s, support_hours: e.target.value }))}
              placeholder="Mo–Fr, 09:00–17:00 Uhr"
            />
          </div>

          <div className="sc-field">
            <label htmlFor="sc-support-email" className="sc-label">
              Support-E-Mail
            </label>
            <input
              id="sc-support-email"
              type="email"
              className="sc-input"
              required
              value={settings.support_email}
              onChange={(e) => setSettings((s) => ({ ...s, support_email: e.target.value }))}
              placeholder="support@sonar-hub.de"
            />
          </div>
        </div>

        <div className="sc-form-grid" style={{ gridTemplateColumns: '1fr' }}>
          <div className="sc-field">
            <label htmlFor="sc-support-notice" className="sc-label">
              Optionaler Störungs- / Erreichbarkeitshinweis im Support-Fenster der Organe
            </label>
            <input
              id="sc-support-notice"
              type="text"
              className="sc-input"
              value={settings.support_notice}
              onChange={(e) => setSettings((s) => ({ ...s, support_notice: e.target.value }))}
              placeholder="Leer lassen für Normalbetrieb (z. B. Betriebsruhe oder bekannte Drittanbieter-Störung)"
            />
          </div>

          <div
            style={{
              padding: '0.75rem 0.9rem',
              borderRadius: '8px',
              background: settings.maintenance_active
                ? 'var(--mgmt-orange-soft, #FFF7ED)'
                : 'var(--mgmt-surface, #FDFCF9)',
              border: settings.maintenance_active
                ? '1px solid var(--mgmt-orange, #C2410C)'
                : '1px solid var(--mgmt-border, #D6DCE5)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem',
                fontSize: '0.84rem',
                fontWeight: 700,
                color: settings.maintenance_active
                  ? 'var(--mgmt-orange, #C2410C)'
                  : 'var(--mgmt-text, #121722)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={settings.maintenance_active}
                onChange={(e) => setSettings((s) => ({ ...s, maintenance_active: e.target.checked }))}
              />
              <span>
                Globaler Wartungs-/Warnhinweis im SONAR-Cockpit aktiv (Feierabend-Schalter)
              </span>
            </label>
            <input
              type="text"
              className="sc-input"
              value={settings.maintenance_message}
              onChange={(e) => setSettings((s) => ({ ...s, maintenance_message: e.target.value }))}
              placeholder="Hinweistext während laufender Systemarbeiten"
            />
          </div>
        </div>
      </form>

      {/* 2. SLA-KPIs & Organübergreifender Ticket-Leitstand */}
      <div className="sc-section">
        <div className="sc-between" style={{ marginBottom: '0.9rem' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
              Organübergreifender Support- &amp; Störungs-Leitstand (SLA P1–P4)
            </h3>
            <div style={{ fontSize: '0.79rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.2rem' }}>
              Sortiert nach SLA-Dringlichkeit (P1=2h, P2=8h, P3=24h, P4=48h) inkl. 1-Klick-Übergabe ins HQ-Backlog.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <select
              aria-label="Status filtern"
              className="sc-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="active">Aktiv (Offen &amp; In Arbeit)</option>
              <option value="open">Nur Offen</option>
              <option value="in_progress">Nur In Bearbeitung</option>
              <option value="waiting_customer">Wartet auf Kunde</option>
              <option value="resolved">Gelöst</option>
              <option value="all">Alle Status</option>
            </select>

            <select
              aria-label="Organ filtern"
              className="sc-select"
              value={organFilter}
              onChange={(e) => setOrganFilter(e.target.value)}
            >
              <option value="all">Alle Organe</option>
              <option value="cockpit">SONAR COCKPIT</option>
              <option value="foerdercockpit">FÖRDERCOCKPIT</option>
              <option value="managercockpit">MANAGERCOCKPIT</option>
              <option value="radar">SONAR RADAR</option>
              <option value="hub">SONAR HUB</option>
            </select>

            <button type="button" className="sc-btn" onClick={loadAll} disabled={loadingTickets}>
              {loadingTickets ? 'Lädt...' : 'Aktualisieren'}
            </button>
          </div>
        </div>

        <div className="sc-kpis" style={{ marginBottom: '1rem' }}>
          <div className="sc-kpi">
            <div className="sc-label">Aktive Tickets</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.2rem' }}>
              {activeTickets.length}
            </div>
          </div>
          <div className={`sc-kpi ${overdueCount > 0 ? 'sc-kpi-alert' : ''}`}>
            <div className="sc-label">SLA überfällig</div>
            <div
              style={{
                fontSize: '1.25rem',
                fontWeight: 800,
                color: overdueCount > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
                marginTop: '0.2rem',
              }}
            >
              {overdueCount}
            </div>
          </div>
          <div className={`sc-kpi ${p1Count > 0 ? 'sc-kpi-alert' : ''}`}>
            <div className="sc-label">P1 Kritisch (2h)</div>
            <div
              style={{
                fontSize: '1.25rem',
                fontWeight: 800,
                color: p1Count > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
                marginTop: '0.2rem',
              }}
            >
              {p1Count}
            </div>
          </div>
          <div className={`sc-kpi ${unreadCount > 0 ? 'sc-kpi-alert' : ''}`}>
            <div className="sc-label">Ungelesen (HQ)</div>
            <div
              style={{
                fontSize: '1.25rem',
                fontWeight: 800,
                color: unreadCount > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
                marginTop: '0.2rem',
              }}
            >
              {unreadCount}
            </div>
          </div>
        </div>

        {loadingTickets ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--mgmt-muted, #475569)' }}>
            Lade Support-Tickets...
          </div>
        ) : tickets.length === 0 ? (
          <div
            style={{
              padding: '2rem',
              textAlign: 'center',
              color: 'var(--mgmt-muted, #475569)',
              background: 'var(--mgmt-surface, #FDFCF9)',
              borderRadius: '10px',
              border: '1px solid var(--mgmt-border, #D6DCE5)',
            }}
          >
            Keine Support- oder Störungstickets für die aktuelle Filterauswahl vorhanden.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {tickets.map((t) => {
              const isOpen = expandedTicketId === t.id;
              const slaInfo = formatSlaRemaining(t.sla_due_at, t.status);
              const isCritical = t.sla_class === 'P1' || slaInfo.overdue;
              const msgs = Array.isArray(t.messages) ? t.messages : [];
              const draft = replyDrafts[t.id] || '';
              const isBusy = busyTicketId === t.id;

              return (
                <div
                  key={t.id}
                  className="sc-ticket"
                  style={{
                    borderLeft: `4px solid ${
                      isCritical
                        ? 'var(--mgmt-orange, #C2410C)'
                        : t.status === 'resolved' || t.status === 'closed'
                        ? 'var(--mgmt-border, #D6DCE5)'
                        : 'var(--mgmt-blue, #0F3D6E)'
                    }`,
                  }}
                >
                  <div className="sc-between">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className={`sc-badge ${t.sla_class === 'P1' ? 'sc-badge-danger' : t.sla_class === 'P2' ? 'sc-badge-alert' : ''}`}>
                          {SLA_LABELS[t.sla_class] || t.sla_class}
                        </span>
                        <span className="sc-badge sc-badge-muted">
                          {ORGAN_LABELS[t.organ] || t.organ.toUpperCase()}
                        </span>
                        <span className={`sc-badge ${slaInfo.overdue ? 'sc-badge-danger' : ''}`}>
                          {slaInfo.label}
                        </span>
                        <span className="sc-badge sc-badge-muted">
                          {STATUS_LABELS[t.status] || t.status}
                        </span>
                        {t.unread_by_owner && (
                          <span className="sc-badge sc-badge-alert">Neu / Ungelesen</span>
                        )}
                        {t.linked_task_id && (
                          <span className="sc-badge">Im HQ-Backlog verknüpft</span>
                        )}
                      </div>

                      <strong style={{ fontSize: '0.96rem', color: 'var(--mgmt-text, #121722)' }}>
                        {t.subject}
                      </strong>

                      <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted, #475569)' }}>
                        {t.user_name || t.user_email}
                        {t.user_firma ? ` · ${t.user_firma}` : ''} · {t.user_email} · Typ: {t.ticket_type} ·{' '}
                        {new Date(t.created_at).toLocaleString('de-DE')}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                      {!t.linked_task_id && t.status !== 'resolved' && t.status !== 'closed' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          className="sc-btn sc-btn-alert"
                          onClick={() => handleLinkTicketToBacklog(t)}
                        >
                          → Als Aufgabe ins Backlog
                        </button>
                      )}
                      <button
                        type="button"
                        className="sc-btn"
                        onClick={() => setExpandedTicketId(isOpen ? null : t.id)}
                      >
                        {isOpen ? 'Schließen' : `Bearbeiten (${msgs.length})`}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div
                      style={{
                        borderTop: '1px solid var(--mgmt-border, #D6DCE5)',
                        paddingTop: '0.8rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.75rem',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--mgmt-muted, #475569)' }}>
                          Status:
                          <select
                            className="sc-select"
                            style={{ marginLeft: '0.4rem' }}
                            disabled={isBusy}
                            value={t.status}
                            onChange={(e) =>
                              handleUpdateTicket(
                                t,
                                { status: e.target.value },
                                `Status für "${t.subject}" auf "${STATUS_LABELS[e.target.value] || e.target.value}" geändert.`
                              )
                            }
                          >
                            <option value="open">Offen</option>
                            <option value="in_progress">In Bearbeitung</option>
                            <option value="waiting_customer">Wartet auf Kunde</option>
                            <option value="resolved">Gelöst</option>
                            <option value="closed">Geschlossen</option>
                          </select>
                        </label>

                        <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--mgmt-muted, #475569)' }}>
                          SLA-Klasse:
                          <select
                            className="sc-select"
                            style={{ marginLeft: '0.4rem' }}
                            disabled={isBusy}
                            value={t.sla_class}
                            onChange={(e) =>
                              handleUpdateTicket(
                                t,
                                { sla_class: e.target.value },
                                `SLA-Klasse für "${t.subject}" auf ${e.target.value} umgestellt.`
                              )
                            }
                          >
                            <option value="P1">P1 Kritisch (2h)</option>
                            <option value="P2">P2 Hoch (8h)</option>
                            <option value="P3">P3 Normal (24h)</option>
                            <option value="P4">P4 Niedrig (48h)</option>
                          </select>
                        </label>

                        <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--mgmt-muted, #475569)' }}>
                          Zuständig:
                          <select
                            className="sc-select"
                            style={{ marginLeft: '0.4rem' }}
                            disabled={isBusy}
                            value={t.assigned_to_email || ''}
                            onChange={(e) =>
                              handleUpdateTicket(
                                t,
                                { assigned_to_email: e.target.value },
                                `Zuständigkeit für "${t.subject}" aktualisiert.`
                              )
                            }
                          >
                            <option value="">Nicht zugewiesen</option>
                            <option value="post@wilsdorf.org">Jens Wilsdorf (Technik)</option>
                            <option value="mail@agenturbooster.de">Nicolas Afritsch (Kunde/Vertrieb)</option>
                          </select>
                        </label>
                      </div>

                      <div className="sc-msg-list">
                        {msgs.length === 0 ? (
                          <div style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)' }}>
                            Keine Nachrichten im Ticket-Verlauf.
                          </div>
                        ) : (
                          msgs.map((m, idx) => {
                            const isOwnerMsg = m.sender === 'owner' || m.sender === 'hq' || m.sender === 'admin';
                            return (
                              <div
                                key={idx}
                                className={`sc-msg ${isOwnerMsg ? 'sc-msg-owner' : 'sc-msg-user'}`}
                              >
                                <div
                                  style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: 'var(--mgmt-muted, #475569)',
                                    marginBottom: '0.2rem',
                                  }}
                                >
                                  {isOwnerMsg ? `SONAR HQ (${m.sender_email || 'Support'})` : t.user_name || t.user_email}
                                  {m.created_at ? ` · ${new Date(m.created_at).toLocaleString('de-DE')}` : ''}
                                </div>
                                <div style={{ whiteSpace: 'pre-wrap' }}>{m.text || ''}</div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                        <textarea
                          rows={2}
                          className="sc-textarea"
                          style={{ flex: '1 1 280px' }}
                          value={draft}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                          }
                          placeholder="Antwort an den Mandanten schreiben (erscheint direkt im Support-Verlauf des Organs)..."
                        />
                        <button
                          type="button"
                          disabled={isBusy || !draft.trim()}
                          className="sc-btn sc-btn-pri"
                          onClick={() =>
                            handleUpdateTicket(
                              t,
                              {
                                reply_text: draft.trim(),
                                status: t.status === 'open' ? 'in_progress' : undefined,
                              },
                              `Antwort auf "${t.subject}" gespeichert.`
                            )
                          }
                        >
                          Antwort senden
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
