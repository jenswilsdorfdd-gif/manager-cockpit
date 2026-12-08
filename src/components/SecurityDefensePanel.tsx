import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { supabase } from '../supabase';
import { useManagement } from '../lib/managementContext';

interface LockdownState {
  is_locked_down?: boolean;
  lockdown_level?: string;
  reason?: string | null;
  triggered_by_email?: string | null;
  triggered_via?: string | null;
  locked_at?: string | null;
  unlocked_at?: string | null;
}

interface QuarantineRow {
  id: string;
  user_id: string;
  user_email: string | null;
  is_quarantined: boolean;
  anomaly_type: string;
  reason: string;
  quarantined_by_email: string | null;
  quarantined_at: string;
  released_at: string | null;
}

interface SupportGrantRow {
  id: string;
  grantor_user_id: string;
  grantor_email: string | null;
  organ: string;
  reason: string | null;
  is_active: boolean;
  granted_at: string;
  expires_at: string;
  revoked_at: string | null;
  access_count: number;
  last_accessed_by_email: string | null;
}

interface SecurityEventRow {
  id: string;
  user_email: string | null;
  organ: string;
  event_type: string;
  severity: string;
  created_at: string;
}

interface DeploymentRow {
  service_key: string;
  organ_name: string;
  service_type: string;
  repo_name?: string | null;
  live_url: string | null;
  standby_url?: string | null;
  expected_commit_sha: string | null;
  last_deployed_sha: string | null;
  last_checked_at: string | null;
  drift_status: string;
  drift_message: string | null;
}

interface MfaFactorItem {
  id: string;
  friendly_name?: string;
  status: string;
  factor_type?: string;
}

export interface SecurityDefensePanelProps {
  onDataChanged?: () => void;
  onFeedback?: (msg: string) => void;
  onError?: (msg: string) => void;
}

function extractErr(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || fallback)
    : fallback;
}

function safeBuildMetaUrl(liveUrl: string | null): string | null {
  if (!liveUrl) return null;
  try {
    const parsed = new URL(liveUrl);
    return `${parsed.origin}/build-meta.json`;
  } catch {
    return null;
  }
}

