// src/components/TechControlRoom.tsx
// Flügel B: Technische Leitwarte, 7-Säulen-Diagnose, Support- & Störungs-Leitstand (6.6d), QM-/ISMS-Engine,
// DEFCON, Deployment-Drift & Organ-Registry im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';
import AiUpdateRadarPanel from './AiUpdateRadarPanel';
import SecurityDefensePanel from './SecurityDefensePanel';
import QmControlPanel from './QmControlPanel';
import SupportControlPanel from './SupportControlPanel';

interface SystemCheckLogRow {
  id: string;
  protocol_number: string;
  trigger_mode: string;
  triggered_by_email: string | null;
  overall_status: string;
  total_checks: number;
  passed_checks: number;
  warning_checks: number;
  failed_checks: number;
  auto_healed_count: number;
  duration_ms: number;
  summary_text: string;
  checks_detail: unknown;
  self_healing_actions: unknown;
  alert_ticket_id: string | null;
  alert_task_id?: string | null;
  legal_basis: string;
  created_at: string;
}

interface TechAlertTicket {
  id: string;
  subject: string;
  ticket_type: string;
  status: string;
  sla_class?: string | null;
  sla_due_at?: string | null;
  created_at: string;
}

interface AuditLogEntry {
  id: string;
  actor_email: string | null;
  actor_name: string | null;
  domain: string;
  action: string;
  summary: string;
  created_at: string;
}

interface AiCostSummaryRow {
  user_id: string | null;
  billing_period: string;
  organ: string;
  calls_total: number;
  calls_byok: number;
  calls_failover: number;
  calls_rollback: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  total_cost_eur: number;
  scans_charged: number;
  warroom_charged: number;
}

function getCurrentBerlinPeriod(): string {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 7);
  }
}

interface DeploymentSummaryItem {
  service_key: string;
  organ_name: string;
  service_type: string;
  live_url: string | null;
  expected_commit_sha: string | null;
  last_deployed_sha: string | null;
  last_checked_at: string | null;
  drift_status: string;
  drift_message: string | null;
}

interface OrganRegistryItem {
  name: string;
  role: string;
  url: string;
  standbyUrl?: string;
  publicUrl: string;
  db: string;
}

const ORGAN_REGISTRY: OrganRegistryItem[] = [
  {
    name: 'SONAR MANAGERCOCKPIT (Gehirn)',
    role: 'Zentrale Steuerung, CRM, eigene ZUGFeRD-Buchhaltung, SaaS-Lizenzen & Technik-Leitwarte',
    url: 'https://management.sonar-hub.de',
    standbyUrl: 'https://management-standby.agenturbooster.de',
    publicUrl: 'https://sonar-hub.de',
    db: 'Geteilte Supabase-Instanz (Workspace-RLS + Actor-Audit + /build-meta.json)',
  },
  {
    name: 'SONAR COCKPIT (Organ 1)',
    role: 'Akten, Triage, 4-Stationen-War-Room, Cloud-Fax, Inbound-Mail & Kontingentampel',
    url: 'https://cockpit.sonar-hub.de',
    standbyUrl: 'https://cockpit-standby.agenturbooster.de',
    publicUrl: 'https://sonar-hub.de/cockpit',
    db: 'Geteilte Supabase-Instanz (Mandanten-/User-RLS, Crons 06:30 & 07:00 Uhr)',
  },
  {
    name: 'SONAR FÖRDERCOCKPIT (Organ 2)',
    role: '21-Stufen-BAFA-Workflow, Mandantenportal, KI-Berichte & externes Berater-SaaS',
    url: 'https://foerder.sonar-hub.de',
    standbyUrl: 'https://foerder-standby.agenturbooster.de',
    publicUrl: 'https://sonar-hub.de/foerdercockpit',
    db: 'Geteilte Supabase-Instanz (Strikte berater_tenant_id-Isolation)',
  },
  {
    name: 'EpicStay Partner-Workspace (Organ 3)',
    role: 'Isolierter Partner-Workspace (Manu & Laura) mit Standard-1-Klick-Förderübergabe',
    url: 'https://management.sonar-hub.de',
    publicUrl: '',
    db: 'Workspace-Container 000...002 (kein Zugriff auf HQ-Finanzen / Flügel B)',
  },
  {
    name: 'SONAR RADAR (Organ 4)',
    role: 'Sprach- & Lernplattform (radar-nihongo) inkl. Live-Sprachsimulation',
    url: '',
    publicUrl: '',
    db: 'Physisch getrennte, eigenständige RADAR-Supabase-Instanz',
  },
  {
    name: 'Hetzner EU Redundanz- & Relay-Knoten (6.2b/c)',
    role: 'STARTTLS-Mail-Relay (sonar-relay.agenturbooster.de), FTPS-Standby-Frontends & AES-256-Offsite-Backup',
    url: '',
    publicUrl: '',
    db: 'Hetzner Falkenstein DE (Storage Box BX11 + Webhosting M · 0,00 € Zusatzkosten)',
  },
];

