// src/components/HqSecurityGate.tsx
// Stufe 6.2d: Verpflichtendes HQ-2FA-Gate (TOTP + 30-Tage-Gerätevertrauen) sowie DEFCON- & Quarantäne-Schranke

import { useState, useEffect, useCallback, type FormEvent, type ReactNode } from 'react';
import { supabase } from '../supabase';
import { useManagement } from '../lib/managementContext';

interface GateStateResponse {
  is_locked_down?: boolean;
  lockdown_notice?: string | null;
  is_protected_owner?: boolean;
  is_hq_member?: boolean;
  is_quarantined?: boolean;
  quarantine_reason?: string | null;
  jwt_aal?: string;
  device_trusted?: boolean;
}

interface TotpFactorItem {
  id: string;
  friendly_name?: string;
  status: string;
}

export interface HqSecurityGateProps {
  children: ReactNode;
  onLogout: () => Promise<void>;
  onNavigateHome: () => void;
}

export async function computeSonarDeviceHash(): Promise<string> {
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

function getErrMsg(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || fallback)
    : fallback;
}

export default function HqSecurityGate({
  children,
  onLogout,
  onNavigateHome,
}: HqSecurityGateProps) {
  const { actorEmail, isHqWorkspace } = useManagement();

  const [checking, setChecking] = useState(true);
  const [gate, setGate] = useState<GateStateResponse>({});
  const [verifiedFactors, setVerifiedFactors] = useState<TotpFactorItem[]>([]);
  const [currentAal, setCurrentAal] = useState<string>('aal1');
  const [sessionUnlocked, setSessionUnlocked] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);

  const [enrollFactorId, setEnrollFactorId] = useState<string | null>(null);
  const [enrollQrSrc, setEnrollQrSrc] = useState<string | null>(null);
  const [enrollSecret, setEnrollSecret] = useState<string | null>(null);

  const evaluateGate = useCallback(async () => {
    setChecking(true);
    setErrorMsg(null);
    try {
      const hash = await computeSonarDeviceHash();
      const [gateRes, factorsRes, aalRes] = await Promise.all([
        supabase.rpc('get_my_security_gate_state', {
          p_device_hash: hash,
          p_organ: 'managercockpit',
        }),
        supabase.auth.mfa.listFactors(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      ]);

      if (!gateRes.error && gateRes.data) {
        setGate(gateRes.data as GateStateResponse);
      }
      const totpList = (!factorsRes.error && factorsRes.data?.totp
        ? factorsRes.data.totp
        : []) as TotpFactorItem[];
      setVerifiedFactors(totpList.filter((f) => f.status === 'verified'));

      if (!aalRes.error && aalRes.data?.currentLevel) {
        setCurrentAal(aalRes.data.currentLevel);
      }
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Sicherheitsstatus konnte nicht geprüft werden.'));
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    evaluateGate();
  }, [evaluateGate]);

  const handleStartEnroll = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      // Abgebrochene Alt-Entwürfe bereinigen, damit Supabase keinen Namenskonflikt wirft
      const existing = await supabase.auth.mfa.listFactors();
      const unverified = (existing.data?.totp || []).filter((f) => f.status !== 'verified');
      for (const old of unverified) {
        await supabase.auth.mfa.unenroll({ factorId: old.id });
      }

      const stamp = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `SONAR HQ (${new Date().toLocaleDateString('de-DE')} ${stamp})`,
      });
      if (error) throw error;

      const qrRaw = String(data?.totp?.qr_code || '');
      const qrSrc = qrRaw.startsWith('data:')
        ? qrRaw
        : `data:image/svg+xml;utf-8,${encodeURIComponent(qrRaw)}`;

      setEnrollFactorId(data?.id || null);
      setEnrollQrSrc(qrSrc);
      setEnrollSecret(data?.totp?.secret || null);
      setCode('');
    } catch (err: unknown) {
      setErrorMsg(
        getErrMsg(
          err,
          '2FA-Kopplung konnte nicht gestartet werden. Prüfe in Supabase -> Authentication -> Multi-Factor, ob TOTP aktiv ist.'
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (e: FormEvent, targetFactorId: string) => {
    e.preventDefault();
    if (!targetFactorId || code.trim().length < 6) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const { data: chal, error: chalErr } = await supabase.auth.mfa.challenge({
        factorId: targetFactorId,
      });
      if (chalErr || !chal?.id) throw chalErr || new Error('2FA-Challenge fehlgeschlagen.');

      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: targetFactorId,
        challengeId: chal.id,
        code: code.trim(),
      });

      if (verErr) {
        const anom = await supabase.rpc('report_security_activity_and_check_anomaly', {
          p_organ: 'managercockpit',
          p_activity_type: 'failed_2fa',
          p_units: 1,
          p_details: { factor_id: targetFactorId },
        });
        const triggered = Boolean(
          (anom.data as { quarantine_triggered?: boolean } | null)?.quarantine_triggered
        );
        if (triggered) {
          await supabase.functions.invoke('sonar-security-guard', {
            body: { action: 'sync_auto_quarantine_ban' },
          });
          await evaluateGate();
        }
        throw verErr;
      }

      if (trustDevice) {
        const hash = await computeSonarDeviceHash();
        await supabase.rpc('register_my_trusted_device', {
          p_device_hash: hash,
          p_device_label: 'SONAR HQ Arbeitsgerät (30 Tage)',
          p_days: 30,
        });
      }

      setCode('');
      setEnrollFactorId(null);
      setEnrollQrSrc(null);
      setEnrollSecret(null);
      setCurrentAal('aal2');
      setSessionUnlocked(true);
      await evaluateGate();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, '6-stelliger Sicherheitscode ungültig.'));
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#0b0f19',
          color: '#9ca3af',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'monospace',
        }}
      >
        Prüfe Sicherheitsstatus &amp; 2-Faktor-Freigabe...
      </div>
    );
  }

  // 1. Einzel-Mandanten-Quarantäne (Owner ist unantastbar)
  if (gate.is_quarantined && !gate.is_protected_owner) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#0b0f19',
          color: '#f9fafb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          role="alert"
          style={{
            maxWidth: '500px',
            width: '100%',
            background: '#111827',
            border: '1px solid rgba(245,158,11,0.5)',
            borderTop: '4px solid #f59e0b',
            borderRadius: '16px',
            padding: '2rem',
            textAlign: 'center',
          }}
        >
          <h1 style={{ margin: '0 0 0.75rem 0', fontSize: '1.3rem', color: '#fde68a' }}>
            🔒 Zugang vorübergehend sicherheitsisoliert
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '1.4rem' }}>
            {gate.quarantine_reason ||
              'Zu Ihrem Schutz wurde dieser Zugang nach einer Sicherheitsauffälligkeit vorübergehend pausiert. Bitte kontaktieren Sie das SONAR Team.'}
          </p>
          <button
            type="button"
            onClick={onLogout}
            style={{
              padding: '0.65rem 1.2rem',
              borderRadius: '8px',
              background: '#1f2937',
              color: '#f9fafb',
              border: '1px solid rgba(255,255,255,0.16)',
              cursor: 'pointer',
              fontWeight: 700,
            }}
          >
            Abmelden
          </button>
        </div>
      </div>
    );
  }

  // 2. Globaler DEFCON Lockdown („Haus dicht“ – nur Primär-Owner kommt durch)
  if (gate.is_locked_down && !gate.is_protected_owner) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#0b0f19',
          color: '#f9fafb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          role="status"
          style={{
            maxWidth: '520px',
            width: '100%',
            background: '#111827',
            border: '1px solid rgba(56,189,248,0.4)',
            borderTop: '4px solid #38bdf8',
            borderRadius: '16px',
            padding: '2rem',
            textAlign: 'center',
          }}
        >
          <h1 style={{ margin: '0 0 0.75rem 0', fontSize: '1.3rem', color: '#7dd3fc' }}>
            🛡️ Sicherheits-Wartungsfenster aktiv
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            {gate.lockdown_notice ||
              'Wir führen aktuell eine geplante Sicherheitsprüfung durch. Ihre Daten, Dokumente und eingehenden Fristnachrichten sind vollständig geschützt.'}
          </p>
          <div style={{ display: 'flex', gap: '0.7rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={evaluateGate}
              style={{
                padding: '0.65rem 1.1rem',
                borderRadius: '8px',
                background: '#0284c7',
                color: '#fff',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
              }}
            >
              ↻ Status erneut prüfen
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              style={{
                padding: '0.65rem 1.1rem',
                borderRadius: '8px',
                background: '#1f2937',
                color: '#cbd5e1',
                border: '1px solid rgba(255,255,255,0.14)',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Zu sonar-hub.de
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Pflicht-2FA für SONAR HQ (Jens & Nico) + optionale 2FA für Partner-Workspaces
  const isHqActor = Boolean(isHqWorkspace || gate.is_hq_member);
  const hasTotp = verifiedFactors.length > 0;
  const isAal2 = currentAal === 'aal2' || gate.jwt_aal === 'aal2' || sessionUnlocked;
  const trustedBypassAllowed = Boolean(gate.device_trusted && !gate.is_locked_down);

  // 3a. HQ-Pflicht: Noch keine Authenticator-App gekoppelt -> Geführte Ersteinrichtung
  if (isHqActor && !hasTotp) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#0b0f19',
          color: '#f9fafb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '480px',
            width: '100%',
            background: '#111827',
            border: '1px solid rgba(56,189,248,0.45)',
            borderTop: '4px solid #38bdf8',
            borderRadius: '16px',
            padding: '1.9rem',
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#38bdf8', letterSpacing: '0.08em' }}>
            SONAR HQ • PFLICHT-2FA (EINMALIGE EINRICHTUNG)
          </div>
          <h1 style={{ margin: '0.4rem 0 0.6rem 0', fontSize: '1.3rem' }}>
            🔐 Authenticator-App verbinden
          </h1>
          <p style={{ margin: '0 0 1.1rem 0', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.55 }}>
            Für den HQ-Zugang (<strong>{actorEmail}</strong>) ist 2-Faktor-Schutz verpflichtend. Auf vertrauenswürdigen Geräten musst du den Code danach 30 Tage lang nicht erneut eingeben.
          </p>

          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: '0.65rem 0.8rem',
                borderRadius: '8px',
                background: 'rgba(244,63,94,0.16)',
                border: '1px solid rgba(244,63,94,0.45)',
                color: '#fda4af',
                fontSize: '0.82rem',
                marginBottom: '0.9rem',
              }}
            >
              {errorMsg}
            </div>
          )}

          {!enrollFactorId || !enrollQrSrc ? (
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={busy}
                onClick={handleStartEnroll}
                style={{
                  flex: 1,
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                  background: '#0284c7',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {busy ? '⏳ Erzeuge QR-Code...' : 'QR-Code für Authenticator anzeigen'}
              </button>
              <button
                type="button"
                onClick={onLogout}
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                  background: '#1f2937',
                  color: '#cbd5e1',
                  border: '1px solid rgba(255,255,255,0.12)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Logout
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => handleVerifyCode(e, enrollFactorId)} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center', flexWrap: 'wrap', background: '#0b0f19', padding: '0.85rem', borderRadius: '10px' }}>
                <img
                  src={enrollQrSrc}
                  alt="2FA QR-Code"
                  style={{ width: '144px', height: '144px', background: '#fff', padding: '6px', borderRadius: '8px' }}
                />
                {enrollSecret && (
                  <div style={{ flex: '1 1 160px', fontSize: '0.76rem', color: '#94a3b8' }}>
                    Manueller Schlüssel:
                    <code style={{ display: 'block', marginTop: '0.3rem', color: '#a5f3fc', wordBreak: 'break-all', fontSize: '0.78rem' }}>
                      {enrollSecret}
                    </code>
                  </div>
                )}
              </div>

              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="6-stelliger Code"
                style={{
                  padding: '0.75rem',
                  borderRadius: '10px',
                  background: '#0b0f19',
                  color: '#fff',
                  border: '1px solid rgba(255,255,255,0.22)',
                  fontSize: '1.2rem',
                  textAlign: 'center',
                  letterSpacing: '0.3em',
                  fontWeight: 800,
                }}
              />

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.83rem', color: '#cbd5e1', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={trustDevice}
                  onChange={(e) => setTrustDevice(e.target.checked)}
                />
                Diesem Arbeitsgerät für 30 Tage vertrauen
              </label>

              <button
                type="submit"
                disabled={busy || code.length < 6}
                style={{
                  padding: '0.8rem',
                  borderRadius: '10px',
                  background: '#059669',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                }}
              >
                {busy ? '⏳ Prüfe Code...' : '✓ 2FA aktivieren & Cockpit öffnen'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // 3b. Aktiver TOTP-Faktor vorhanden, aber Gerät unbekannt oder DEFCON aktiv -> 6-stelligen Code abfragen
  if (hasTotp && !isAal2 && !trustedBypassAllowed) {
    const primaryFactor = verifiedFactors[0];
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#0b0f19',
          color: '#f9fafb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '440px',
            width: '100%',
            background: '#111827',
            border: '1px solid rgba(56,189,248,0.45)',
            borderTop: '4px solid #38bdf8',
            borderRadius: '16px',
            padding: '1.9rem',
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#38bdf8', letterSpacing: '0.08em' }}>
            SONAR SECURITY • 2-FAKTOR-BESTÄTIGUNG
          </div>
          <h1 style={{ margin: '0.4rem 0 0.5rem 0', fontSize: '1.28rem' }}>
            🔐 6-stelligen Authenticator-Code eingeben
          </h1>
          <p style={{ margin: '0 0 1rem 0', fontSize: '0.86rem', color: '#cbd5e1', lineHeight: 1.5 }}>
            Konto: <strong>{actorEmail}</strong> ({primaryFactor.friendly_name || 'Authenticator-App'})
          </p>

          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: '0.65rem 0.8rem',
                borderRadius: '8px',
                background: 'rgba(244,63,94,0.16)',
                border: '1px solid rgba(244,63,94,0.45)',
                color: '#fda4af',
                fontSize: '0.82rem',
                marginBottom: '0.9rem',
              }}
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={(e) => handleVerifyCode(e, primaryFactor.id)} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              style={{
                padding: '0.75rem',
                borderRadius: '10px',
                background: '#0b0f19',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.22)',
                fontSize: '1.25rem',
                textAlign: 'center',
                letterSpacing: '0.32em',
                fontWeight: 800,
              }}
            />

            {!gate.is_locked_down && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.83rem', color: '#cbd5e1', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={trustDevice}
                  onChange={(e) => setTrustDevice(e.target.checked)}
                />
                Diesem Gerät für 30 Tage vertrauen
              </label>
            )}

            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button
                type="submit"
                disabled={busy || code.length < 6}
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  borderRadius: '10px',
                  background: '#0284c7',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {busy ? '⏳ Prüfe...' : 'Bestätigen'}
              </button>
              <button
                type="button"
                onClick={onLogout}
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                  background: '#1f2937',
                  color: '#cbd5e1',
                  border: '1px solid rgba(255,255,255,0.12)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Logout
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <>
      {gate.is_locked_down && gate.is_protected_owner && (
        <div
          role="alert"
          style={{
            background: '#991b1b',
            color: '#fff',
            padding: '0.55rem 1rem',
            textAlign: 'center',
            fontSize: '0.82rem',
            fontWeight: 800,
            borderBottom: '2px solid #fca5a5',
          }}
        >
          🚨 DEFCON LOCKDOWN AKTIV („HAUS IST DICHT“) – Nur dein Owner-Zugang ist freigeschaltet. Entriegelung über Flügel B → Technik-Leitwarte.
        </div>
      )}
      {children}
    </>
  );
}