async function computeDeviceHash(): Promise<string> {
  let seed = '';
  try {
    seed = localStorage.getItem('sonar_device_id_v1') || '';
    if (!seed) {
      seed =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem('sonar_device_id_v1', seed);
    }
  } catch {
    seed = `${Date.now()}-fallback`;
  }
  const raw = `${seed}|${typeof navigator !== 'undefined' ? navigator.userAgent : 'browser'}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `dev_${seed.replace(/[^a-zA-Z0-9]/g, '')}_fallback123456`;
}

function driftBadge(status: string): { color: string; border: string; label: string } {
  if (status === 'synced') {
    return { color: '#4ade80', border: 'rgba(255,255,255,0.07)', label: 'SYNCHRON' };
  }
  if (status === 'drift_detected') {
    return { color: '#fbbf24', border: 'rgba(245,158,11,0.55)', label: 'DRIFT ERKANNT' };
  }
  if (status === 'unreachable') {
    return { color: '#f43f5e', border: 'rgba(244,63,94,0.65)', label: 'NICHT ERREICHBAR' };
  }
  return { color: '#94a3b8', border: 'rgba(255,255,255,0.07)', label: 'PRÜFUNG AUSSTEHEND' };
}

export default function SecurityDefensePanel({
  onDataChanged,
  onFeedback,
  onError,
}: SecurityDefensePanelProps) {
  const { isHqWorkspace } = useManagement();

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [lockdown, setLockdown] = useState<LockdownState>({});
  const [quarantines, setQuarantines] = useState<QuarantineRow[]>([]);
  const [grants, setGrants] = useState<SupportGrantRow[]>([]);
  const [events, setEvents] = useState<SecurityEventRow[]>([]);
  const [deployments, setDeployments] = useState<DeploymentRow[]>([]);

  // DEFCON & Quarantäne-Steuerung
  const [lockReason, setLockReason] = useState('');
  const [confirmLockStep, setConfirmLockStep] = useState(false);
  const [quarEmail, setQuarEmail] = useState('');
  const [quarType, setQuarType] = useState('manual');
  const [quarReason, setQuarReason] = useState('');

  // Native Supabase TOTP-2FA
  const [mfaFactors, setMfaFactors] = useState<MfaFactorItem[]>([]);
  const [enrollFactorId, setEnrollFactorId] = useState<string | null>(null);
  const [enrollQrSrc, setEnrollQrSrc] = useState<string | null>(null);
  const [enrollSecret, setEnrollSecret] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');

  const notifyOk = useCallback((msg: string) => onFeedback?.(msg), [onFeedback]);
  const notifyErr = useCallback((msg: string) => onError?.(msg), [onError]);

  const loadSnapshot = useCallback(async () => {
    if (!isHqWorkspace) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [snapRes, mfaRes, regRes] = await Promise.all([
        supabase.rpc('hq_get_security_defense_snapshot'),
        supabase.auth.mfa.listFactors(),
        supabase
          .from('sonar_deployment_registry')
          .select('*')
          .eq('is_active', true)
          .order('service_type', { ascending: false })
          .order('service_key', { ascending: true }),
      ]);
      if (snapRes.error) throw snapRes.error;
      const snap = (snapRes.data || {}) as Record<string, unknown>;
      setLockdown((snap.lockdown as LockdownState) || {});
      setQuarantines(Array.isArray(snap.quarantines) ? (snap.quarantines as QuarantineRow[]) : []);
      setGrants(Array.isArray(snap.support_grants) ? (snap.support_grants as SupportGrantRow[]) : []);
      setEvents(Array.isArray(snap.security_events) ? (snap.security_events as SecurityEventRow[]) : []);

      if (!regRes.error && Array.isArray(regRes.data) && regRes.data.length > 0) {
        setDeployments(regRes.data as DeploymentRow[]);
      } else {
        setDeployments(Array.isArray(snap.deployments) ? (snap.deployments as DeploymentRow[]) : []);
      }

      if (!mfaRes.error && mfaRes.data?.totp) {
        setMfaFactors(mfaRes.data.totp as MfaFactorItem[]);
      }
    } catch (err: unknown) {
      notifyErr(extractErr(err, 'Sicherheits-Leitstand konnte nicht geladen werden.'));
    } finally {
      setLoading(false);
    }
  }, [isHqWorkspace, notifyErr]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const invokeGuard = async (action: string, payload: Record<string, unknown>, okText: string) => {
    setBusyAction(action);
    try {
      const { data, error } = await supabase.functions.invoke('sonar-security-guard', {
        body: { action, ...payload },
      });
      if (error) throw error;
      if (data?.error) throw new Error(String(data.error));
      notifyOk(okText);
      setConfirmLockStep(false);
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      notifyErr(extractErr(err, `Sicherheits-Aktion (${action}) fehlgeschlagen.`));
    } finally {
      setBusyAction(null);
    }
  };

  const handleAcknowledgeDeploy = async (serviceKey: string | null, allEdges: boolean) => {
    const actionKey = allEdges ? 'ack_all_edges' : `ack_${serviceKey || ''}`;
    setBusyAction(actionKey);
    try {
      const { data, error } = await supabase.rpc('hq_acknowledge_deployment_sync', {
        p_service_key: serviceKey,
        p_acknowledge_all_edges: allEdges,
      });
      if (error) throw error;
      const count = Number((data as { updated_count?: number } | null)?.updated_count || 0);
      notifyOk(
        allEdges
          ? `✓ Alle erreichbaren Supabase-Edge-Functions als synchron quittiert (${count} Dienste).`
          : `✓ Supabase-Deployment für ${serviceKey} als synchron quittiert.`
      );
      await loadSnapshot();
      onDataChanged?.();
    } catch (err: unknown) {
      notifyErr(extractErr(err, 'Deployment-Quittierung fehlgeschlagen.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleQuarantineSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quarEmail.trim()) return;
    await invokeGuard(
      'quarantine_tenant',
      {
        target_email: quarEmail.trim().toLowerCase(),
        anomaly_type: quarType,
        reason: quarReason.trim() || 'Manuelle Sicherheits-Quarantäne durch SONAR HQ',
      },
      `🔒 Mandant ${quarEmail.trim()} wurde sofort in Einzel-Quarantäne gesetzt.`
    );
    setQuarEmail('');
    setQuarReason('');
  };

  const handleStartMfaEnroll = async () => {
    setBusyAction('mfa_enroll');
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `SONAR HQ (${new Date().toLocaleDateString('de-DE')})`,
      });
      if (error) throw error;
      const qrRaw = String(data?.totp?.qr_code || '');
      const qrSrc = qrRaw.startsWith('data:')
        ? qrRaw
        : `data:image/svg+xml;utf-8,${encodeURIComponent(qrRaw)}`;
      setEnrollFactorId(data?.id || null);
      setEnrollQrSrc(qrSrc);
      setEnrollSecret(data?.totp?.secret || null);
      setTotpCode('');
    } catch (err: unknown) {
      notifyErr(
        extractErr(err, '2FA-Einrichtung konnte nicht gestartet werden (ist TOTP in Supabase Auth aktiviert?).')
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyMfaEnroll = async (e: FormEvent) => {
    e.preventDefault();
    if (!enrollFactorId || totpCode.trim().length < 6) return;
    setBusyAction('mfa_verify');
    try {
      const { data: chal, error: chalErr } = await supabase.auth.mfa.challenge({ factorId: enrollFactorId });
      if (chalErr || !chal?.id) throw chalErr || new Error('MFA-Challenge fehlgeschlagen.');
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: enrollFactorId,
        challengeId: chal.id,
        code: totpCode.trim(),
      });
      if (verErr) throw verErr;

      // Aktuelles Gerät direkt für 30 Tage als vertrauenswürdig hinterlegen
      const hash = await computeDeviceHash();
      await supabase.rpc('register_my_trusted_device', {
        p_device_hash: hash,
        p_device_label: 'SONAR HQ Browser (2FA-Ersteinrichtung)',
        p_days: 30,
      });

      setEnrollFactorId(null);
      setEnrollQrSrc(null);
      setEnrollSecret(null);
      setTotpCode('');
      notifyOk('✓ 2FA (Authenticator-App) aktiv und dieses Gerät für 30 Tage freigegeben.');
      await loadSnapshot();
    } catch (err: unknown) {
      notifyErr(extractErr(err, '6-stelliger Authenticator-Code ungültig.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleUnenrollFactor = async (factorId: string) => {
    setBusyAction('mfa_remove');
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
      notifyOk('✓ 2FA-Faktor entfernt.');
      await loadSnapshot();
    } catch (err: unknown) {
      notifyErr(extractErr(err, '2FA-Faktor konnte nicht entfernt werden.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleTrustCurrentDevice = async () => {
    setBusyAction('trust_device');
    try {
      const hash = await computeDeviceHash();
      const { error } = await supabase.rpc('register_my_trusted_device', {
        p_device_hash: hash,
        p_device_label: 'SONAR HQ Arbeitsgerät',
        p_days: 30,
      });
      if (error) throw error;
      notifyOk('✓ Dieses Gerät ist für 30 Tage als vertrauenswürdig gespeichert.');
    } catch (err: unknown) {
      notifyErr(extractErr(err, 'Gerätevertrauen konnte nicht gespeichert werden.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevokeDevices = async () => {
    setBusyAction('revoke_devices');
    try {
      const { data, error } = await supabase.rpc('revoke_my_trusted_devices');
      if (error) throw error;
      notifyOk(`✓ ${Number(data?.revoked_count || 0)} vertrauenswürdige(s) Gerät(e) widerrufen.`);
    } catch (err: unknown) {
      notifyErr(extractErr(err, 'Geräte konnten nicht widerrufen werden.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleLogSupportAccess = async (grant: SupportGrantRow) => {
    setBusyAction(grant.id);
    try {
      const { error } = await supabase.rpc('hq_log_support_grant_access', {
        p_grant_id: grant.id,
        p_note: `Support-Einblick aus Flügel B (${grant.organ})`,
      });
      if (error) throw error;
      notifyOk(`✓ Break-Glass-Support-Einblick für ${grant.grantor_email || grant.grantor_user_id} protokolliert.`);
      await loadSnapshot();
    } catch (err: unknown) {
      notifyErr(extractErr(err, 'Support-Einblick konnte nicht protokolliert werden.'));
    } finally {
      setBusyAction(null);
    }
  };

  if (!isHqWorkspace) return null;

  const isLocked = Boolean(lockdown.is_locked_down);
  const verifiedTotp = mfaFactors.filter((f) => f.status === 'verified');
  const activeGrants = grants.filter((g) => g.is_active && !g.revoked_at && new Date(g.expires_at) > new Date());
  const driftedEdgeCount = deployments.filter(
    (d) => d.service_type === 'edge_function' && d.drift_status === 'drift_detected'
  ).length;
  const hasEdgeServices = deployments.some((d) => d.service_type === 'edge_function');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* 1. ROTER 1-KLICK-„HAUS-DICHT“-NOTFALLSCHALTER (DEFCON LOCKDOWN) */}
      <div
        className="tc-card"
        style={{
          borderLeft: `5px solid ${isLocked ? '#ef4444' : '#10b981'}`,
          background: isLocked ? 'rgba(153,27,27,0.28)' : 'rgba(31,41,55,0.9)',
        }}
      >
        <div className="tc-between">
          <div>
            <strong style={{ fontSize: '1.08rem', color: isLocked ? '#fca5a5' : '#6ee7b7' }}>
              {isLocked
                ? '🚨 DEFCON LOCKDOWN AKTIV – DAS HAUS IST DICHT!'
                : '🛡️ Sicherheitsstatus: NORMALBETRIEB (Notfallschalter bereit)'}
            </strong>
            <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '0.2rem' }}>
              {isLocked
                ? `Verriegelt am ${lockdown.locked_at ? new Date(lockdown.locked_at).toLocaleString('de-DE') : '-'} durch ${lockdown.triggered_by_email || 'System'} (${lockdown.triggered_via || '-'}) • Grund: ${lockdown.reason || '-'}`
                : 'Kappt auf Knopfdruck sofort alle externen Sessions, Exporte, KI-Aufrufe & Versandkanäle. Dein Owner-Zugang und stille Inbound-Sicherung bleiben aktiv.'}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={busyAction !== null}
              className="tc-chip"
              style={{ borderColor: '#f59e0b', color: '#fcd34d' }}
              onClick={() =>
                invokeGuard(
                  'send_mobile_alert',
                  { is_test: true, reason: 'Funktionstest des mobilen DEFCON-Notfalllinks aus Flügel B' },
                  '📱 Test-Notfall-Link (30 Min. gültig, POST-gesichert) wurde ans Handy / E-Mail gesendet.'
                )
              }
            >
              📱 Test-Notfall-Link ans Handy
            </button>
            <button type="button" className="tc-chip" onClick={loadSnapshot}>
              ↻ Status prüfen
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.35rem' }}>
          <input
            type="text"
            value={lockReason}
            onChange={(e) => setLockReason(e.target.value)}
            placeholder={
              isLocked
                ? 'Entwarnungs-Notiz (optional)...'
                : 'Grund für Notfallverschluss (z. B. Verdächtige Aktivität)...'
            }
            style={{
              flex: '1 1 240px',
              padding: '0.5rem 0.75rem',
              borderRadius: '8px',
              background: '#0b0f19',
              color: '#f9fafb',
              border: '1px solid rgba(255,255,255,0.16)',
              fontSize: '0.83rem',
            }}
          />

          {isLocked ? (
            <button
              type="button"
              disabled={busyAction !== null}
              className="tc-btn tc-btn-pri"
              onClick={() =>
                invokeGuard(
                  'deactivate_lockdown',
                  { reason: lockReason.trim() || 'Entwarnung durch SONAR HQ' },
                  '✅ DEFCON Lockdown aufgehoben – reguläre Zugänge wieder freigegeben.'
                )
              }
            >
              {busyAction === 'deactivate_lockdown' ? '⏳ Entriegelt...' : '🔓 Entwarnung: Haus wieder öffnen'}
            </button>
          ) : !confirmLockStep ? (
            <button
              type="button"
              disabled={busyAction !== null}
              className="tc-btn"
              style={{ background: '#dc2626', color: '#ffffff', borderColor: '#f87171', fontWeight: 800 }}
              onClick={() => setConfirmLockStep(true)}
            >
              🚨 ROTER KNOPF: HAUS DICHT MACHEN
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={busyAction !== null}
                className="tc-btn"
                style={{ background: '#991b1b', color: '#ffffff', borderColor: '#fca5a5', fontWeight: 900 }}
                onClick={() =>
                  invokeGuard(
                    'activate_lockdown',
                    { reason: lockReason.trim() || 'Sofortiger 1-Klick-DEFCON-Lockdown aus Flügel B' },
                    '🚨 HAUS IST DICHT: Alle externen Zugänge wurden sofort eingefroren!'
                  )
                }
              >
                {busyAction === 'activate_lockdown' ? '⏳ Verriegelt...' : '⚠️ JETZT ENDGÜLTIG VERRIEGELN'}
              </button>
              <button type="button" className="tc-chip" onClick={() => setConfirmLockStep(false)}>
                Abbrechen
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. NATIVE 2FA (TOTP) & 30-TAGE-GERÄTEVERTRAUEN + ZERO-STANDING-ACCESS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '0.9rem' }}>
        <div className="tc-card" style={{ borderTop: '3px solid #38bdf8' }}>
          <div className="tc-between">
            <strong style={{ color: '#7dd3fc' }}>🔐 2-Faktor-Schutz (TOTP) &amp; 30-Tage-Gerätevertrauen</strong>
            <span style={{ fontSize: '0.73rem', fontWeight: 800, color: verifiedTotp.length > 0 ? '#4ade80' : '#fbbf24' }}>
              {verifiedTotp.length > 0 ? `✓ ${verifiedTotp.length} App(s) aktiv` : 'Noch einzurichten'}
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
            Schützt deinen HQ-Login per Google/Microsoft Authenticator (oder 1Password). Vertrauenswürdige Arbeitsgeräte bleiben 30 Tage nervfrei freigeschaltet.
          </div>

          {verifiedTotp.map((f) => (
            <div
              key={f.id}
              className="tc-between"
              style={{ padding: '0.45rem 0.65rem', borderRadius: '8px', background: '#111827', fontSize: '0.78rem' }}
            >
              <span>✓ {f.friendly_name || 'Authenticator-App'} (aktiv)</span>
              <button type="button" className="tc-chip" style={{ color: '#fca5a5' }} onClick={() => handleUnenrollFactor(f.id)}>
                Entfernen
              </button>
            </div>
          ))}

          {enrollQrSrc && enrollFactorId ? (
            <form
              onSubmit={handleVerifyMfaEnroll}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.6rem',
                padding: '0.75rem',
                borderRadius: '10px',
                background: '#0b0f19',
                border: '1px solid #38bdf8',
              }}
            >
              <div style={{ fontSize: '0.78rem', color: '#e2e8f0' }}>
                1. QR-Code mit deiner Authenticator-App scannen (oder Code manuell eingeben):
              </div>
              <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <img
                  src={enrollQrSrc}
                  alt="2FA QR-Code"
                  style={{ width: '132px', height: '132px', background: '#fff', padding: '6px', borderRadius: '8px' }}
                />
                {enrollSecret && (
                  <code style={{ fontSize: '0.72rem', color: '#a5f3fc', wordBreak: 'break-all', flex: '1 1 140px' }}>
                    {enrollSecret}
                  </code>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-stelliger Code"
                  style={{
                    flex: 1,
                    padding: '0.48rem 0.7rem',
                    borderRadius: '8px',
                    background: '#111827',
                    color: '#fff',
                    border: '1px solid rgba(255,255,255,0.2)',
                    fontSize: '0.85rem',
                    letterSpacing: '0.15em',
                  }}
                />
                <button type="submit" disabled={busyAction !== null} className="tc-btn tc-btn-pri">
                  Bestätigen
                </button>
                <button
                  type="button"
                  className="tc-chip"
                  onClick={() => {
                    setEnrollFactorId(null);
                    setEnrollQrSrc(null);
                  }}
                >
                  ✕
                </button>
              </div>
            </form>
          ) : (
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.2rem' }}>
              <button type="button" disabled={busyAction !== null} className="tc-btn tc-btn-pri" onClick={handleStartMfaEnroll}>
                + Authenticator-App einrichten
              </button>
              <button type="button" disabled={busyAction !== null} className="tc-chip" onClick={handleTrustCurrentDevice}>
                💻 Gerät 30 Tage vertrauen
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                className="tc-chip"
                style={{ color: '#fca5a5' }}
                onClick={handleRevokeDevices}
              >
                Alle Geräte widerrufen
              </button>
            </div>
          )}
        </div>

        {/* ZERO-STANDING-ACCESS: 60-MIN.-SUPPORT-FREIGABEN */}
        <div className="tc-card" style={{ borderTop: '3px solid #c084fc' }}>
          <div className="tc-between">
            <strong style={{ color: '#e9d5ff' }}>🔑 Zero-Standing-Access (60-Min.-Support-Freigaben)</strong>
            <span style={{ fontSize: '0.73rem', fontWeight: 800, color: activeGrants.length > 0 ? '#6ee7b7' : '#94a3b8' }}>
              {activeGrants.length} aktiv
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
            § 203 StGB / DSGVO-Schutz: Einblick in Kunden-Akten nur bei aktivem, vom Mandanten geschaltetem 60-Minuten-Zeitfenster.
          </div>
          {activeGrants.length === 0 ? (
            <div
              style={{
                fontSize: '0.78rem',
                color: '#9ca3af',
                padding: '0.6rem',
                borderRadius: '8px',
                background: '#111827',
              }}
            >
              Aktuell hat kein Mandant eine Support-Freigabe geöffnet (Zero-Access aktiv).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {activeGrants.map((g) => (
                <div
                  key={g.id}
                  className="tc-between"
                  style={{ padding: '0.5rem 0.65rem', borderRadius: '8px', background: '#111827', fontSize: '0.78rem' }}
                >
                  <div>
                    <strong style={{ color: '#e9d5ff' }}>{g.grantor_email || g.grantor_user_id}</strong> ({g.organ})
                    <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
                      Läuft ab: {new Date(g.expires_at).toLocaleTimeString('de-DE')} Uhr • Zugriffe: {g.access_count}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    className="tc-chip"
                    style={{ color: '#86efac' }}
                    onClick={() => handleLogSupportAccess(g)}
                  >
                    👁️ Einblick protokollieren
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. EINZEL-MANDANTEN-QUARANTÄNE */}
      <div className="tc-card" style={{ borderLeft: '4px solid #f59e0b' }}>
        <strong style={{ color: '#fcd34d' }}>⚡ Einzel-Mandanten-Quarantäne (Anomalie- &amp; Brute-Force-Schutz)</strong>
        <form onSubmit={handleQuarantineSubmit} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            type="email"
            required
            value={quarEmail}
            onChange={(e) => setQuarEmail(e.target.value)}
            placeholder="E-Mail des Mandanten..."
            style={{
              flex: '1 1 200px',
              padding: '0.48rem 0.7rem',
              borderRadius: '8px',
              background: '#0b0f19',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.16)',
              fontSize: '0.82rem',
            }}
          />
          <select
            value={quarType}
            onChange={(e) => setQuarType(e.target.value)}
            style={{
              padding: '0.48rem 0.65rem',
              borderRadius: '8px',
              background: '#0b0f19',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.16)',
              fontSize: '0.82rem',
            }}
          >
            <option value="manual">Manuelle Sperre</option>
            <option value="mass_export">Massenexport-Verdacht</option>
            <option value="brute_force">Brute-Force / Phishing</option>
            <option value="api_abuse">API-Missbrauch</option>
          </select>
          <input
            type="text"
            value={quarReason}
            onChange={(e) => setQuarReason(e.target.value)}
            placeholder="Kurzer Grund..."
            style={{
              flex: '1 1 180px',
              padding: '0.48rem 0.7rem',
              borderRadius: '8px',
              background: '#0b0f19',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.16)',
              fontSize: '0.82rem',
            }}
          />
          <button
            type="submit"
            disabled={busyAction !== null}
            className="tc-chip"
            style={{ borderColor: '#f59e0b', color: '#fcd34d', fontWeight: 700 }}
          >
            🔒 Isolieren
          </button>
        </form>

        {quarantines.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.3rem' }}>
            {quarantines.slice(0, 8).map((q) => (
              <div
                key={q.id}
                className="tc-between"
                style={{ padding: '0.5rem 0.7rem', borderRadius: '8px', background: '#111827', fontSize: '0.78rem' }}
              >
                <div>
                  <strong style={{ color: q.is_quarantined ? '#fda4af' : '#86efac' }}>
                    {q.is_quarantined ? '🔒 GESPERRT' : '✓ FREIGEGEBEN'}: {q.user_email || q.user_id}
                  </strong>
                  <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
                    {q.anomaly_type} • {q.reason} ({new Date(q.quarantined_at).toLocaleString('de-DE')})
                  </div>
                </div>
                {q.is_quarantined && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    className="tc-chip"
                    style={{ color: '#86efac' }}
                    onClick={() =>
                      invokeGuard(
                        'release_tenant',
                        {
                          target_user_id: q.user_id,
                          target_email: q.user_email,
                          reason: 'Nach HQ-Prüfung freigegeben',
                        },
                        `🔓 Quarantäne für ${q.user_email || q.user_id} aufgehoben.`
                      )
                    }
                  >
                    🔓 Freigeben
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. GITHUB-VERCEL-SUPABASE DEPLOYMENT-DRIFT-WÄCHTER (6.2c PAKET 2) */}
      <div className="tc-card" style={{ borderLeft: '4px solid #38bdf8' }}>
        <div className="tc-between">
          <div>
            <strong style={{ color: '#7dd3fc' }}>
              🛰️ GitHub-↔-Vercel-↔-Supabase Deployment-Drift-Wächter ({deployments.length} Dienste)
            </strong>
            <div style={{ fontSize: '0.73rem', color: '#9ca3af', marginTop: '0.15rem' }}>
              Automatischer Commit-Abgleich via /build-meta.json (Vercel/Hetzner) &amp; Pfad-Historie (Supabase Edge Functions)
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            {hasEdgeServices && (
              <button
                type="button"
                disabled={busyAction !== null}
                className="tc-chip"
                style={{
                  borderColor: driftedEdgeCount > 0 ? '#f59e0b' : 'rgba(52,211,153,0.45)',
                  color: driftedEdgeCount > 0 ? '#fde68a' : '#86efac',
                }}
                onClick={() => handleAcknowledgeDeploy(null, true)}
              >
                {busyAction === 'ack_all_edges'
                  ? '⏳ Quittiere...'
                  : driftedEdgeCount > 0
                  ? `✓ Alle Edge-Deploys quittieren (${driftedEdgeCount})`
                  : '✓ Alle Edge-Deploys quittieren'}
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div style={{ fontSize: '0.8rem', color: '#9ca3af' }}>Lade Deployment-Registry...</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(275px, 1fr))', gap: '0.6rem' }}>
            {deployments.map((d) => {
              const badge = driftBadge(d.drift_status);
              const isFrontend = d.service_type.startsWith('frontend');
              const buildMetaHref = isFrontend ? safeBuildMetaUrl(d.live_url) : null;
              const isEdgeDrift = d.service_type === 'edge_function' && d.drift_status === 'drift_detected';

              return (
                <div
                  key={d.service_key}
                  style={{
                    padding: '0.65rem 0.78rem',
                    borderRadius: '8px',
                    background: '#111827',
                    border: `1px solid ${badge.border}`,
                    fontSize: '0.76rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.32rem',
                  }}
                >
                  <div className="tc-between" style={{ gap: '0.4rem' }}>
                    <strong style={{ fontFamily: 'monospace', color: '#f1f5f9', wordBreak: 'break-all' }}>
                      {d.service_key}
                    </strong>
                    <span style={{ color: badge.color, fontWeight: 800, fontSize: '0.68rem', whiteSpace: 'nowrap' }}>
                      {badge.label}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontFamily: 'monospace' }}>
                    {d.organ_name}
                    {(d.expected_commit_sha || d.last_deployed_sha) && (
                      <>
                        {' • '}GitHub: <span style={{ color: '#cbd5e1' }}>{d.expected_commit_sha || '–'}</span>
                        {' ↔ '}Live: <span style={{ color: '#cbd5e1' }}>{d.last_deployed_sha || '–'}</span>
                      </>
                    )}
                  </div>

                  <div style={{ color: '#9ca3af', lineHeight: 1.38 }}>
                    {d.drift_message ||
                      (d.last_checked_at
                        ? `Geprüft: ${new Date(d.last_checked_at).toLocaleString('de-DE')}`
                        : 'Wartet auf nächsten 7-Säulen-Check-up-Lauf')}
                  </div>

                  {(isFrontend || isEdgeDrift) && (
                    <div style={{ display: 'flex', gap: '0.38rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
                      {isFrontend && d.live_url && (
                        <a
                          href={d.live_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tc-chip"
                          style={{ padding: '0.18rem 0.48rem', fontSize: '0.69rem', color: '#6ee7b7' }}
                        >
                          ↗ Live
                        </a>
                      )}
                      {isFrontend && d.standby_url && (
                        <a
                          href={d.standby_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tc-chip"
                          style={{ padding: '0.18rem 0.48rem', fontSize: '0.69rem', color: '#67e8f9' }}
                        >
                          ↗ Standby
                        </a>
                      )}
                      {isFrontend && buildMetaHref && (
                        <a
                          href={buildMetaHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tc-chip"
                          style={{ padding: '0.18rem 0.48rem', fontSize: '0.69rem' }}
                        >
                          {'{ }'} build-meta
                        </a>
                      )}
                      {isEdgeDrift && (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          className="tc-chip"
                          style={{
                            padding: '0.18rem 0.52rem',
                            fontSize: '0.7rem',
                            borderColor: '#f59e0b',
                            color: '#fde68a',
                          }}
                          onClick={() => handleAcknowledgeDeploy(d.service_key, false)}
                        >
                          {busyAction === `ack_${d.service_key}` ? '⏳...' : '✓ Supabase-Deploy quittieren'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. SICHERHEITS-EREIGNIS-STREAM */}
      {events.length > 0 && (
        <div className="tc-card" style={{ padding: '0.85rem 1rem' }}>
          <strong style={{ fontSize: '0.88rem', color: '#cbd5e1' }}>
            📜 Letzte Sicherheits- &amp; Break-Glass-Ereignisse ({events.length})
          </strong>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.25rem' }}>
            {events.slice(0, 10).map((ev) => (
              <div
                key={ev.id}
                className="tc-between"
                style={{ fontSize: '0.75rem', padding: '0.35rem 0.55rem', borderRadius: '6px', background: '#111827' }}
              >
                <span>
                  <strong
                    style={{
                      color:
                        ev.severity === 'kritisch' ? '#fda4af' : ev.severity === 'hoch' ? '#fcd34d' : '#7dd3fc',
                    }}
                  >
                    [{ev.event_type}]
                  </strong>{' '}
                  {ev.user_email || 'System'} ({ev.organ})
                </span>
                <span style={{ color: '#6b7280', fontFamily: 'monospace' }}>
                  {new Date(ev.created_at).toLocaleString('de-DE')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}