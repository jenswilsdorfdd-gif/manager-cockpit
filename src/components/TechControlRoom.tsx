import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';
import AiUpdateRadarPanel from './AiUpdateRadarPanel';
import SecurityDefensePanel from './SecurityDefensePanel';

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
  color: string;
}

const ORGAN_REGISTRY: OrganRegistryItem[] = [
  {
    name: 'SONAR MANAGERCOCKPIT (Gehirn)',
    role: 'Zentrale Steuerung, CRM, eigene ZUGFeRD-Buchhaltung, SaaS-Lizenzen & Technik-Leitwarte',
    url: 'https://management.sonar-hub.de',
    standbyUrl: 'https://management-standby.agenturbooster.de',
    publicUrl: 'https://sonar-hub.de',
    db: 'Geteilte Supabase-Instanz (Workspace-RLS + Actor-Audit + /build-meta.json)',
    color: '#ec4899',
  },
  {
    name: 'SONAR COCKPIT (Organ 1)',
    role: 'Akten, Triage, 4-Stationen-War-Room, Cloud-Fax, Inbound-Mail & Kontingentampel',
    url: 'https://cockpit.sonar-hub.de',
    standbyUrl: 'https://cockpit-standby.agenturbooster.de',
    publicUrl: 'https://sonar-hub.de/cockpit',
    db: 'Geteilte Supabase-Instanz (Mandanten-/User-RLS, Crons 06:30 & 07:00 Uhr)',
    color: '#38bdf8',
  },
  {
    name: 'SONAR FÖRDERCOCKPIT (Organ 2)',
    role: '21-Stufen-BAFA-Workflow, Mandantenportal, KI-Berichte & externes Berater-SaaS',
    url: 'https://foerder.sonar-hub.de',
    standbyUrl: 'https://foerder-standby.agenturbooster.de',
    publicUrl: 'https://sonar-hub.de/foerdercockpit',
    db: 'Geteilte Supabase-Instanz (Strikte berater_tenant_id-Isolation)',
    color: '#10b981',
  },
  {
    name: 'EpicStay Partner-Workspace (Organ 3)',
    role: 'Isolierter Partner-Workspace (Manu & Laura) mit Standard-1-Klick-Förderübergabe',
    url: 'https://management.sonar-hub.de',
    publicUrl: '',
    db: 'Workspace-Container 000...002 (kein Zugriff auf HQ-Finanzen / Flügel B)',
    color: '#f59e0b',
  },
  {
    name: 'SONAR RADAR (Organ 4)',
    role: 'Sprach- & Lernplattform (radar-nihongo) inkl. Live-Sprachsimulation',
    url: '',
    publicUrl: '',
    db: 'Physisch getrennte, eigenständige RADAR-Supabase-Instanz',
    color: '#a78bfa',
  },
  {
    name: 'Hetzner EU Redundanz- & Relay-Knoten (6.2b/c)',
    role: 'STARTTLS-Mail-Relay (sonar-relay.agenturbooster.de), FTPS-Standby-Frontends & AES-256-Offsite-Backup',
    url: '',
    publicUrl: '',
    db: 'Hetzner Falkenstein DE (Storage Box BX11 + Webhosting M • 0,00 € Zusatzkosten)',
    color: '#22d3ee',
  },
];

const techStyles = `
  .tc-wrap { padding: 2rem; background: #111827; border-radius: 16px; min-height: 74vh; color: #f9fafb; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.5); border-top: 4px solid #10b981; }
  .tc-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.85rem; }
  .tc-tabs { display: flex; gap: 0.55rem; flex-wrap: wrap; margin: 1.2rem 0; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 0.85rem; }
  .tc-tab { padding: 0.55rem 1rem; border-radius: 8px; font-weight: 700; font-size: 0.84rem; cursor: pointer; background: rgba(31,41,55,0.65); color: #cbd5e1; border: 1px solid rgba(255,255,255,0.1); }
  .tc-tab-active { background: #059669; color: #fff; border-color: #34d399; }
  .tc-tab-alert { background: rgba(153,27,27,0.55); color: #fecaca; border-color: #ef4444; }
  .tc-tab-warn { background: rgba(146,64,14,0.45); color: #fde68a; border-color: #f59e0b; }
  .tc-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 0.8rem; margin: 1.2rem 0; }
  .tc-kpi { padding: 0.9rem 1.05rem; border-radius: 12px; background: rgba(31,41,55,0.6); border: 1px solid rgba(255,255,255,0.08); }
  .tc-btn { padding: 0.55rem 0.95rem; border-radius: 8px; font-weight: 600; font-size: 0.84rem; cursor: pointer; border: 1px solid rgba(255,255,255,0.14); background: #1f2937; color: #e5e7eb; }
  .tc-btn-pri { background: #059669; color: #fff; border: none; font-weight: 700; }
  .tc-chip { padding: 0.3rem 0.65rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer; background: #111827; color: #e2e8f0; border: 1px solid rgba(255,255,255,0.14); text-decoration: none; display: inline-flex; align-items: center; gap: 0.3rem; }
  .tc-card { padding: 1rem 1.15rem; border-radius: 12px; background: #1f2937; border: 1px solid rgba(255,255,255,0.08); display: flex; flex-direction: column; gap: 0.5rem; }
  .tc-btn:focus-visible, .tc-chip:focus-visible, .tc-tab:focus-visible { outline: 2px solid #00E5FF !important; outline-offset: 2px !important; }
`;

