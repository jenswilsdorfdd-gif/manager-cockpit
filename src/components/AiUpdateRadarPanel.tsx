// src/components/AiUpdateRadarPanel.tsx
// KI-Update-Radar & Technik-Kanal (Stufe 5.7 / 5.8) im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';

interface AiStackRegistryRow {
  id: string;
  function_slug: string;
  organ_name: string;
  edge_function_name: string;
  purpose_description: string;
  primary_provider: string;
  primary_model_id: string;
  fallback_provider: string | null;
  fallback_model_id: string | null;
  configured_max_output_tokens: number | null;
  configured_context_window: number | null;
  uses_prompt_caching: boolean;
  is_active: boolean;
  notes: string | null;
  last_verified_at: string;
}

interface AiRadarItemRow {
  id: string;
  fingerprint: string;
  provider: string;
  category: string;
  severity: string;
  title: string;
  summary: string;
  source_type: string;
  source_url: string | null;
  detected_model_id: string | null;
  current_sonar_model_id: string | null;
  affected_edge_functions: string[];
  affected_organs: string[];
  recommended_action: string;
  code_change_hint: string | null;
  token_or_price_delta: string | null;
  effective_date: string | null;
  status: string;
  linked_task_id: string | null;
  reviewed_by_email: string | null;
  detected_at: string;
}

interface TechMailStreamRow {
  id: string;
  received_at: string;
  from_email: string;
  from_name: string | null;
  subject: string;
  to_address: string;
  status: string;
  labels: string[] | null;
  handoff_task_id: string | null;
  handoff_task_assignee: string | null;
}

export interface AiUpdateRadarPanelProps {
  onDataChanged?: () => void;
  onFeedback?: (msg: string) => void;
  onError?: (msg: string) => void;
}

const radarStyles = `
  .ar-bar { background: var(--mgmt-bg, #F4F3EE); padding: 0.65rem 0.9rem; border-radius: 10px; border: 1px solid var(--mgmt-border, #D6DCE5); }
  .ar-sel { background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); border-radius: 6px; padding: 0.3rem 0.58rem; font-size: 0.76rem; font-weight: 600; }
  .ar-sel:focus-visible { outline: 2px solid var(--mgmt-focus, #0F3D6E) !important; outline-offset: 2px !important; }
  .ar-subbox { padding: 0.55rem 0.78rem; border-radius: 8px; background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .ar-rec { padding: 0.58rem 0.8rem; border-radius: 8px; background: var(--mgmt-blue-soft, #EBF4FC); border: 1px solid var(--mgmt-border, #D6DCE5); font-size: 0.8rem; color: var(--mgmt-text, #121722); }
`;

const PROVIDER_LABELS: Record<string, string> = {
  anthropic: 'Anthropic Claude',
  google_gemini: 'Google Gemini',
  groq: 'Groq LPU',
  openai: 'OpenAI',
  supabase: 'Supabase',
  resend: 'Resend',
  vercel: 'Vercel',
  github: 'GitHub',
  other: 'Sonstige',
};

const CATEGORY_LABELS: Record<string, string> = {
  deprecation: 'API-Deprecation',
  breaking_change: 'Breaking Change',
  new_model: 'Neues Modell',
  context_token_upgrade: 'Token-/Kontext-Upgrade',
  pricing_change: 'Preisänderung',
  security_advisory: 'Security Advisory',
  sdk_runtime_update: 'SDK / Runtime',
};

function severityMeta(severity: string): { isAlert: boolean; isMuted: boolean; label: string } {
  const s = String(severity || '').toLowerCase();
  if (s === 'kritisch') return { isAlert: true, isMuted: false, label: 'KRITISCH' };
  if (s === 'wichtig') return { isAlert: true, isMuted: false, label: 'WICHTIG' };
  if (s === 'empfehlung') return { isAlert: false, isMuted: false, label: 'EMPFEHLUNG' };
  return { isAlert: false, isMuted: true, label: 'INFO' };
}

