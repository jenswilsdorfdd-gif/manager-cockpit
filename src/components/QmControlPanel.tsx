// src/components/QmControlPanel.tsx
// Flügel B: Autarke QM- & ISMS-Engine (ISO 9001:2015 & ISO/IEC 27001:2022)
// 1-Klick-Abhak-Protokolle ([OK]/[FEHLER] ohne Schreibzwang), Screenshot-Upload in Bucket qm-nachweise,
// Auto-Bug-Task an Jens, 2-Stufen-Eskalationsanzeige, Mittwoch-15-Uhr-Sirenen-Test & Audit-CSV-Export.
// Design: SONAR Papier-Weiß / Schiefer-Dark & 3-Farben-System (0 Emojis)

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';

interface QmCheckItem {
  id: string;
  check_code: string;
  organ: string;
  title: string;
  instruction_short: string;
  iso_ref: string | null;
  requires_evidence_on_ok: boolean;
  result: 'pending' | 'ok' | 'error';
  note: string | null;
  evidence_urls: string[];
  auto_task_id: string | null;
  auto_ticket_ref: string | null;
  checked_at: string | null;
  checked_by_email: string | null;
}

interface QmCheckRun {
  id: string;
  run_key: string;
  cadence: string;
  title: string;
  assigned_role: string;
  assigned_email: string;
  due_at: string;
  status: string;
  escalation_level: number;
  total_items: number;
  ok_items: number;
  error_items: number;
  reminder_1_sent_at?: string | null;
  escalation_2_sent_at?: string | null;
  completed_at?: string | null;
  completed_by_email?: string | null;
  items?: QmCheckItem[];
}

interface QmWatchdogLog {
  id: string;
  check_type: string;
  status: 'ok' | 'warning' | 'critical';
  engine_generated_runs_ok: boolean;
  notifications_delivered_ok: boolean;
  open_l2_escalations_count: number;
  summary: string;
  alert_sent: boolean;
  checked_at: string;
}

interface QmSnapshot {
  ok: boolean;
  generated_at: string;
  open_runs: QmCheckRun[];
  recent_completed: QmCheckRun[];
  last_watchdog: QmWatchdogLog | null;
}

interface QmControlPanelProps {
  onDataChanged?: () => void;
  onFeedback?: (msg: string) => void;
  onError?: (msg: string) => void;
}

const qmStyles = `
  .qm-stack { display: flex; flex-direction: column; gap: 1rem; }
  .qm-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.65rem; }
  .qm-card { padding: 1rem 1.15rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .qm-card-l1 { border-left: 4px solid var(--mgmt-orange, #C2410C); background: var(--mgmt-orange-soft, #FFF7ED); }
  .qm-card-l2 { border: 2px solid #DC2626; background: #FEF2F2; }
  .qm-item { padding: 0.85rem 0.95rem; border-radius: 10px; background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); display: flex; flex-direction: column; gap: 0.55rem; }
  .qm-item-ok { border-left: 4px solid var(--mgmt-blue, #0F3D6E); }
  .qm-item-err { border-left: 4px solid #DC2626; background: #FFF7F7; }
  .qm-btn-ok { padding: 0.44rem 0.95rem; border-radius: 8px; font-weight: 700; font-size: 0.8rem; cursor: pointer; border: 1px solid var(--mgmt-blue, #0F3D6E); background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); transition: all 0.14s ease; }
  .qm-btn-ok:hover:not(:disabled), .qm-btn-ok-active { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; }
  .qm-btn-err { padding: 0.44rem 0.95rem; border-radius: 8px; font-weight: 700; font-size: 0.8rem; cursor: pointer; border: 1px solid #DC2626; background: #FEF2F2; color: #B91C1C; transition: all 0.14s ease; }
  .qm-btn-err:hover:not(:disabled), .qm-btn-err-active { background: #DC2626; color: #FDFCF9; }
  .qm-btn-ok:disabled, .qm-btn-err:disabled { opacity: 0.55; cursor: not-allowed; }
  .qm-input { width: 100%; padding: 0.52rem 0.72rem; border-radius: 8px; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); font-size: 0.83rem; box-sizing: border-box; }
  .qm-pill { padding: 0.16rem 0.55rem; border-radius: 6px; font-size: 0.72rem; font-weight: 700; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-blue, #0F3D6E); }
  .qm-pill-warn { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.45); }
  .qm-pill-red { background: #FEE2E2; color: #B91C1C; border-color: #FCA5A5; }
`;

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || fallback)
    : fallback;
}