const techStyles = `
  .tc-wrap { padding: 1.75rem; background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); border-top: 4px solid var(--mgmt-blue, #0F3D6E); border-radius: 14px; min-height: 74vh; color: var(--mgmt-text, #121722); box-shadow: var(--mgmt-shadow, 0 2px 10px rgba(18,23,34,0.06)); }
  .tc-wrap-alert { border-top-color: var(--mgmt-orange, #C2410C); }
  .tc-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.8rem; }
  .tc-tabs { display: flex; gap: 0.5rem; flex-wrap: wrap; margin: 1.2rem 0; border-bottom: 1px solid var(--mgmt-border, #D6DCE5); padding-bottom: 0.85rem; }
  .tc-tab { padding: 0.52rem 1rem; border-radius: 8px; font-weight: 700; font-size: 0.84rem; cursor: pointer; background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-muted, #475569); border: 1px solid var(--mgmt-border, #D6DCE5); transition: all 0.16s ease; }
  .tc-tab:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .tc-tab-active { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); }
  .tc-tab-active:hover { background: #0B2E54; color: #FDFCF9; border-color: #0B2E54; }
  .tc-tab-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: var(--mgmt-orange, #C2410C); }
  .tc-tab-alert:hover { background: var(--mgmt-orange, #C2410C); color: #FDFCF9; border-color: var(--mgmt-orange, #C2410C); }
  .tc-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 0.8rem; margin: 1.2rem 0; }
  .tc-kpi { padding: 0.9rem 1.05rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .tc-kpi-alert { background: var(--mgmt-orange-soft, #FFF7ED); border-color: rgba(194,65,12,0.45); }
  .tc-btn { padding: 0.52rem 0.92rem; border-radius: 8px; font-weight: 600; font-size: 0.84rem; cursor: pointer; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); transition: all 0.16s ease; }
  .tc-btn:hover:not(:disabled) { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .tc-btn:disabled { opacity: 0.6; cursor: not-allowed; }
  .tc-btn-pri { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .tc-btn-pri:hover:not(:disabled) { background: #0B2E54; border-color: #0B2E54; color: #FDFCF9; }
  .tc-chip { padding: 0.3rem 0.65rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer; background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); text-decoration: none; display: inline-flex; align-items: center; gap: 0.3rem; transition: all 0.14s ease; }
  .tc-chip:hover:not(:disabled) { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .tc-chip-pri { background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .tc-chip-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.45); font-weight: 700; }
  .tc-chip-alert:hover:not(:disabled) { background: var(--mgmt-orange, #C2410C); color: #FDFCF9; border-color: var(--mgmt-orange, #C2410C); }
  .tc-card { padding: 1rem 1.15rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); display: flex; flex-direction: column; gap: 0.5rem; }
  .tc-badge { padding: 0.14rem 0.52rem; border-radius: 6px; font-size: 0.72rem; font-weight: 700; background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .tc-badge-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.45); }
  .tc-btn:focus-visible, .tc-chip:focus-visible, .tc-tab:focus-visible { outline: 2px solid var(--mgmt-focus, #0F3D6E) !important; outline-offset: 2px !important; }
`;

function isStatusOk(status: string): boolean {
  const s = String(status || '').toLowerCase();
  return s === 'ok' || s === 'healthy' || s === 'passed';
}

function statusAccent(status: string): string {
  return isStatusOk(status) ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)';
}

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || fallback)
    : fallback;
}