function statusColor(status: string): string {
  const s = String(status || '').toLowerCase();
  if (s === 'ok' || s === 'healthy' || s === 'passed') return '#4ade80';
  if (s.includes('warn')) return '#fbbf24';
  return '#f43f5e';
}

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || fallback)
    : fallback;
}

export default function TechControlRoom({ onDataChanged }: { onDataChanged?: () => void }) {
  const { isHqWorkspace, actorId, actorEmail, actorName } = useManagement();
  const [subTab, setSubTab] = useState<'checkups' | 'security' | 'organs' | 'radar_audit'>('checkups');
  const [logs, setLogs] = useState<SystemCheckLogRow[]>([]);
  const [techTickets, setTechTickets] = useState<TechAlertTicket[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [deployments, setDeployments] = useState<DeploymentSummaryItem[]>([]);
  const [openRadarCount, setOpenRadarCount] = useState<number>(0);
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
      const [logsRes, ticketsRes, auditRes, radarCountRes, lockRes, quarCountRes, secSnapRes] =
        await Promise.all([
          supabase.from('system_check_logs').select('*').order('created_at', { ascending: false }).limit(25),
          supabase
            .from('support_tickets')
            .select('id, subject, ticket_type, status, created_at')
            .not('status', 'in', '("closed","resolved")')
            .order('created_at', { ascending: false })
            .limit(30),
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
        ]);

      if (logsRes.error) throw logsRes.error;
      setLogs((logsRes.data as SystemCheckLogRow[]) || []);

      const openTickets = (ticketsRes.data as TechAlertTicket[]) || [];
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

  useEffect(() => {
    loadTechState();
  }, [loadTechState]);

  if (!isHqWorkspace) {
    return (
      <div className="fade-in tc-wrap">
        <style>{techStyles}</style>
        <h2 style={{ margin: 0, color: '#34d399' }}>🔒 Flügel B ist exklusiv für das SONAR HQ reserviert</h2>
        <p style={{ color: '#9ca3af', marginTop: '0.75rem' }}>
          System-Diagnose, DEFCON-Notfallschalter, Organ-Registry und KI-/Infrastruktur-Überwachung sind nur im HQ-Workspace sichtbar.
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
        `✓ 7-Säulen-System-Check-up abgeschlossen${protoNum ? ` (Protokoll ${protoNum})` : ''}.`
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
      setFeedbackMsg(`✓ Warnung "${ticket.subject}" als kritische Tech-Aufgabe angelegt.`);
      onDataChanged?.();
    }
  };

  const handleResolveTechTicket = async (ticket: TechAlertTicket) => {
    const { error } = await supabase
      .from('support_tickets')
      .update({ status: 'resolved', unread_by_owner: false, updated_at: new Date().toISOString() })
      .eq('id', ticket.id);
    if (!error) {
      setFeedbackMsg(`✓ Tech-Warnung "${ticket.subject}" als behoben quittiert.`);
      await loadTechState();
      onDataChanged?.();
    }
  };

  const latest = logs[0] || null;
  const totalAutoHealed = logs.reduce((s, l) => s + Number(l.auto_healed_count || 0), 0);
  const unreachableDeployments = deployments.filter((d) => d.drift_status === 'unreachable');
  const driftedDeployments = deployments.filter((d) => d.drift_status === 'drift_detected');
  const syncedDeploymentsCount = deployments.filter((d) => d.drift_status === 'synced').length;
  const deploymentAlertCount = unreachableDeployments.length + driftedDeployments.length;

  return (
    <div className="fade-in tc-wrap" style={isDefconLocked ? { borderTopColor: '#ef4444' } : undefined}>
      <style>{techStyles}</style>

      {isDefconLocked && (
        <div
          role="alert"
          className="tc-between"
          style={{
            marginBottom: '1.1rem',
            padding: '0.85rem 1.1rem',
            borderRadius: '10px',
            background: 'rgba(185,28,28,0.38)',
            border: '2px solid #ef4444',
            color: '#fecaca',
          }}
        >
          <div style={{ fontSize: '0.88rem' }}>
            <strong>🚨 DEFCON LOCKDOWN AKTIV („HAUS IST DICHT“)</strong>
            {defconReason ? ` – ${defconReason}` : ' – Alle externen Zugänge & Exporte sind eingefroren.'}
          </div>
          <button type="button" className="tc-chip" style={{ borderColor: '#fca5a5', color: '#ffffff' }} onClick={() => setSubTab('security')}>
            🔓 Zum Notfall-Leitstand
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
            background: unreachableDeployments.length > 0 ? 'rgba(185,28,28,0.28)' : 'rgba(180,83,9,0.26)',
            border: `1px solid ${unreachableDeployments.length > 0 ? '#f43f5e' : '#f59e0b'}`,
            color: unreachableDeployments.length > 0 ? '#fecdd3' : '#fde68a',
          }}
        >
          <div style={{ fontSize: '0.84rem' }}>
            <strong>
              {unreachableDeployments.length > 0
                ? `🚨 ${unreachableDeployments.length} Dienst(e) nicht erreichbar`
                : `🛰️ Deployment-Drift erkannt (${driftedDeployments.length})`}
              :
            </strong>{' '}
            {[...unreachableDeployments, ...driftedDeployments]
              .map((d) => d.service_key)
              .slice(0, 6)
              .join(', ')}
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button type="button" className="tc-chip" onClick={() => setSubTab('security')}>
              🛰️ Drift-Wächter öffnen
            </button>
            <button type="button" disabled={runningCheckup} className="tc-chip" onClick={handleRunManualCheckup}>
              ⚡ Neu abgleichen
            </button>
          </div>
        </div>
      )}

      <div className="tc-between">
        <div>
          <h2 style={{ margin: 0, color: '#34d399', fontSize: '1.7rem' }}>
            🛡️ Flügel B: Technische Leitwarte &amp; Organ-Überwachung
          </h2>
          <span style={{ fontSize: '0.8rem', color: '#9ca3af', fontFamily: 'monospace' }}>
            7-Säulen Art. 32 DSGVO Diagnose • GitHub-Vercel-Supabase-Drift • Hetzner-Redundanz • DEFCON &amp; KI-Radar
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button type="button" className="tc-btn" onClick={loadTechState}>↻ Aktualisieren</button>
          <button type="button" disabled={runningCheckup} className="tc-btn tc-btn-pri" onClick={handleRunManualCheckup}>
            {runningCheckup ? '⏳ Prüft 7 Säulen...' : '⚡ 7-Säulen-Check-up jetzt starten'}
          </button>
        </div>
      </div>

      <div className="tc-kpis">
        <div className="tc-kpi" style={isDefconLocked ? { borderColor: '#ef4444', background: 'rgba(153,27,27,0.3)' } : undefined}>
          <div style={{ fontSize: '0.73rem', color: '#9ca3af', textTransform: 'uppercase' }}>Sicherheits-Status</div>
          <div
            style={{
              fontSize: '1.28rem',
              fontWeight: 800,
              color: isDefconLocked ? '#f87171' : activeQuarantineCount > 0 ? '#fbbf24' : '#4ade80',
              marginTop: '0.2rem',
            }}
          >
            {isDefconLocked ? '🚨 HAUS DICHT' : activeQuarantineCount > 0 ? `🔒 ${activeQuarantineCount} Quarantäne` : '✓ NORMAL'}
          </div>
        </div>
        <div className="tc-kpi">
          <div style={{ fontSize: '0.73rem', color: '#9ca3af', textTransform: 'uppercase' }}>Letzter Systemstatus</div>
          <div style={{ fontSize: '1.28rem', fontWeight: 800, color: latest ? statusColor(latest.overall_status) : '#9ca3af', marginTop: '0.2rem' }}>
            {latest ? latest.overall_status.toUpperCase() : 'NOCH KEIN LOG'}
          </div>
        </div>
        <div className="tc-kpi">
          <div style={{ fontSize: '0.73rem', color: '#9ca3af', textTransform: 'uppercase' }}>Letzte Prüfbilanz</div>
          <div style={{ fontSize: '1.28rem', fontWeight: 800, color: '#38bdf8', marginTop: '0.2rem' }}>
            {latest ? `${latest.passed_checks}/${latest.total_checks} OK` : '–'}
          </div>
        </div>
        <div
          className="tc-kpi"
          style={{ cursor: 'pointer' }}
          onClick={() => setSubTab('security')}
          title="Zum GitHub-Vercel-Supabase Deployment-Drift-Wächter springen"
        >
          <div style={{ fontSize: '0.73rem', color: '#9ca3af', textTransform: 'uppercase' }}>Deployment-Sync</div>
          <div
            style={{
              fontSize: '1.28rem',
              fontWeight: 800,
              color:
                unreachableDeployments.length > 0
                  ? '#f43f5e'
                  : driftedDeployments.length > 0
                  ? '#fbbf24'
                  : deployments.length > 0
                  ? '#4ade80'
                  : '#9ca3af',
              marginTop: '0.2rem',
            }}
          >
            {unreachableDeployments.length > 0
              ? `🚨 ${unreachableDeployments.length} OFFLINE`
              : driftedDeployments.length > 0
              ? `⚠️ ${driftedDeployments.length} DRIFT`
              : deployments.length > 0
              ? `✓ ${syncedDeploymentsCount}/${deployments.length} SYNC`
              : '–'}
          </div>
        </div>
        <div className="tc-kpi">
          <div style={{ fontSize: '0.73rem', color: '#9ca3af', textTransform: 'uppercase' }}>Auto-Heilungen (25)</div>
          <div style={{ fontSize: '1.28rem', fontWeight: 800, color: '#a78bfa', marginTop: '0.2rem' }}>{totalAutoHealed} geheilt</div>
        </div>
        <div className="tc-kpi">
          <div style={{ fontSize: '0.73rem', color: '#9ca3af', textTransform: 'uppercase' }}>[SONAR-TECH] / KI-Radar</div>
          <div style={{ fontSize: '1.28rem', fontWeight: 800, color: techTickets.length > 0 ? '#f43f5e' : openRadarCount > 0 ? '#c084fc' : '#4ade80', marginTop: '0.2rem' }}>
            {techTickets.length} / {openRadarCount}
          </div>
        </div>
      </div>

      <div className="tc-tabs">
        <button type="button" className={`tc-tab ${subTab === 'checkups' ? 'tc-tab-active' : ''}`} onClick={() => setSubTab('checkups')}>
          🩺 Diagnose- &amp; Selbstheilungs-Logs ({logs.length})
        </button>
        <button
          type="button"
          className={`tc-tab ${
            subTab === 'security'
              ? 'tc-tab-active'
              : isDefconLocked || unreachableDeployments.length > 0
              ? 'tc-tab-alert'
              : driftedDeployments.length > 0
              ? 'tc-tab-warn'
              : ''
          }`}
          onClick={() => setSubTab('security')}
        >
          🚨 Sicherheit, DEFCON &amp; Drift-Wächter
          {activeQuarantineCount + deploymentAlertCount > 0
            ? ` (${activeQuarantineCount + deploymentAlertCount})`
            : ''}
        </button>
        <button type="button" className={`tc-tab ${subTab === 'organs' ? 'tc-tab-active' : ''}`} onClick={() => setSubTab('organs')}>
          🌐 Organ- &amp; Redundanz-Registry ({ORGAN_REGISTRY.length})
        </button>
        <button type="button" className={`tc-tab ${subTab === 'radar_audit' ? 'tc-tab-active' : ''}`} onClick={() => setSubTab('radar_audit')}>
          🤖 Tech-Mail / KI-Radar ({openRadarCount}) &amp; HQ-Audit ({auditEntries.length})
        </button>
      </div>

      {feedbackMsg && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(16,185,129,0.16)', border: '1px solid rgba(16,185,129,0.4)', color: '#6ee7b7', fontSize: '0.86rem' }}>
          {feedbackMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(239,68,68,0.18)', border: '1px solid rgba(239,68,68,0.45)', color: '#fca5a5', fontSize: '0.86rem' }}>
          {errorMsg}
        </div>
      )}

      {techTickets.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1.2rem' }}>
          {techTickets.map((t) => (
            <div key={t.id} className="tc-card" style={{ borderLeft: '4px solid #f43f5e', background: 'rgba(244,63,94,0.1)' }}>
              <div className="tc-between">
                <div>
                  <strong style={{ color: '#fda4af' }}>🚨 {t.subject}</strong>
                  <div style={{ fontSize: '0.76rem', color: '#cbd5e1' }}>Gemeldet am {new Date(t.created_at).toLocaleString('de-DE')}</div>
                </div>
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <button type="button" className="tc-chip" onClick={() => handlePromoteAlertToTask(t)}>📋 +Tech-Aufgabe</button>
                  <button type="button" className="tc-chip" style={{ color: '#86efac' }} onClick={() => handleResolveTechTicket(t)}>✓ Behoben</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {loading && subTab === 'checkups' ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: '#9ca3af' }}>Lade Technik-Leitwarte...</div>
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
          <div style={{ padding: '2.5rem', textAlign: 'center', color: '#9ca3af', background: 'rgba(31,41,55,0.4)', borderRadius: '12px' }}>
            Noch keine Einträge in system_check_logs sichtbar.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {logs.map((log) => {
              const isOpen = expandedLogId === log.id;
              const col = statusColor(log.overall_status);
              return (
                <div key={log.id} className="tc-card" style={{ borderLeft: `4px solid ${col}` }}>
                  <div className="tc-between">
                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', fontWeight: 800, color: col }}>{log.protocol_number}</span>
                      <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                        {new Date(log.created_at).toLocaleString('de-DE')} • Modus: {log.trigger_mode}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>({log.duration_ms} ms • Geheilt: {log.auto_healed_count})</span>
                      {log.alert_task_id && (
                        <span style={{ padding: '0.12rem 0.5rem', borderRadius: '5px', background: 'rgba(56,189,248,0.16)', color: '#7dd3fc', fontSize: '0.72rem', fontWeight: 700 }}>
                          ✓ Auto-Task im HQ
                        </span>
                      )}
                    </div>
                    <button type="button" className="tc-chip" onClick={() => setExpandedLogId(isOpen ? null : log.id)}>
                      {isOpen ? '▲ Details schließen' : '▼ Prüfdetails'}
                    </button>
                  </div>
                  <div style={{ fontSize: '0.88rem', color: '#e2e8f0' }}>{log.summary_text}</div>
                  {isOpen && (
                    <pre style={{ margin: 0, padding: '0.85rem', borderRadius: '8px', background: '#0b0f19', color: '#a5f3fc', fontSize: '0.75rem', overflowX: 'auto' }}>
                      {JSON.stringify({ checks: log.checks_detail, self_healing: log.self_healing_actions }, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : subTab === 'organs' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '0.9rem' }}>
          {ORGAN_REGISTRY.map((org) => (
            <div key={org.name} className="tc-card" style={{ borderTop: `3px solid ${org.color}` }}>
              <strong style={{ fontSize: '1rem', color: org.color }}>{org.name}</strong>
              <div style={{ fontSize: '0.84rem', color: '#e2e8f0' }}>{org.role}</div>
              <div style={{ fontSize: '0.76rem', color: '#9ca3af', fontFamily: 'monospace' }}>{org.db}</div>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                {org.url && <a href={org.url} target="_blank" rel="noopener noreferrer" className="tc-chip" style={{ color: '#6ee7b7' }}>↗ Primär (Vercel)</a>}
                {org.standbyUrl && <a href={org.standbyUrl} target="_blank" rel="noopener noreferrer" className="tc-chip" style={{ color: '#67e8f9' }}>↗ Standby (Hetzner EU)</a>}
                {org.publicUrl && <a href={org.publicUrl} target="_blank" rel="noopener noreferrer" className="tc-chip">↗ Produktseite</a>}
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

          <h3 style={{ margin: '0.4rem 0 0 0', fontSize: '1rem', color: '#34d399' }}>
            🕵️ HQ Actor-Audit-Stream (Transparenz Jens &amp; Nico)
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {auditEntries.map((a) => (
              <div key={a.id} className="tc-card" style={{ padding: '0.75rem 1rem' }}>
                <div className="tc-between">
                  <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{a.summary}</span>
                  <span style={{ fontSize: '0.74rem', color: '#9ca3af', fontFamily: 'monospace' }}>
                    [{a.domain.toUpperCase()}] {a.actor_name || a.actor_email || 'System'} • {new Date(a.created_at).toLocaleString('de-DE')}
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