function sourceBadgeLabel(sourceType: string): string {
  if (sourceType === 'inbound_email') return 'Provider-Mail';
  if (sourceType === 'models_api') return 'Live /models-API';
  if (sourceType === 'release_feed') return 'SDK-Release-Feed';
  return 'Manuell';
}

function extractErr(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || fallback)
    : fallback;
}

export default function AiUpdateRadarPanel({
  onDataChanged,
  onFeedback,
  onError,
}: AiUpdateRadarPanelProps) {
  const { isHqWorkspace, actorId, actorEmail, actorName } = useManagement();

  const [registry, setRegistry] = useState<AiStackRegistryRow[]>([]);
  const [radarItems, setRadarItems] = useState<AiRadarItemRow[]>([]);
  const [techMails, setTechMails] = useState<TechMailStreamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'active' | 'umgesetzt' | 'ignoriert' | 'all'>('active');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [taskAssignee, setTaskAssignee] = useState<'jens' | 'nico'>('jens');
  const [showStackBaseline, setShowStackBaseline] = useState(false);
  const [showTechMailStream, setShowTechMailStream] = useState(true);
  const [scanDiagnostics, setScanDiagnostics] = useState<Record<string, string> | null>(null);
  const [localNotice, setLocalNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const notifySuccess = useCallback(
    (msg: string) => {
      if (onFeedback) onFeedback(msg);
      else setLocalNotice({ type: 'ok', text: msg });
    },
    [onFeedback]
  );

  const notifyError = useCallback(
    (msg: string) => {
      if (onError) onError(msg);
      else setLocalNotice({ type: 'err', text: msg });
    },
    [onError]
  );

  const loadRadarState = useCallback(async () => {
    if (!isHqWorkspace) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [regRes, radarRes, mailStreamRes] = await Promise.all([
        supabase
          .from('sonar_ai_stack_registry')
          .select('*')
          .eq('is_active', true)
          .order('organ_name', { ascending: true }),
        supabase
          .from('ai_update_radar_items')
          .select('*')
          .order('detected_at', { ascending: false })
          .limit(80),
        supabase.rpc('hq_get_tech_mail_stream', { p_limit: 20 }),
      ]);

      if (regRes.error) throw regRes.error;
      if (radarRes.error) throw radarRes.error;

      setRegistry((regRes.data as AiStackRegistryRow[]) || []);
      setRadarItems((radarRes.data as AiRadarItemRow[]) || []);
      setTechMails(Array.isArray(mailStreamRes.data) ? (mailStreamRes.data as TechMailStreamRow[]) : []);
    } catch (err: unknown) {
      notifyError(extractErr(err, 'KI-Update-Radar konnte nicht geladen werden.'));
    } finally {
      setLoading(false);
    }
  }, [isHqWorkspace, notifyError]);

  useEffect(() => {
    loadRadarState();
  }, [loadRadarState]);

  const handleRunRadarScan = async () => {
    setScanning(true);
    setLocalNotice(null);
    try {
      const { data, error } = await supabase.functions.invoke('sonar-ai-update-radar', {
        body: { trigger_mode: 'manual_management_hq', requested_by: actorEmail },
      });
      if (error) throw error;

      if (data?.provider_api_diagnostics && typeof data.provider_api_diagnostics === 'object') {
        setScanDiagnostics(data.provider_api_diagnostics as Record<string, string>);
      }

      const newCount = Number(data?.new_items_detected || 0);
      const autoTasks = Number(data?.critical_auto_tasks || 0);

      await supabase.from('management_audit_log').insert([
        {
          workspace_id: HQ_WORKSPACE_ID,
          actor_id: actorId,
          actor_email: actorEmail || null,
          actor_name: actorName || null,
          domain: 'tech',
          action: 'run_ai_update_radar',
          entity_type: 'ai_update_radar',
          entity_id: null,
          summary: `KI-Update-Radar ausgeführt (${newCount} neue Befunde, ${autoTasks} kritische Auto-Tasks).`,
        },
      ]);

      notifySuccess(
        newCount > 0
          ? `KI-Radar-Scan abgeschlossen: ${newCount} neue Update-Empfehlung(en) erkannt${autoTasks > 0 ? ` (${autoTasks} kritische Aufgabe direkt angelegt)` : ''}.`
          : 'KI-Radar-Scan abgeschlossen: Alle Modelle & Feeds geprüft – keine neuen Abweichungen.'
      );
      await loadRadarState();
      onDataChanged?.();
    } catch (err: unknown) {
      notifyError(extractErr(err, 'Manueller KI-Radar-Scan fehlgeschlagen.'));
    } finally {
      setScanning(false);
    }
  };

  const handlePromoteToTask = async (item: AiRadarItemRow) => {
    setBusyItemId(item.id);
    try {
      const { data, error } = await supabase.rpc('hq_create_task_from_radar_item', {
        p_radar_id: item.id,
        p_assignee_key: taskAssignee,
        p_priority: null,
      });
      if (error) throw error;

      notifySuccess(
        data?.updated_existing
          ? `Verknüpfte Aufgabe für ${taskAssignee === 'nico' ? 'Nico' : 'Jens'} aktualisiert.`
          : `KI-Radar-Empfehlung als Aufgabe für ${taskAssignee === 'nico' ? 'Nico' : 'Jens'} in Aufgaben angelegt.`
      );
      await loadRadarState();
      onDataChanged?.();
    } catch (err: unknown) {
      notifyError(extractErr(err, 'Aufgaben-Übergabe aus KI-Radar fehlgeschlagen.'));
    } finally {
      setBusyItemId(null);
    }
  };

  const handleStatusUpdate = async (item: AiRadarItemRow, nextStatus: string) => {
    setBusyItemId(item.id);
    try {
      const { error } = await supabase.rpc('hq_update_radar_item_status', {
        p_radar_id: item.id,
        p_new_status: nextStatus,
        p_registry_slug: null,
        p_new_primary_model: null,
      });
      if (error) throw error;

      notifySuccess(`Status für „${item.title.slice(0, 60)}“ auf ${nextStatus.toUpperCase()} gesetzt.`);
      await loadRadarState();
      onDataChanged?.();
    } catch (err: unknown) {
      notifyError(extractErr(err, 'Status-Änderung fehlgeschlagen.'));
    } finally {
      setBusyItemId(null);
    }
  };

  const activeItemsCount = useMemo(
    () => radarItems.filter((i) => !['umgesetzt', 'ignoriert'].includes(i.status)).length,
    [radarItems]
  );

  const urgentItemsCount = useMemo(
    () =>
      radarItems.filter(
        (i) =>
          !['umgesetzt', 'ignoriert'].includes(i.status) &&
          (i.severity === 'kritisch' || i.severity === 'wichtig')
      ).length,
    [radarItems]
  );

  const filteredItems = useMemo(() => {
    return radarItems.filter((item) => {
      if (statusFilter === 'active' && ['umgesetzt', 'ignoriert'].includes(item.status)) return false;
      if (statusFilter === 'umgesetzt' && item.status !== 'umgesetzt') return false;
      if (statusFilter === 'ignoriert' && item.status !== 'ignoriert') return false;
      if (providerFilter !== 'all' && item.provider !== providerFilter) return false;
      return true;
    });
  }, [radarItems, statusFilter, providerFilter]);

  if (!isHqWorkspace) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <style>{radarStyles}</style>

      {/* KOPF- & STEUERKARTE */}
      <div className="tc-card" style={{ borderLeft: '4px solid var(--mgmt-blue, #0F3D6E)' }}>
        <div className="tc-between">
          <div>
            <strong style={{ fontSize: '1.04rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
              KI-Update-Radar &amp; Technik-Kanal (Stufe 5.7 / 5.8 – Täglicher 06:45-Uhr-Cron aktiv)
            </strong>
            <div style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.2rem' }}>
              Überwacht Provider-Mails (<code>technik@in.sonar-hub.de</code>), Live-<code>/models</code>-Endpunkte &amp; SDK-Releases ohne eigenmächtiges Modell-Umschalten.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="tc-chip"
              onClick={() => setShowStackBaseline((prev) => !prev)}
            >
              {showStackBaseline
                ? 'Aktive KI-Baseline ausblenden'
                : `Aktive KI-Baseline (${registry.length} Slots)`}
            </button>
            <button
              type="button"
              className="tc-chip"
              onClick={() => setShowTechMailStream((prev) => !prev)}
            >
              {showTechMailStream
                ? 'Technik-Mails ausblenden'
                : `Technik-Kanal (${techMails.length})`}
            </button>
            <button
              type="button"
              disabled={scanning}
              className="tc-btn tc-btn-pri"
              onClick={handleRunRadarScan}
            >
              {scanning ? 'Prüft APIs, Feeds & Mails...' : 'KI-Radar-Scan jetzt starten'}
            </button>
          </div>
        </div>

        {localNotice && (
          <div
            role={localNotice.type === 'err' ? 'alert' : 'status'}
            style={{
              padding: '0.6rem 0.85rem',
              borderRadius: '8px',
              background:
                localNotice.type === 'ok'
                  ? 'var(--mgmt-blue-soft, #EBF4FC)'
                  : 'var(--mgmt-orange-soft, #FFF7ED)',
              border: `1px solid ${
                localNotice.type === 'ok' ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)'
              }`,
              fontSize: '0.82rem',
              fontWeight: 600,
              color:
                localNotice.type === 'ok' ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)',
            }}
          >
            {localNotice.text}
          </div>
        )}

        {scanDiagnostics && (
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', fontSize: '0.75rem', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
            {Object.entries(scanDiagnostics).map(([prov, info]) => {
              const ok = info.startsWith('ok');
              return (
                <span key={prov} className={`tc-badge ${ok ? '' : 'tc-badge-alert'}`}>
                  {PROVIDER_LABELS[prov] || prov}: <strong>{info}</strong>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* UNSERE PRODUKTIVE KI-STACK-BASELINE (SOLL/IST-REFERENZ) */}
      {showStackBaseline && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(275px, 1fr))', gap: '0.75rem' }}>
          {registry.map((slot) => (
            <div
              key={slot.id}
              className="tc-card"
              style={{ borderTop: '3px solid var(--mgmt-blue, #0F3D6E)', padding: '0.85rem 1rem' }}
            >
              <div className="tc-between">
                <strong
                  style={{
                    fontSize: '0.86rem',
                    color: 'var(--mgmt-blue, #0F3D6E)',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  }}
                >
                  {slot.edge_function_name}
                </strong>
                <span style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', fontWeight: 700 }}>
                  {slot.organ_name}
                </span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--mgmt-text, #121722)' }}>
                {slot.purpose_description}
              </div>
              <div
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--mgmt-muted, #475569)',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                }}
              >
                Primär: <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>{slot.primary_model_id}</strong>
                {slot.fallback_model_id ? ` · Failover: ${slot.fallback_model_id}` : ''}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)' }}>
                Max-Output:{' '}
                {slot.configured_max_output_tokens
                  ? slot.configured_max_output_tokens.toLocaleString('de-DE')
                  : 'Standard'}{' '}
                Tokens
                {slot.uses_prompt_caching ? ' · Prompt-Caching aktiv' : ''}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* FILTER- & ZUSTÄNDIGKEITS-LEISTE */}
      <div className="tc-between ar-bar">
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`tc-chip ${statusFilter === 'active' ? (urgentItemsCount > 0 ? 'tc-chip-alert' : 'tc-chip-pri') : ''}`}
            onClick={() => setStatusFilter('active')}
          >
            Offen / Zur Prüfung ({activeItemsCount}
            {urgentItemsCount > 0 ? ` · ${urgentItemsCount} wichtig` : ''})
          </button>
          <button
            type="button"
            className={`tc-chip ${statusFilter === 'umgesetzt' ? 'tc-chip-pri' : ''}`}
            onClick={() => setStatusFilter('umgesetzt')}
          >
            Umgesetzt
          </button>
          <button
            type="button"
            className={`tc-chip ${statusFilter === 'ignoriert' ? 'tc-chip-pri' : ''}`}
            onClick={() => setStatusFilter('ignoriert')}
          >
            Ignoriert
          </button>
          <button
            type="button"
            className={`tc-chip ${statusFilter === 'all' ? 'tc-chip-pri' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            Alle ({radarItems.length})
          </button>

          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            aria-label="Provider filtern"
            className="ar-sel"
          >
            <option value="all">Alle Provider</option>
            <option value="anthropic">Anthropic Claude</option>
            <option value="google_gemini">Google Gemini</option>
            <option value="groq">Groq LPU</option>
            <option value="openai">OpenAI</option>
            <option value="supabase">Supabase</option>
            <option value="resend">Resend</option>
          </select>
        </div>

        <button
          type="button"
          className="tc-chip"
          onClick={() => setTaskAssignee((prev) => (prev === 'jens' ? 'nico' : 'jens'))}
          title="Ziel-Zuständigkeit für 1-Klick-Aufgaben aus dem KI-Radar wechseln"
        >
          Task-Zuweisung:{' '}
          <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>
            {taskAssignee === 'jens' ? 'Jens' : 'Nico'}
          </strong>
        </button>
      </div>

      {/* LISTE DER KI-UPDATE-EMPFEHLUNGEN */}
      {loading ? (
        <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--mgmt-muted, #475569)' }}>
          Lade KI-Update-Radar...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="tc-card" style={{ textAlign: 'center', color: 'var(--mgmt-muted, #475569)', padding: '1.4rem' }}>
          Keine KI-Radar-Meldungen in dieser Filteransicht. Klicke oben auf{' '}
          <strong style={{ color: 'var(--mgmt-text, #121722)' }}>„KI-Radar-Scan jetzt starten“</strong> für einen
          Live-Abgleich aller Provider-APIs, Feeds und Technik-Mails.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          {filteredItems.map((item) => {
            const sev = severityMeta(item.severity);
            const isBusy = busyItemId === item.id;
            return (
              <div
                key={item.id}
                className="tc-card"
                style={{
                  borderLeft: `4px solid ${
                    sev.isAlert ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)'
                  }`,
                }}
              >
                <div className="tc-between">
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span
                      className={`tc-badge ${sev.isAlert ? 'tc-badge-alert' : ''}`}
                      style={{ color: sev.isMuted ? 'var(--mgmt-muted, #475569)' : undefined }}
                    >
                      {sev.label}
                    </span>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--mgmt-text, #121722)' }}>
                      {PROVIDER_LABELS[item.provider] || item.provider}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted, #475569)', fontWeight: 600 }}>
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                    <span style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)' }}>
                      · {sourceBadgeLabel(item.source_type)} · {new Date(item.detected_at).toLocaleDateString('de-DE')}
                    </span>
                    {item.effective_date && (
                      <span className="tc-badge tc-badge-alert">
                        Stichtag: {new Date(item.effective_date).toLocaleDateString('de-DE')}
                      </span>
                    )}
                    {item.linked_task_id && <span className="tc-badge">Aufgabe angelegt</span>}
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {item.source_url && (
                      <a href={item.source_url} target="_blank" rel="noopener noreferrer" className="tc-chip">
                        Quelle
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      className="tc-chip tc-chip-pri"
                      onClick={() => handlePromoteToTask(item)}
                    >
                      Aufgabe ({taskAssignee === 'jens' ? 'Jens' : 'Nico'})
                    </button>
                    {item.status !== 'geprueft' && item.status !== 'umgesetzt' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        className="tc-chip"
                        onClick={() => handleStatusUpdate(item, 'geprueft')}
                      >
                        Geprüft
                      </button>
                    )}
                    {item.status !== 'umgesetzt' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        className="tc-chip tc-chip-pri"
                        onClick={() => handleStatusUpdate(item, 'umgesetzt')}
                      >
                        Umgesetzt
                      </button>
                    )}
                    {item.status !== 'ignoriert' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        className="tc-chip"
                        onClick={() => handleStatusUpdate(item, 'ignoriert')}
                      >
                        Ignorieren
                      </button>
                    )}
                  </div>
                </div>

                <strong style={{ fontSize: '0.94rem', color: 'var(--mgmt-text, #121722)' }}>{item.title}</strong>
                <div style={{ fontSize: '0.83rem', color: 'var(--mgmt-muted, #475569)' }}>{item.summary}</div>

                {(item.current_sonar_model_id ||
                  item.detected_model_id ||
                  item.token_or_price_delta ||
                  item.affected_edge_functions?.length > 0) && (
                  <div
                    style={{
                      display: 'flex',
                      gap: '0.65rem',
                      flexWrap: 'wrap',
                      fontSize: '0.75rem',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      color: 'var(--mgmt-muted, #475569)',
                    }}
                  >
                    {item.current_sonar_model_id && (
                      <span>
                        IST: <strong style={{ color: 'var(--mgmt-text, #121722)' }}>{item.current_sonar_model_id}</strong>
                      </span>
                    )}
                    {item.detected_model_id && (
                      <span>
                        NEU: <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>{item.detected_model_id}</strong>
                      </span>
                    )}
                    {item.token_or_price_delta && (
                      <span>
                        Delta: <strong style={{ color: 'var(--mgmt-orange, #C2410C)' }}>{item.token_or_price_delta}</strong>
                      </span>
                    )}
                    {Array.isArray(item.affected_edge_functions) && item.affected_edge_functions.length > 0 && (
                      <span>
                        Edge Functions:{' '}
                        <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>
                          {item.affected_edge_functions.join(', ')}
                        </strong>
                      </span>
                    )}
                  </div>
                )}

                <div className="ar-rec">
                  <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>Empfehlung:</strong> {item.recommended_action}
                  {item.code_change_hint ? ` (${item.code_change_hint})` : ''}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* EINGEGANGENE TECHNIK-MAILS (STUFE 5.7 – technik@in.sonar-hub.de) */}
      {showTechMailStream && (
        <div className="tc-card" style={{ borderLeft: '4px solid var(--mgmt-blue, #0F3D6E)' }}>
          <div className="tc-between">
            <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)', fontSize: '0.95rem' }}>
              Automatischer Technik-Kanal (<code>technik@in.sonar-hub.de</code> · {techMails.length} letzte Eingänge)
            </strong>
            <span style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted, #475569)' }}>
              Im SONAR Cockpit unter Label „Technik“ archiviert &amp; als Aufgabe übergeben
            </span>
          </div>

          {techMails.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted, #475569)' }}>
              Noch keine Technik-Mails auf <code>technik@in.sonar-hub.de</code> eingegangen – neue Vercel-, GitHub-,
              Supabase- &amp; KI-Provider-Mails erscheinen hier automatisch.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.25rem' }}>
              {techMails.slice(0, 10).map((m) => (
                <div key={m.id} className="tc-between ar-subbox" style={{ fontSize: '0.8rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem' }}>
                    <strong style={{ color: 'var(--mgmt-text, #121722)' }}>{m.subject}</strong>
                    <span style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)' }}>
                      Von: {m.from_name ? `${m.from_name} (${m.from_email})` : m.from_email} ·{' '}
                      {new Date(m.received_at).toLocaleString('de-DE')}
                    </span>
                  </div>
                  <span className="tc-badge">
                    {m.handoff_task_id ? 'Auto-Task angelegt' : 'Archiviert (Technik)'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