export default function TechControlRoom({ onDataChanged }: { onDataChanged?: () => void }) {
  const { isHqWorkspace, actorId, actorEmail, actorName } = useManagement();
  const [subTab, setSubTab] = useState<'checkups' | 'support' | 'qm' | 'security' | 'ai_costs' | 'organs' | 'radar_audit'>('checkups');
  const [costPeriod, setCostPeriod] = useState<string>(() => getCurrentBerlinPeriod());
  const [aiCostRows, setAiCostRows] = useState<AiCostSummaryRow[]>([]);
  const [aiCostLoading, setAiCostLoading] = useState<boolean>(false);
  const [aiCostError, setAiCostError] = useState<string | null>(null);
  const [logs, setLogs] = useState<SystemCheckLogRow[]>([]);
  const [techTickets, setTechTickets] = useState<TechAlertTicket[]>([]);
  const [openSupportCount, setOpenSupportCount] = useState<number>(0);
  const [overdueSupportCount, setOverdueSupportCount] = useState<number>(0);
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [deployments, setDeployments] = useState<DeploymentSummaryItem[]>([]);
  const [openRadarCount, setOpenRadarCount] = useState<number>(0);
  const [openQmRunsCount, setOpenQmRunsCount] = useState<number>(0);
  const [escalatedQmL2Count, setEscalatedQmL2Count] = useState<number>(0);
  const [isDefconLocked, setIsDefconLocked] = useState<boolean>(false);
  const [defconReason, setDefconReason] = useState<string | null>(null);
  const [activeQuarantineCount, setActiveQuarantineCount] = useState<number>(0);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningCheckup, setRunningCheckup] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadTechState = useCallback(async () => {
    if (!isHqWorkspace) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const [
        logsRes,
        ticketsRes,
        auditRes,
        radarCountRes,
        lockRes,
        quarCountRes,
        secSnapRes,
        qmOpenRes,
        qmL2Res,
      ] = await Promise.all([
        supabase.from('system_check_logs').select('*').order('created_at', { ascending: false }).limit(25),
        supabase
          .from('support_tickets')
          .select('id, subject, ticket_type, status, sla_class, sla_due_at, created_at')
          .not('status', 'in', '("closed","resolved")')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('management_audit_log')
          .select('id, actor_email, actor_name, domain, action, summary, created_at')
          .eq('workspace_id', HQ_WORKSPACE_ID)
          .order('created_at', { ascending: false })
          .limit(40),
        supabase
          .from('ai_update_radar_items')
          .select('id', { count: 'exact', head: true })
          .not('status', 'in', '("umgesetzt","ignoriert")'),
        supabase
          .from('sonar_security_lockdown_state')
          .select('is_locked_down, reason')
          .eq('id', 'global')
          .maybeSingle(),
        supabase
          .from('sonar_tenant_quarantine')
          .select('id', { count: 'exact', head: true })
          .eq('is_quarantined', true),
        supabase.rpc('hq_get_security_defense_snapshot'),
        supabase
          .from('qm_check_runs')
          .select('id', { count: 'exact', head: true })
          .eq('workspace_id', HQ_WORKSPACE_ID)
          .not('status', 'in', '("completed_ok","completed_with_errors")'),
        supabase
          .from('qm_check_runs')
          .select('id', { count: 'exact', head: true })
          .eq('workspace_id', HQ_WORKSPACE_ID)
          .gte('escalation_level', 2)
          .not('status', 'in', '("completed_ok","completed_with_errors")'),
      ]);

      if (logsRes.error) throw logsRes.error;
      setLogs((logsRes.data as SystemCheckLogRow[]) || []);

      const openTickets = (ticketsRes.data as TechAlertTicket[]) || [];
      setOpenSupportCount(openTickets.length);
      setOverdueSupportCount(
        openTickets.filter((t) => Boolean(t.sla_due_at && new Date(t.sla_due_at).getTime() < Date.now())).length
      );
      setTechTickets(
        openTickets.filter(
          (t) =>
            t.subject.toUpperCase().includes('SONAR-TECH') ||
            t.ticket_type.toLowerCase().includes('tech') ||
            t.ticket_type.toLowerCase().includes('system') ||
            t.subject.toLowerCase().includes('reparatur')
        )
      );
      setAuditEntries((auditRes.data as AuditLogEntry[]) || []);
      setOpenRadarCount(radarCountRes.error ? 0 : Number(radarCountRes.count || 0));
      setOpenQmRunsCount(qmOpenRes.error ? 0 : Number(qmOpenRes.count || 0));
      setEscalatedQmL2Count(qmL2Res.error ? 0 : Number(qmL2Res.count || 0));
      setIsDefconLocked(!lockRes.error && Boolean(lockRes.data?.is_locked_down));
      setDefconReason(!lockRes.error && lockRes.data?.reason ? String(lockRes.data.reason) : null);
      setActiveQuarantineCount(quarCountRes.error ? 0 : Number(quarCountRes.count || 0));

      const snapObj =
        !secSnapRes.error && secSnapRes.data && typeof secSnapRes.data === 'object'
          ? (secSnapRes.data as Record<string, unknown>)
          : null;
      setDeployments(
        snapObj && Array.isArray(snapObj.deployments)
          ? (snapObj.deployments as DeploymentSummaryItem[])
          : []
      );
    } catch (err: unknown) {
      setErrorMsg(errMsg(err, 'Technik-Protokolle konnten nicht geladen werden.'));
    } finally {
      setLoading(false);
    }
  }, [isHqWorkspace]);

  const loadAiCosts = useCallback(
    async (periodOverride?: string) => {
      if (!isHqWorkspace) return;
      const targetPeriod = (periodOverride ?? costPeriod).trim() || getCurrentBerlinPeriod();
      setAiCostLoading(true);
      setAiCostError(null);
      try {
        const { data, error } = await supabase.rpc('hq_get_ai_cost_summary', {
          p_billing_period: targetPeriod,
        });
        if (error) throw error;
        const rows = Array.isArray(data)
          ? data.map((r: Record<string, unknown>) => ({
              user_id: r.user_id ? String(r.user_id) : null,
              billing_period: String(r.billing_period || targetPeriod),
              organ: String(r.organ || 'cockpit'),
              calls_total: Number(r.calls_total || 0),
              calls_byok: Number(r.calls_byok || 0),
              calls_failover: Number(r.calls_failover || 0),
              calls_rollback: Number(r.calls_rollback || 0),
              input_tokens: Number(r.input_tokens || 0),
              output_tokens: Number(r.output_tokens || 0),
              cache_read_tokens: Number(r.cache_read_tokens || 0),
              total_cost_eur: Number(r.total_cost_eur || 0),
              scans_charged: Number(r.scans_charged || 0),
              warroom_charged: Number(r.warroom_charged || 0),
            }))
          : [];
        setAiCostRows(rows);
      } catch (err: unknown) {
        setAiCostError(errMsg(err, 'KI-Kostenbuch konnte nicht geladen werden.'));
      } finally {
        setAiCostLoading(false);
      }
    },
    [isHqWorkspace, costPeriod]
  );

  useEffect(() => {
    loadTechState();
  }, [loadTechState]);

  useEffect(() => {
    if (isHqWorkspace && subTab === 'ai_costs') {
      loadAiCosts(costPeriod);
    }
  }, [isHqWorkspace, subTab, costPeriod, loadAiCosts]);

  if (!isHqWorkspace) {
    return (
      <div className="fade-in tc-wrap">
        <style>{techStyles}</style>
        <h2 style={{ margin: 0, color: 'var(--mgmt-orange, #C2410C)' }}>
          Flügel B ist exklusiv für das SONAR HQ reserviert
        </h2>
        <p style={{ color: 'var(--mgmt-muted, #475569)', marginTop: '0.75rem' }}>
          System-Diagnose, Support-Leitstand, QM-/ISMS-Engine, DEFCON-Notfallschalter, Organ-Registry und KI-/Infrastruktur-Überwachung sind nur im HQ-Workspace sichtbar.
        </p>
      </div>
    );
  }

  const handleRunManualCheckup = async () => {
    setRunningCheckup(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke('sonar-system-checkup', {
        body: { trigger_mode: 'manual_management_hq', requested_by: actorEmail },
      });
      if (error) throw error;

      const protoNum = data?.protocol_number || data?.protocol?.protocol_number || null;
      const protoStatus = data?.overall_status || data?.protocol?.overall_status || 'fertig';

      await supabase.from('management_audit_log').insert([
        {
          workspace_id: HQ_WORKSPACE_ID,
          actor_id: actorId,
          actor_email: actorEmail || null,
          actor_name: actorName || null,
          domain: 'tech',
          action: 'run_system_checkup',
          entity_type: 'system_check_log',
          entity_id: protoNum,
          summary: `Manueller 7-Säulen-Check-up inkl. Deployment-Drift & Hetzner-Relay aus der Technik-Leitwarte ausgeführt (${protoStatus}).`,
        },
      ]);

      setFeedbackMsg(
        `7-Säulen-System-Check-up abgeschlossen${protoNum ? ` (Protokoll ${protoNum})` : ''}.`
      );
      await loadTechState();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(errMsg(err, 'Manueller System-Check-up fehlgeschlagen.'));
    } finally {
      setRunningCheckup(false);
    }
  };

  const handlePromoteAlertToTask = async (ticket: TechAlertTicket) => {
    const { error } = await supabase.from('tasks').insert([
      {
        workspace_id: HQ_WORKSPACE_ID,
        title: `[TECH-ALARM] ${ticket.subject}`,
        description: `Übernommen aus System-Warnung (${ticket.ticket_type}) vom ${new Date(ticket.created_at).toLocaleString('de-DE')}.`,
        priority: 'critical',
        status: 'open',
        assigned_to: actorId,
        source_organ: 'cockpit',
        source_ref_id: ticket.id,
        actor_id: actorId,
        actor_email: actorEmail || null,
      },
    ]);
    if (!error) {
      setFeedbackMsg(`Warnung "${ticket.subject}" als kritische Tech-Aufgabe angelegt.`);
      onDataChanged?.();
    }
  };

  const handleResolveTechTicket = async (ticket: TechAlertTicket) => {
    const { error } = await supabase
      .from('support_tickets')
      .update({ status: 'resolved', unread_by_owner: false, updated_at: new Date().toISOString() })
      .eq('id', ticket.id);
    if (!error) {
      setFeedbackMsg(`Tech-Warnung "${ticket.subject}" als behoben quittiert.`);
      await loadTechState();
      onDataChanged?.();
    }
  };

  // 1-Klick-JSON-Download der Prüfdetails eines System-Check-up-Protokolls (Stufe 1.4j)
  const handleDownloadCheckupJson = (log: SystemCheckLogRow) => {
    try {
      const payload = {
        protocol_number: log.protocol_number,
        created_at: log.created_at,
        trigger_mode: log.trigger_mode,
        overall_status: log.overall_status,
        duration_ms: log.duration_ms,
        summary_text: log.summary_text,
        checks: log.checks_detail,
        self_healing: log.self_healing_actions,
      };
      const jsonString = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const safeProto = String(log.protocol_number || log.id || 'checkup')
        .replace(/[^a-zA-Z0-9_-]/g, '_');
      const link = document.createElement('a');
      link.href = url;
      link.download = `pruefdetails_${safeProto}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setFeedbackMsg(`Prüfdetails als pruefdetails_${safeProto}.json heruntergeladen.`);
    } catch (err: unknown) {
      setErrorMsg(errMsg(err, 'JSON-Download der Prüfdetails fehlgeschlagen.'));
    }
  };

  const latest = logs[0] || null;
  const totalAutoHealed = logs.reduce((s, l) => s + Number(l.auto_healed_count || 0), 0);
  const unreachableDeployments = deployments.filter((d) => d.drift_status === 'unreachable');
  const driftedDeployments = deployments.filter((d) => d.drift_status === 'drift_detected');
  const syncedDeploymentsCount = deployments.filter((d) => d.drift_status === 'synced').length;
  const deploymentAlertCount = unreachableDeployments.length + driftedDeployments.length;
  const aiTotalCostEur = aiCostRows.reduce((s, r) => s + r.total_cost_eur, 0);
  const aiTotalCalls = aiCostRows.reduce((s, r) => s + r.calls_total, 0);
  const aiTotalFailovers = aiCostRows.reduce((s, r) => s + r.calls_failover, 0);
  const aiTotalRollbacks = aiCostRows.reduce((s, r) => s + r.calls_rollback, 0);
  const aiTotalInputTokens = aiCostRows.reduce((s, r) => s + r.input_tokens, 0);
  const aiTotalOutputTokens = aiCostRows.reduce((s, r) => s + r.output_tokens, 0);
  const aiTotalCacheTokens = aiCostRows.reduce((s, r) => s + r.cache_read_tokens, 0);
  const aiTotalScansCharged = aiCostRows.reduce((s, r) => s + r.scans_charged, 0);
  const aiTotalWarroomCharged = aiCostRows.reduce((s, r) => s + r.warroom_charged, 0);

  return (
    <div className={`fade-in tc-wrap ${isDefconLocked || escalatedQmL2Count > 0 ? 'tc-wrap-alert' : ''}`}>
      <style>{techStyles}</style>

      {isDefconLocked && (
        <div
          role="alert"
          className="tc-between"
          style={{
            marginBottom: '1.1rem',
            padding: '0.85rem 1.1rem',
            borderRadius: '10px',
            background: 'var(--mgmt-orange-soft, #FFF7ED)',
            border: '2px solid var(--mgmt-orange, #C2410C)',
            color: 'var(--mgmt-orange, #C2410C)',
          }}
        >
          <div style={{ fontSize: '0.88rem' }}>
            <strong>DEFCON LOCKDOWN AKTIV („HAUS IST DICHT“)</strong>
            {defconReason ? ` – ${defconReason}` : ' – Alle externen Zugänge & Exporte sind eingefroren.'}
          </div>
          <button type="button" className="tc-chip tc-chip-alert" onClick={() => setSubTab('security')}>
            Zum Notfall-Leitstand
          </button>
        </div>
      )}

      {escalatedQmL2Count > 0 && (
        <div
          role="alert"
          className="tc-between"
          style={{
            marginBottom: '1.1rem',
            padding: '0.85rem 1.1rem',
            borderRadius: '10px',
            background: '#FEF2F2',
            border: '2px solid #DC2626',
            color: '#991B1B',
          }}
        >
          <div style={{ fontSize: '0.86rem' }}>
            <strong>QM-AUDIT-BLOCKER (STUFE 2 ROT):</strong> {escalatedQmL2Count} überfällige(r) Pflicht-Prüflauf/Läufe warten auf 1-Klick-Quittierung.
          </div>
          <button type="button" className="tc-chip tc-chip-alert" onClick={() => setSubTab('qm')}>
            Jetzt abhaken
          </button>
        </div>
      )}

      {deploymentAlertCount > 0 && (
        <div
          role="alert"
          className="tc-between"
          style={{
            marginBottom: '1.1rem',
            padding: '0.8rem 1.05rem',
            borderRadius: '10px',
            background: 'var(--mgmt-orange-soft, #FFF7ED)',
            border: '1px solid var(--mgmt-orange, #C2410C)',
            color: 'var(--mgmt-orange, #C2410C)',
          }}
        >
          <div style={{ fontSize: '0.84rem' }}>
            <strong>
              {unreachableDeployments.length > 0
                ? `${unreachableDeployments.length} Dienst(e) nicht erreichbar`
                : `Deployment-Drift erkannt (${driftedDeployments.length})`}
              :
            </strong>{' '}
            {[...unreachableDeployments, ...driftedDeployments]
              .map((d) => d.service_key)
              .slice(0, 6)
              .join(', ')}
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button type="button" className="tc-chip tc-chip-alert" onClick={() => setSubTab('security')}>
              Drift-Wächter öffnen
            </button>
            <button type="button" disabled={runningCheckup} className="tc-chip" onClick={handleRunManualCheckup}>
              Neu abgleichen
            </button>
          </div>
        </div>
      )}

      <div className="tc-between">
        <div>
          <h2 style={{ margin: 0, color: 'var(--mgmt-blue, #0F3D6E)', fontSize: '1.5rem', fontWeight: 700 }}>
            Flügel B: Technische Leitwarte &amp; Organ-Überwachung
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)' }}>
            7-Säulen Art. 32 DSGVO Diagnose · Zentraler Support-Leitstand (SLA) · Autarke QM-/ISMS-Engine · Drift-Wächter · DEFCON &amp; KI-Radar
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button type="button" className="tc-btn" onClick={loadTechState}>
            Aktualisieren
          </button>
          <button type="button" disabled={runningCheckup} className="tc-btn tc-btn-pri" onClick={handleRunManualCheckup}>
            {runningCheckup ? 'Prüft 7 Säulen...' : '7-Säulen-Check-up jetzt starten'}
          </button>
        </div>
      </div>

      <div className="tc-kpis">
        <div className={`tc-kpi ${isDefconLocked || activeQuarantineCount > 0 ? 'tc-kpi-alert' : ''}`}>
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Sicherheits-Status
          </div>
          <div
            style={{
              fontSize: '1.25rem',
              fontWeight: 800,
              color: isDefconLocked || activeQuarantineCount > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
              marginTop: '0.2rem',
            }}
          >
            {isDefconLocked ? 'HAUS DICHT' : activeQuarantineCount > 0 ? `${activeQuarantineCount} Quarantäne` : 'NORMAL'}
          </div>
        </div>

        <div
          className={`tc-kpi ${overdueSupportCount > 0 ? 'tc-kpi-alert' : ''}`}
          style={{ cursor: 'pointer' }}
          onClick={() => setSubTab('support')}
          title="Zum zentralen Support- & Störungs-Leitstand (SLA P1–P4) springen"
        >
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Support &amp; Störungen
          </div>
          <div
            style={{
              fontSize: '1.25rem',
              fontWeight: 800,
              color: overdueSupportCount > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
              marginTop: '0.2rem',
            }}
          >
            {overdueSupportCount > 0
              ? `${overdueSupportCount} SLA-ALARM`
              : openSupportCount > 0
              ? `${openSupportCount} OFFEN`
              : 'ALLES OK'}
          </div>
        </div>

        <div
          className={`tc-kpi ${escalatedQmL2Count > 0 ? 'tc-kpi-alert' : ''}`}
          style={{ cursor: 'pointer' }}
          onClick={() => setSubTab('qm')}
          title="Zu den 1-Klick-QM-Protokollen & dem Mittwoch-15-Uhr-Sirenen-Test springen"
        >
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            QM-Protokolle (ISO)
          </div>
          <div
            style={{
              fontSize: '1.25rem',
              fontWeight: 800,
              color: escalatedQmL2Count > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
              marginTop: '0.2rem',
            }}
          >
            {escalatedQmL2Count > 0
              ? `${escalatedQmL2Count} ESKALATION`
              : openQmRunsCount > 0
              ? `${openQmRunsCount} OFFEN`
              : 'ALLES OK'}
          </div>
        </div>

        <div className={`tc-kpi ${latest && !isStatusOk(latest.overall_status) ? 'tc-kpi-alert' : ''}`}>
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Letzter Systemstatus
          </div>
          <div
            style={{
              fontSize: '1.25rem',
              fontWeight: 800,
              color: latest ? statusAccent(latest.overall_status) : 'var(--mgmt-muted, #475569)',
              marginTop: '0.2rem',
            }}
          >
            {latest ? latest.overall_status.toUpperCase() : 'NOCH KEIN LOG'}
          </div>
        </div>

        <div className="tc-kpi">
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Letzte Prüfbilanz
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.2rem' }}>
            {latest ? `${latest.passed_checks}/${latest.total_checks} OK` : '–'}
          </div>
        </div>

        <div
          className={`tc-kpi ${deploymentAlertCount > 0 ? 'tc-kpi-alert' : ''}`}
          style={{ cursor: 'pointer' }}
          onClick={() => setSubTab('security')}
          title="Zum GitHub-Vercel-Supabase Deployment-Drift-Wächter springen"
        >
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Deployment-Sync
          </div>
          <div
            style={{
              fontSize: '1.25rem',
              fontWeight: 800,
              color:
                deploymentAlertCount > 0
                  ? 'var(--mgmt-orange, #C2410C)'
                  : deployments.length > 0
                  ? 'var(--mgmt-blue, #0F3D6E)'
                  : 'var(--mgmt-muted, #475569)',
              marginTop: '0.2rem',
            }}
          >
            {unreachableDeployments.length > 0
              ? `${unreachableDeployments.length} OFFLINE`
              : driftedDeployments.length > 0
              ? `${driftedDeployments.length} DRIFT`
              : deployments.length > 0
              ? `${syncedDeploymentsCount}/${deployments.length} SYNC`
              : '–'}
          </div>
        </div>

        <div className="tc-kpi">
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Auto-Heilungen (25)
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.2rem' }}>
            {totalAutoHealed} geheilt
          </div>
        </div>

        <div className={`tc-kpi ${techTickets.length > 0 ? 'tc-kpi-alert' : ''}`}>
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            [SONAR-TECH] / KI-Radar
          </div>
          <div
            style={{
              fontSize: '1.25rem',
              fontWeight: 800,
              color: techTickets.length > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
              marginTop: '0.2rem',
            }}
          >
            {techTickets.length} / {openRadarCount}
          </div>
        </div>
      </div>

      <div className="tc-tabs">
        <button
          type="button"
          className={`tc-tab ${subTab === 'checkups' ? 'tc-tab-active' : ''}`}
          onClick={() => setSubTab('checkups')}
        >
          Diagnose- &amp; Selbstheilungs-Logs ({logs.length})
        </button>
        <button
          type="button"
          className={`tc-tab ${
            subTab === 'support' ? 'tc-tab-active' : overdueSupportCount > 0 ? 'tc-tab-alert' : ''
          }`}
          onClick={() => setSubTab('support')}
        >
          Support &amp; Störungen{openSupportCount > 0 ? ` (${openSupportCount})` : ''}
        </button>
        <button
          type="button"
          className={`tc-tab ${
            subTab === 'qm' ? 'tc-tab-active' : escalatedQmL2Count > 0 ? 'tc-tab-alert' : ''
          }`}
          onClick={() => setSubTab('qm')}
        >
          QM-Protokolle &amp; Sirenen-Test{openQmRunsCount > 0 ? ` (${openQmRunsCount})` : ''}
        </button>
        <button
          type="button"
          className={`tc-tab ${
            subTab === 'security'
              ? 'tc-tab-active'
              : isDefconLocked || deploymentAlertCount > 0
              ? 'tc-tab-alert'
              : ''
          }`}
          onClick={() => setSubTab('security')}
        >
          Sicherheit, DEFCON &amp; Drift-Wächter
          {activeQuarantineCount + deploymentAlertCount > 0
            ? ` (${activeQuarantineCount + deploymentAlertCount})`
            : ''}
        </button>
        <button
          type="button"
          className={`tc-tab ${subTab === 'ai_costs' ? 'tc-tab-active' : ''}`}
          onClick={() => setSubTab('ai_costs')}
        >
          KI-Kostenbuch ({costPeriod})
        </button>
        <button
          type="button"
          className={`tc-tab ${subTab === 'organs' ? 'tc-tab-active' : ''}`}
          onClick={() => setSubTab('organs')}
        >
          Organ- &amp; Redundanz-Registry ({ORGAN_REGISTRY.length})
        </button>
        <button
          type="button"
          className={`tc-tab ${subTab === 'radar_audit' ? 'tc-tab-active' : ''}`}
          onClick={() => setSubTab('radar_audit')}
        >
          Tech-Mail / KI-Radar ({openRadarCount}) &amp; HQ-Audit ({auditEntries.length})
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

      {techTickets.length > 0 && subTab !== 'support' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1.2rem' }}>
          {techTickets.map((t) => (
            <div
              key={t.id}
              className="tc-card"
              style={{
                borderLeft: '4px solid var(--mgmt-orange, #C2410C)',
                background: 'var(--mgmt-orange-soft, #FFF7ED)',
                borderColor: 'rgba(194,65,12,0.4)',
              }}
            >
              <div className="tc-between">
                <div>
                  <strong style={{ color: 'var(--mgmt-orange, #C2410C)' }}>{t.subject}</strong>
                  <div style={{ fontSize: '0.76rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.15rem' }}>
                    Gemeldet am {new Date(t.created_at).toLocaleString('de-DE')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button type="button" className="tc-chip" onClick={() => handlePromoteAlertToTask(t)}>
                    + Tech-Aufgabe
                  </button>
                  <button type="button" className="tc-chip tc-chip-pri" onClick={() => handleResolveTechTicket(t)}>
                    Behoben
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {loading && subTab === 'checkups' ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--mgmt-muted, #475569)' }}>
          Lade Technik-Leitwarte...
        </div>
      ) : subTab === 'support' ? (
        <SupportControlPanel
          onDataChanged={() => {
            loadTechState();
            onDataChanged?.();
          }}
          onFeedback={(msg) => {
            setErrorMsg(null);
            setFeedbackMsg(msg);
          }}
          onError={(msg) => setErrorMsg(msg)}
        />
      ) : subTab === 'qm' ? (
        <QmControlPanel
          onDataChanged={() => {
            loadTechState();
            onDataChanged?.();
          }}
          onFeedback={(msg) => {
            setErrorMsg(null);
            setFeedbackMsg(msg);
          }}
          onError={(msg) => setErrorMsg(msg)}
        />
      ) : subTab === 'security' ? (
        <SecurityDefensePanel
          onDataChanged={() => {
            loadTechState();
            onDataChanged?.();
          }}
          onFeedback={(msg) => {
            setErrorMsg(null);
            setFeedbackMsg(msg);
          }}
          onError={(msg) => setErrorMsg(msg)}
        />
      ) : subTab === 'checkups' ? (
        logs.length === 0 ? (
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
            Noch keine Einträge in system_check_logs sichtbar.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {logs.map((log) => {
              const isOpen = expandedLogId === log.id;
              const col = statusAccent(log.overall_status);
              const ok = isStatusOk(log.overall_status);
              return (
                <div key={log.id} className="tc-card" style={{ borderLeft: `4px solid ${col}` }}>
                  <div className="tc-between">
                    <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span
                        className={`tc-badge ${ok ? '' : 'tc-badge-alert'}`}
                        style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                      >
                        {log.protocol_number}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted, #475569)' }}>
                        {new Date(log.created_at).toLocaleString('de-DE')} · Modus: {log.trigger_mode}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted, #475569)' }}>
                        ({log.duration_ms} ms · Geheilt: {log.auto_healed_count})
                      </span>
                      {log.alert_task_id && <span className="tc-badge">Auto-Task im HQ</span>}
                    </div>
                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="tc-chip tc-chip-pri"
                        onClick={() => handleDownloadCheckupJson(log)}
                        title="Vollständige Prüfdetails als JSON-Datei herunterladen"
                      >
                        JSON laden
                      </button>
                      <button type="button" className="tc-chip" onClick={() => setExpandedLogId(isOpen ? null : log.id)}>
                        {isOpen ? 'Details schließen' : 'Prüfdetails'}
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.88rem', color: 'var(--mgmt-text, #121722)' }}>{log.summary_text}</div>
                  {isOpen && (
                    <pre
                      style={{
                        margin: 0,
                        padding: '0.85rem',
                        borderRadius: '8px',
                        background: 'var(--mgmt-surface, #FDFCF9)',
                        border: '1px solid var(--mgmt-border, #D6DCE5)',
                        color: 'var(--mgmt-text, #121722)',
                        fontSize: '0.75rem',
                        overflowX: 'auto',
                      }}
                    >
                      {JSON.stringify({ checks: log.checks_detail, self_healing: log.self_healing_actions }, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : subTab === 'ai_costs' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="tc-card">
            <div className="tc-between">
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
                  Internes KI-Kostenbuch pro Mandant (Stufe 4.8)
                </h3>
                <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.2rem' }}>
                  Strikte HQ-Ansicht (nur Jens &amp; Nico). Zeigt reale API-Token-Kosten in EUR gegen abgerechnete Einheiten – Kunden sehen diese Rohkosten niemals.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <label
                  htmlFor="tc-ai-cost-period"
                  style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--mgmt-muted, #475569)' }}
                >
                  Abrechnungsmonat:
                </label>
                <input
                  id="tc-ai-cost-period"
                  type="month"
                  value={costPeriod}
                  onChange={(e) => setCostPeriod(e.target.value)}
                  style={{
                    padding: '0.4rem 0.65rem',
                    borderRadius: '8px',
                    border: '1px solid var(--mgmt-border, #D6DCE5)',
                    background: 'var(--mgmt-surface, #FDFCF9)',
                    color: 'var(--mgmt-text, #121722)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                  }}
                />
                <button
                  type="button"
                  className="tc-btn"
                  disabled={aiCostLoading}
                  onClick={() => loadAiCosts(costPeriod)}
                >
                  {aiCostLoading ? 'Lädt...' : 'Aktualisieren'}
                </button>
              </div>
            </div>
          </div>

          <div className="tc-kpis" style={{ margin: 0 }}>
            <div className="tc-kpi">
              <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700 }}>
                API-Kosten ({costPeriod})
              </div>
              <div style={{ fontSize: '1.28rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.2rem' }}>
                {aiTotalCostEur.toLocaleString('de-DE', { minimumFractionDigits: 4, maximumFractionDigits: 4 })} €
              </div>
            </div>
            <div className={`tc-kpi ${aiTotalRollbacks > 0 ? 'tc-kpi-alert' : ''}`}>
              <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700 }}>
                Aufrufe (Failover / Rollback)
              </div>
              <div
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  color: aiTotalRollbacks > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
                  marginTop: '0.2rem',
                }}
              >
                {aiTotalCalls} ({aiTotalFailovers} / {aiTotalRollbacks})
              </div>
            </div>
            <div className="tc-kpi">
              <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700 }}>
                Tokens (In / Out / Cache)
              </div>
              <div style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--mgmt-text, #121722)', marginTop: '0.32rem' }}>
                {aiTotalInputTokens.toLocaleString('de-DE')} / {aiTotalOutputTokens.toLocaleString('de-DE')} /{' '}
                {aiTotalCacheTokens.toLocaleString('de-DE')}
              </div>
            </div>
            <div className="tc-kpi">
              <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700 }}>
                Berechnet (Scans / War-Room)
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.2rem' }}>
                {aiTotalScansCharged} / {aiTotalWarroomCharged}
              </div>
            </div>
          </div>

          {aiCostError && (
            <div
              role="alert"
              style={{
                padding: '0.75rem 1rem',
                borderRadius: '10px',
                background: 'var(--mgmt-orange-soft, #FFF7ED)',
                border: '1px solid var(--mgmt-orange, #C2410C)',
                color: 'var(--mgmt-orange, #C2410C)',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              {aiCostError}
            </div>
          )}

          {aiCostLoading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--mgmt-muted, #475569)' }}>
              Lade KI-Kostenbuch für {costPeriod}...
            </div>
          ) : aiCostRows.length === 0 ? (
            <div
              style={{
                padding: '2rem',
                textAlign: 'center',
                color: 'var(--mgmt-muted, #475569)',
                background: 'var(--mgmt-bg, #F4F3EE)',
                border: '1px solid var(--mgmt-border, #D6DCE5)',
                borderRadius: '12px',
              }}
            >
              Für {costPeriod} liegen noch keine Einträge in public.tenant_ai_token_ledger vor.
            </div>
          ) : (
            <div
              style={{
                overflowX: 'auto',
                borderRadius: '12px',
                border: '1px solid var(--mgmt-border, #D6DCE5)',
                background: 'var(--mgmt-surface, #FDFCF9)',
              }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', minWidth: '780px' }}>
                <thead>
                  <tr
                    style={{
                      background: 'var(--mgmt-bg, #F4F3EE)',
                      borderBottom: '1px solid var(--mgmt-border, #D6DCE5)',
                      color: 'var(--mgmt-muted, #475569)',
                      textAlign: 'left',
                    }}
                  >
                    <th style={{ padding: '0.68rem 0.85rem' }}>Mandant (User-ID)</th>
                    <th style={{ padding: '0.68rem 0.7rem' }}>Organ</th>
                    <th style={{ padding: '0.68rem 0.7rem', textAlign: 'right' }}>Aufrufe</th>
                    <th style={{ padding: '0.68rem 0.7rem', textAlign: 'right' }}>BYOK</th>
                    <th style={{ padding: '0.68rem 0.7rem', textAlign: 'right' }}>Failover / Rollb.</th>
                    <th style={{ padding: '0.68rem 0.7rem', textAlign: 'right' }}>Input / Output / Cache</th>
                    <th style={{ padding: '0.68rem 0.7rem', textAlign: 'right' }}>Scans / WR</th>
                    <th style={{ padding: '0.68rem 0.85rem', textAlign: 'right' }}>Kosten (EUR)</th>
                  </tr>
                </thead>
                <tbody>
                  {aiCostRows.map((row, idx) => {
                    const isOwner = row.user_id === 'ea175141-2c03-4f93-ba1b-392570229cb2';
                    const shortUid = row.user_id
                      ? isOwner
                        ? 'Owner (Jens)'
                        : `${row.user_id.slice(0, 8)}...`
                      : 'System';
                    return (
                      <tr
                        key={`${row.user_id || 'sys'}_${row.organ}_${idx}`}
                        style={{ borderBottom: '1px solid var(--mgmt-border, #D6DCE5)' }}
                      >
                        <td
                          style={{
                            padding: '0.65rem 0.85rem',
                            fontFamily: isOwner ? 'inherit' : 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontWeight: isOwner ? 700 : 500,
                            color: 'var(--mgmt-text, #121722)',
                          }}
                          title={row.user_id || 'System'}
                        >
                          {shortUid}
                        </td>
                        <td style={{ padding: '0.65rem 0.7rem' }}>
                          <span className="tc-badge">{row.organ}</span>
                        </td>
                        <td style={{ padding: '0.65rem 0.7rem', textAlign: 'right', fontWeight: 700 }}>
                          {row.calls_total}
                        </td>
                        <td style={{ padding: '0.65rem 0.7rem', textAlign: 'right' }}>{row.calls_byok}</td>
                        <td
                          style={{
                            padding: '0.65rem 0.7rem',
                            textAlign: 'right',
                            color: row.calls_rollback > 0 ? 'var(--mgmt-orange, #C2410C)' : 'inherit',
                            fontWeight: row.calls_rollback > 0 ? 700 : 400,
                          }}
                        >
                          {row.calls_failover} / {row.calls_rollback}
                        </td>
                        <td
                          style={{
                            padding: '0.65rem 0.7rem',
                            textAlign: 'right',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontSize: '0.76rem',
                          }}
                        >
                          {row.input_tokens.toLocaleString('de-DE')} / {row.output_tokens.toLocaleString('de-DE')} /{' '}
                          {row.cache_read_tokens.toLocaleString('de-DE')}
                        </td>
                        <td style={{ padding: '0.65rem 0.7rem', textAlign: 'right' }}>
                          {row.scans_charged} / {row.warroom_charged}
                        </td>
                        <td
                          style={{
                            padding: '0.65rem 0.85rem',
                            textAlign: 'right',
                            fontWeight: 800,
                            color: 'var(--mgmt-blue, #0F3D6E)',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          }}
                        >
                          {row.total_cost_eur.toLocaleString('de-DE', {
                            minimumFractionDigits: 4,
                            maximumFractionDigits: 4,
                          })}{' '}
                          €
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : subTab === 'organs' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '0.9rem' }}>
          {ORGAN_REGISTRY.map((org) => (
            <div
              key={org.name}
              className="tc-card"
              style={{ borderTop: '3px solid var(--mgmt-blue, #0F3D6E)' }}
            >
              <strong style={{ fontSize: '0.98rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>{org.name}</strong>
              <div style={{ fontSize: '0.84rem', color: 'var(--mgmt-text, #121722)' }}>{org.role}</div>
              <div
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--mgmt-muted, #475569)',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                }}
              >
                {org.db}
              </div>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                {org.url && (
                  <a href={org.url} target="_blank" rel="noopener noreferrer" className="tc-chip tc-chip-pri">
                    Primär (Vercel)
                  </a>
                )}
                {org.standbyUrl && (
                  <a href={org.standbyUrl} target="_blank" rel="noopener noreferrer" className="tc-chip">
                    Standby (Hetzner EU)
                  </a>
                )}
                {org.publicUrl && (
                  <a href={org.publicUrl} target="_blank" rel="noopener noreferrer" className="tc-chip">
                    Produktseite
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '1.2rem' }}>
          <AiUpdateRadarPanel
            onDataChanged={() => {
              loadTechState();
              onDataChanged?.();
            }}
            onFeedback={(msg) => {
              setErrorMsg(null);
              setFeedbackMsg(msg);
            }}
            onError={(msg) => setErrorMsg(msg)}
          />

          <h3 style={{ margin: '0.4rem 0 0 0', fontSize: '1rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
            HQ Actor-Audit-Stream (Transparenz Jens &amp; Nico)
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {auditEntries.map((a) => (
              <div key={a.id} className="tc-card" style={{ padding: '0.75rem 1rem' }}>
                <div className="tc-between">
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--mgmt-text, #121722)' }}>
                    {a.summary}
                  </span>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      color: 'var(--mgmt-muted, #475569)',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    }}
                  >
                    [{a.domain.toUpperCase()}] {a.actor_name || a.actor_email || 'System'} ·{' '}
                    {new Date(a.created_at).toLocaleString('de-DE')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