function formatDateDE(iso: string | null | undefined): string {
  if (!iso) return '–';
  try {
    return new Date(iso).toLocaleString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

function cadenceLabel(cadence: string): string {
  switch (cadence) {
    case 'weekly':
      return 'Wöchentlich';
    case 'monthly':
      return 'Monatlich';
    case 'quarterly':
      return 'Quartalsweise';
    case 'release_gate':
      return 'Release-Gate';
    case 'annual':
      return 'Jährlich';
    default:
      return cadence;
  }
}

function roleLabel(role: string): string {
  switch (role) {
    case 'R1_JENS':
      return 'Jens (Technik & Sicherheit)';
    case 'R2_NICO':
      return 'Nico (Frontend & Abrechnung)';
    case 'R3_ASSISTENZ':
      return 'QM-Assistenz';
    default:
      return role;
  }
}

function csvCell(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  return `"${s.replace(/"/g, '""')}"`;
}

export default function QmControlPanel({ onDataChanged, onFeedback, onError }: QmControlPanelProps) {
  const { actorId, actorEmail, actorName } = useManagement();
  const [snapshot, setSnapshot] = useState<QmSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'MINE' | 'R1_JENS' | 'R2_NICO'>('ALL');
  const [submittingItemId, setSubmittingItemId] = useState<string | null>(null);

  // Inline-Fehler- & Upload-Maske (öffnet nur bei Klick auf [FEHLER] oder Beleg-Upload)
  const [activeErrorItemId, setActiveErrorItemId] = useState<string | null>(null);
  const [errorNote, setErrorNote] = useState<string>('');
  const [uploadedPaths, setUploadedPaths] = useState<string[]>([]);
  const [uploadingFile, setUploadingFile] = useState<boolean>(false);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('hq_qm_get_dashboard_snapshot');
      if (error) throw error;
      const obj = (data || {}) as Partial<QmSnapshot>;
      setSnapshot({
        ok: Boolean(obj.ok),
        generated_at: String(obj.generated_at || new Date().toISOString()),
        open_runs: Array.isArray(obj.open_runs) ? obj.open_runs : [],
        recent_completed: Array.isArray(obj.recent_completed) ? obj.recent_completed : [],
        last_watchdog: obj.last_watchdog || null,
      });
    } catch (err: unknown) {
      onError?.(errMsg(err, 'QM-Engine-Snapshot konnte nicht geladen werden.'));
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const invokeQmEngine = async (
    action: 'dispatch_due_and_escalate' | 'watchdog_siren_test' | 'manual_generate',
    cadence?: string
  ) => {
    setBusyAction(action + (cadence || ''));
    try {
      const body = cadence ? { action, cadence } : { action };
      const { data, error } = await supabase.functions.invoke('sonar-qm-engine', { body });
      if (error) throw error;

      const summary =
        action === 'watchdog_siren_test'
          ? String(data?.summary || 'Mittwoch-15-Uhr-Sirenen-Test abgeschlossen.')
          : action === 'manual_generate'
          ? `Prüflauf (${cadenceLabel(cadence || 'release_gate')}) ausgelöst & Arbeitsanweisung versendet.`
          : `QM-Dispatch abgeschlossen (Erst-Mails: ${data?.emails_sent?.initial ?? 0}, 1. Wiedervorlage: ${data?.emails_sent?.reminder_l1 ?? 0}, Stufe-2-Eskalation: ${data?.emails_sent?.escalation_2 ?? 0}).`;

      await supabase.from('management_audit_log').insert([
        {
          workspace_id: HQ_WORKSPACE_ID,
          actor_id: actorId,
          actor_email: actorEmail || null,
          actor_name: actorName || null,
          domain: 'tech',
          action,
          entity_type: 'qm_engine',
          summary,
        },
      ]);

      onFeedback?.(summary);
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      onError?.(errMsg(err, 'Aufruf der QM-Engine (sonar-qm-engine) fehlgeschlagen.'));
    } finally {
      setBusyAction(null);
    }
  };

  // 1-Klick [OK] (ohne Schreibzwang)
  const handleQuickOk = async (item: QmCheckItem) => {
    setSubmittingItemId(item.id);
    try {
      const { data, error } = await supabase.rpc('hq_qm_submit_item_result', {
        p_item_id: item.id,
        p_result: 'ok',
        p_note: null,
        p_evidence_urls: item.evidence_urls || [],
      });
      if (error) throw error;
      if (activeErrorItemId === item.id) {
        setActiveErrorItemId(null);
        setErrorNote('');
        setUploadedPaths([]);
      }
      const pendingLeft = Number(data?.pending_items ?? 0);
      onFeedback?.(
        pendingLeft === 0
          ? `[${item.check_code}] mit OK quittiert – gesamter Prüflauf revisionssicher abgeschlossen.`
          : `[${item.check_code}] mit OK quittiert (${pendingLeft} Punkt(e) im Lauf noch offen).`
      );
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      onError?.(errMsg(err, `Quittierung für ${item.check_code} fehlgeschlagen.`));
    } finally {
      setSubmittingItemId(null);
    }
  };

  // Öffnet kompaktes Fehler-Upload-Feld bei Klick auf [FEHLER]
  const handleOpenErrorPanel = (item: QmCheckItem) => {
    if (activeErrorItemId === item.id) {
      setActiveErrorItemId(null);
      return;
    }
    setActiveErrorItemId(item.id);
    setErrorNote(item.note || '');
    setUploadedPaths(Array.isArray(item.evidence_urls) ? item.evidence_urls : []);
  };

  // Datei-Upload (Screenshot / Log / PDF) in privaten Bucket qm-nachweise
  const handleFileUpload = async (item: QmCheckItem, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingFile(true);
    try {
      const nextPaths = [...uploadedPaths];
      for (const file of Array.from(files)) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${new Date().toISOString().slice(0, 7)}/${item.check_code}_${Date.now()}_${safeName}`;
        const { error: upErr } = await supabase.storage
          .from('qm-nachweise')
          .upload(path, file, { upsert: false });
        if (upErr) throw upErr;
        nextPaths.push(path);
      }
      setUploadedPaths(nextPaths);
      onFeedback?.(`${files.length} Nachweis-Datei(en) sicher im Bucket qm-nachweise hochgeladen.`);
    } catch (err: unknown) {
      onError?.(errMsg(err, 'Upload in Bucket qm-nachweise fehlgeschlagen.'));
    } finally {
      setUploadingFile(false);
    }
  };

  // Fehler speichern -> erzeugt automatisch hochpriorisierte Bug-Aufgabe direkt an Jens
  const handleSubmitError = async (item: QmCheckItem) => {
    setSubmittingItemId(item.id);
    try {
      const { data, error } = await supabase.rpc('hq_qm_submit_item_result', {
        p_item_id: item.id,
        p_result: 'error',
        p_note: errorNote.trim() || null,
        p_evidence_urls: uploadedPaths,
      });
      if (error) throw error;
      const ticketRef = data?.auto_ticket_ref ? String(data.auto_ticket_ref) : 'QM-ERR';
      setActiveErrorItemId(null);
      setErrorNote('');
      setUploadedPaths([]);
      onFeedback?.(
        `[${item.check_code}] als FEHLER protokolliert – Auto-Aufgabe ${ticketRef} direkt an Jens angelegt.`
      );
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      onError?.(errMsg(err, `Fehlermeldung für ${item.check_code} fehlgeschlagen.`));
    } finally {
      setSubmittingItemId(null);
    }
  };

  // Signierten 5-Minuten-Link für privaten Beleg öffnen
  const handleOpenEvidence = async (storagePath: string) => {
    try {
      const { data, error } = await supabase.storage
        .from('qm-nachweise')
        .createSignedUrl(storagePath, 300);
      if (error || !data?.signedUrl) throw error || new Error('Kein Download-Link erhalten.');
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      onError?.(errMsg(err, 'Beleg-Datei konnte nicht geöffnet werden.'));
    }
  };

  // Revisionssicherer Audit-CSV-Export für TÜV-Prüfer & Cyber-Versicherung
  const handleExportAuditCsv = () => {
    if (!snapshot) return;
    const headers = [
      'Lauf-ID',
      'Turnus',
      'Titel',
      'Zuständig',
      'Fälligkeit',
      'Lauf-Status',
      'Eskalationsstufe',
      'Prüf-Code',
      'Organ',
      'Prüfpunkt',
      'ISO-Referenz',
      'Ergebnis',
      'Auto-Ticket',
      'Quittiert am',
      'Prüfer',
      'Notiz',
    ];
    const rows: string[] = [headers.map(csvCell).join(';')];

    for (const run of snapshot.open_runs) {
      for (const item of run.items || []) {
        rows.push(
          [
            run.run_key,
            cadenceLabel(run.cadence),
            run.title,
            roleLabel(run.assigned_role),
            formatDateDE(run.due_at),
            run.status,
            run.escalation_level,
            item.check_code,
            item.organ,
            item.title,
            item.iso_ref || '',
            item.result.toUpperCase(),
            item.auto_ticket_ref || '',
            formatDateDE(item.checked_at),
            item.checked_by_email || '',
            item.note || '',
          ]
            .map(csvCell)
            .join(';')
        );
      }
    }

    for (const done of snapshot.recent_completed) {
      rows.push(
        [
          done.run_key,
          cadenceLabel(done.cadence),
          done.title,
          roleLabel(done.assigned_role),
          formatDateDE(done.due_at),
          done.status,
          done.escalation_level,
          'GESAMTLAUF',
          'SONAR',
          `${done.ok_items}/${done.total_items} OK, ${done.error_items} Fehler`,
          'ISO 9001 / ISO 27001',
          done.error_items > 0 ? 'ABGESCHLOSSEN_MIT_FEHLERN' : 'OK',
          '',
          formatDateDE(done.completed_at),
          done.completed_by_email || '',
          '',
        ]
          .map(csvCell)
          .join(';')
      );
    }

    const csv = '\uFEFF' + rows.join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SONAR_QM_Audit_Protokoll_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onFeedback?.('Revisionssicheres QM-Audit-Protokoll als CSV heruntergeladen.');
  };

  const myEmailLower = String(actorEmail || '').toLowerCase();
  const isNico = myEmailLower.includes('agenturbooster') || myEmailLower.includes('nico');
  const myRole = isNico ? 'R2_NICO' : 'R1_JENS';

  const openRuns = snapshot?.open_runs || [];
  const filteredOpenRuns = openRuns.filter((r) => {
    if (roleFilter === 'ALL') return true;
    if (roleFilter === 'MINE') return r.assigned_role === myRole || r.assigned_role === 'BOTH';
    return r.assigned_role === roleFilter;
  });

  const l2Count = openRuns.filter((r) => r.escalation_level >= 2).length;
  const lastWatchdog = snapshot?.last_watchdog || null;

  return (
    <div className="qm-stack">
      <style>{qmStyles}</style>

      {/* Kopfzeile & Steuerungs-Buttons */}
      <div className="qm-card">
        <div className="qm-row">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
              Autarke QM- &amp; ISMS-Engine (ISO 9001:2015 &amp; ISO/IEC 27001:2022)
            </h3>
            <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.2rem' }}>
              1-Klick-Prüfprotokolle ohne Schreibzwang · 2-Stufen-Wiedervorlage (48h Orange → +48h Rot) · Mittwoch-15-Uhr-Sirenen-Test
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="tc-btn tc-btn-pri"
              disabled={busyAction !== null}
              onClick={() => invokeQmEngine('dispatch_due_and_escalate')}
            >
              {busyAction === 'dispatch_due_and_escalate' ? 'Prüft...' : 'Fällige Läufe & Mails auslösen'}
            </button>
            <button
              type="button"
              className="tc-btn"
              disabled={busyAction !== null}
              onClick={() => invokeQmEngine('manual_generate', 'release_gate')}
            >
              {busyAction === 'manual_generaterelease_gate' ? 'Startet...' : '+ Release-Gate (5 Punkte)'}
            </button>
            <button
              type="button"
              className="tc-btn"
              disabled={busyAction !== null}
              onClick={() => invokeQmEngine('watchdog_siren_test')}
            >
              {busyAction === 'watchdog_siren_test' ? 'Testet...' : 'Sirenen-Test jetzt'}
            </button>
            <button type="button" className="tc-btn" onClick={handleExportAuditCsv}>
              Audit-Export (CSV)
            </button>
            <button type="button" className="tc-btn" onClick={loadSnapshot}>
              Aktualisieren
            </button>
          </div>
        </div>
      </div>

      {/* Redundanz-Watchdog Status-Zeile (Mittwoch-15-Uhr-Sirenen-Test) */}
      <div
        className={`qm-card ${
          lastWatchdog?.status === 'critical'
            ? 'qm-card-l2'
            : lastWatchdog?.status === 'warning'
            ? 'qm-card-l1'
            : ''
        }`}
      >
        <div className="qm-row">
          <div style={{ fontSize: '0.84rem' }}>
            <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>
              Redundanz-Watchdog („Mittwoch-15-Uhr-Sirenen-Test“):
            </strong>{' '}
            {lastWatchdog ? (
              <span>{lastWatchdog.summary}</span>
            ) : (
              <span style={{ color: 'var(--mgmt-muted, #475569)' }}>
                Noch kein Lauf protokolliert – Cron läuft jeden Mittwoch um 15:00 Uhr (oder per Klick auf „Sirenen-Test jetzt“).
              </span>
            )}
          </div>
          {lastWatchdog && (
            <span
              className={`qm-pill ${
                lastWatchdog.status === 'critical'
                  ? 'qm-pill-red'
                  : lastWatchdog.status === 'warning'
                  ? 'qm-pill-warn'
                  : ''
              }`}
            >
              {lastWatchdog.status.toUpperCase()} · {formatDateDE(lastWatchdog.checked_at)}
            </span>
          )}
        </div>
      </div>

      {/* Rollen-Filter & Status-Hinweis */}
      <div className="qm-row">
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          {(
            [
              ['ALL', `Alle offenen Läufe (${openRuns.length})`],
              ['MINE', `Nur meine (${myRole === 'R2_NICO' ? 'Nico' : 'Jens'})`],
              ['R2_NICO', 'Nico – Frontend & Abrechnung'],
              ['R1_JENS', 'Jens – Technik & Sicherheit'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`tc-chip ${roleFilter === key ? 'tc-chip-pri' : ''}`}
              onClick={() => setRoleFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
        {l2Count > 0 && (
          <span className="qm-pill qm-pill-red">
            ACHTUNG: {l2Count} ROTER AUDIT-BLOCKER (STUFE 2) OFFEN
          </span>
        )}
      </div>

      {/* Offene Prüfläufe mit 1-Klick-Checkliste */}
      {loading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--mgmt-muted, #475569)' }}>
          Lade QM-Prüfläufe...
        </div>
      ) : filteredOpenRuns.length === 0 ? (
        <div className="qm-card" style={{ textAlign: 'center', padding: '2rem' }}>
          <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>Keine offenen Prüfläufe in diesem Filter.</strong>
          <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.35rem' }}>
            Klicke oben auf „Fällige Läufe &amp; Mails auslösen“, um die aktuellen Wochen-Prüfläufe für Jens &amp; Nico sofort zu starten.
          </div>
        </div>
      ) : (
        <div className="qm-stack">
          {filteredOpenRuns.map((run) => {
            const doneCount = Number(run.ok_items || 0) + Number(run.error_items || 0);
            const runCardClass =
              run.escalation_level >= 2
                ? 'qm-card qm-card-l2'
                : run.escalation_level === 1
                ? 'qm-card qm-card-l1'
                : 'qm-card';

            return (
              <div key={run.id} className={runCardClass}>
                <div className="qm-row" style={{ marginBottom: '0.85rem' }}>
                  <div>
                    <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.98rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
                        {run.title}
                      </strong>
                      <span className="qm-pill">{cadenceLabel(run.cadence)}</span>
                      {run.escalation_level === 1 && (
                        <span className="qm-pill qm-pill-warn">1. WIEDERVORLAGE (+48h)</span>
                      )}
                      {run.escalation_level >= 2 && (
                        <span className="qm-pill qm-pill-red">ESKALATION ROT (AUDIT-BLOCKER)</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.25rem' }}>
                      Zuständig: <strong>{roleLabel(run.assigned_role)}</strong> ({run.assigned_email}) · Fällig:{' '}
                      <strong>{formatDateDE(run.due_at)}</strong> · Fortschritt: {doneCount}/{run.total_items}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {(run.items || []).map((item) => {
                    const isBusy = submittingItemId === item.id;
                    const isErrOpen = activeErrorItemId === item.id;
                    const itemClass =
                      item.result === 'ok'
                        ? 'qm-item qm-item-ok'
                        : item.result === 'error'
                        ? 'qm-item qm-item-err'
                        : 'qm-item';

                    return (
                      <div key={item.id} className={itemClass}>
                        <div className="qm-row" style={{ alignItems: 'flex-start' }}>
                          <div style={{ flex: '1 1 360px' }}>
                            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                  fontWeight: 800,
                                  fontSize: '0.82rem',
                                  color: 'var(--mgmt-blue, #0F3D6E)',
                                }}
                              >
                                {item.check_code}
                              </span>
                              <strong style={{ fontSize: '0.88rem', color: 'var(--mgmt-text, #121722)' }}>
                                {item.title}
                              </strong>
                              <span className="qm-pill">{item.organ}</span>
                              {item.iso_ref && (
                                <span style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)' }}>
                                  {item.iso_ref}
                                </span>
                              )}
                              {item.auto_ticket_ref && (
                                <span className="qm-pill qm-pill-red">Auto-Task: {item.auto_ticket_ref}</span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.28rem', lineHeight: 1.45 }}>
                              {item.instruction_short}
                            </div>

                            {item.checked_at && (
                              <div style={{ fontSize: '0.74rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.3rem' }}>
                                Quittiert: <strong>{item.result.toUpperCase()}</strong> am {formatDateDE(item.checked_at)} durch{' '}
                                {item.checked_by_email || 'HQ'}
                                {item.note ? ` · Notiz: ${item.note}` : ''}
                              </div>
                            )}

                            {Array.isArray(item.evidence_urls) && item.evidence_urls.length > 0 && (
                              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                                {item.evidence_urls.map((path, idx) => (
                                  <button
                                    key={path}
                                    type="button"
                                    className="tc-chip tc-chip-pri"
                                    onClick={() => handleOpenEvidence(path)}
                                  >
                                    Beleg #{idx + 1} öffnen
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* 1-Klick-Schalter [OK] / [FEHLER] */}
                          <div style={{ display: 'flex', gap: '0.45rem', flexShrink: 0 }}>
                            <button
                              type="button"
                              disabled={isBusy}
                              className={`qm-btn-ok ${item.result === 'ok' ? 'qm-btn-ok-active' : ''}`}
                              onClick={() => handleQuickOk(item)}
                            >
                              {isBusy ? '...' : item.result === 'ok' ? 'OK (Quittiert)' : 'OK'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              className={`qm-btn-err ${item.result === 'error' || isErrOpen ? 'qm-btn-err-active' : ''}`}
                              onClick={() => handleOpenErrorPanel(item)}
                            >
                              FEHLER
                            </button>
                          </div>
                        </div>

                        {/* Kompaktes Fehler-Upload-Panel (nur wenn [FEHLER] geklickt) */}
                        {isErrOpen && (
                          <div
                            style={{
                              marginTop: '0.35rem',
                              padding: '0.8rem',
                              borderRadius: '8px',
                              background: '#FEF2F2',
                              border: '1px solid #FCA5A5',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.55rem',
                            }}
                          >
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#991B1B' }}>
                              Fehler melden (erzeugt automatisch eine hochpriorisierte Aufgabe direkt für Jens):
                            </div>
                            <input
                              type="file"
                              multiple
                              accept="image/*,.pdf,.txt,.json,.csv"
                              disabled={uploadingFile}
                              onChange={(e) => handleFileUpload(item, e.target.files)}
                              style={{ fontSize: '0.8rem' }}
                            />
                            {uploadedPaths.length > 0 && (
                              <div style={{ fontSize: '0.76rem', color: '#0F3D6E', fontWeight: 600 }}>
                                Hochgeladene Anhänge: {uploadedPaths.length} Datei(en) bereit
                              </div>
                            )}
                            <input
                              type="text"
                              className="qm-input"
                              placeholder="Optionaler Kurzhinweis (kein Pflichtfeld – Screenshot genügt)"
                              value={errorNote}
                              onChange={(e) => setErrorNote(e.target.value)}
                            />
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="qm-btn-err qm-btn-err-active"
                                disabled={isBusy || uploadingFile}
                                onClick={() => handleSubmitError(item)}
                              >
                                {isBusy ? 'Speichert...' : 'Fehler speichern & Auto-Task an Jens senden'}
                              </button>
                              <button
                                type="button"
                                className="tc-chip"
                                onClick={() => setActiveErrorItemId(null)}
                              >
                                Abbrechen
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Abgeschlossene Prüfprotokolle (Revisionssicheres Audit-Archiv) */}
      <div className="qm-card">
        <div className="qm-row" style={{ marginBottom: '0.7rem' }}>
          <h4 style={{ margin: 0, fontSize: '0.96rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
            Abgeschlossene QM-Prüfprotokolle (Revisionssicheres Archiv – letzte 20 Läufe)
          </h4>
          <span style={{ fontSize: '0.76rem', color: 'var(--mgmt-muted, #475569)' }}>
            10-Jahres-Nachweis für ISO 9001, ISO 27001 &amp; Cyber-Versicherung
          </span>
        </div>

        {(snapshot?.recent_completed || []).length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted, #475569)' }}>
            Noch keine vollständig abgeschlossenen Prüfläufe im Archiv.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', minWidth: '680px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--mgmt-border, #D6DCE5)', textAlign: 'left', color: 'var(--mgmt-muted, #475569)' }}>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Prüflauf</th>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Turnus</th>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Rolle</th>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Bilanz</th>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Abgeschlossen am</th>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Quittiert durch</th>
                </tr>
              </thead>
              <tbody>
                {(snapshot?.recent_completed || []).map((done) => (
                  <tr key={done.id} style={{ borderBottom: '1px solid var(--mgmt-border, #D6DCE5)' }}>
                    <td style={{ padding: '0.55rem 0.6rem', fontWeight: 700, color: 'var(--mgmt-text, #121722)' }}>
                      {done.title}
                    </td>
                    <td style={{ padding: '0.55rem 0.6rem' }}>{cadenceLabel(done.cadence)}</td>
                    <td style={{ padding: '0.55rem 0.6rem' }}>{roleLabel(done.assigned_role)}</td>
                    <td style={{ padding: '0.55rem 0.6rem' }}>
                      <span className={`qm-pill ${done.error_items > 0 ? 'qm-pill-red' : ''}`}>
                        {done.ok_items}/{done.total_items} OK{done.error_items > 0 ? ` · ${done.error_items} Fehler` : ''}
                      </span>
                    </td>
                    <td style={{ padding: '0.55rem 0.6rem' }}>{formatDateDE(done.completed_at)}</td>
                    <td style={{ padding: '0.55rem 0.6rem' }}>{done.completed_by_email || 'HQ'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
