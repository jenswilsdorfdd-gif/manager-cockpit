// src/components/HqSecurityGate.tsx
// Stufe 6.2d + Stufe 6.5e-Fix: Verpflichtendes HQ-2FA-Gate (TOTP + update-festes 30-Tage-Gerätevertrauen inkl. Subdomain-Cookie)
// sowie DEFCON- & Quarantäne-Schranke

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

const DEVICE_STORAGE_KEY = 'sonar_device_id_v1';

function getThemePalette() {
  let isDark = false;
  if (typeof window !== 'undefined') {
    try {
      isDark = window.localStorage.getItem('sonar_mgmt_theme') === 'dark';
    } catch {
      isDark = false;
    }
  }
  return isDark
    ? {
        bg: '#121722',
        surface: '#1A2233',
        border: '#2C3952',
        text: '#F4F3EE',
        muted: '#9FB0C8',
        blue: '#3B82C4',
        blueSoft: 'rgba(59, 130, 196, 0.16)',
        orange: '#EA580C',
        orangeSoft: 'rgba(234, 88, 12, 0.16)',
        inputBg: '#121722',
        shadow: '0 8px 24px rgba(0, 0, 0, 0.36)',
      }
    : {
        bg: '#F4F3EE',
        surface: '#FDFCF9',
        border: '#D6DCE5',
        text: '#121722',
        muted: '#475569',
        blue: '#0F3D6E',
        blueSoft: '#EBF4FC',
        orange: '#C2410C',
        orangeSoft: '#FFF7ED',
        inputBg: '#F4F3EE',
        shadow: '0 4px 18px rgba(18, 23, 34, 0.08)',
      };
}

function readDeviceSeedCookie(): string {
  if (typeof document === 'undefined' || !document.cookie) return '';
  try {
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(`${DEVICE_STORAGE_KEY}=`)) {
        const val = decodeURIComponent(trimmed.slice(DEVICE_STORAGE_KEY.length + 1)).trim();
        if (val.length >= 16) return val;
      }
    }
  } catch {
    return '';
  }
  return '';
}

function writeDeviceSeedCookie(seed: string): void {
  if (typeof document === 'undefined' || !seed) return;
  try {
    const attrs = [
      `${DEVICE_STORAGE_KEY}=${encodeURIComponent(seed)}`,
      'Path=/',
      'Max-Age=31536000',
      'SameSite=Lax',
    ];
    if (typeof window !== 'undefined') {
      const host = String(window.location.hostname || '').toLowerCase();
      if (host === 'sonar-hub.de' || host.endsWith('.sonar-hub.de')) {
        attrs.push('Domain=.sonar-hub.de');
      } else if (host === 'agenturbooster.de' || host.endsWith('.agenturbooster.de')) {
        attrs.push('Domain=.agenturbooster.de');
      }
      if (window.location.protocol === 'https:') {
        attrs.push('Secure');
      }
    }
    document.cookie = attrs.join('; ');
  } catch {
    // Cookie-Schreibschutz im eingebetteten Preview-Kontext ignorieren
  }
}

export async function computeSonarDeviceHash(): Promise<string> {
  let seed = '';
  try {
    // First-Party-Cookie hat Vorrang, damit alle *.sonar-hub.de-Organe denselben Geräte-Seed teilen
    const cookieSeed = readDeviceSeedCookie();
    const lsSeed = localStorage.getItem(DEVICE_STORAGE_KEY) || '';
    seed = cookieSeed || lsSeed;
    if (!seed || seed.length < 16) {
      seed =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    }
    if (lsSeed !== seed) {
      localStorage.setItem(DEVICE_STORAGE_KEY, seed);
    }
    writeDeviceSeedCookie(seed);
  } catch {
    seed = readDeviceSeedCookie() || `${Date.now()}-fallback-device-seed`;
  }

  // Stabiler Hash ohne navigator.userAgent (synchron zu OrganSecurityGate.tsx)
  const raw = `sonar-trusted-device-v2|${seed}`;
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
  const palette = getThemePalette();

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
        const { error: trustErr } = await supabase.rpc('register_my_trusted_device', {
          p_device_hash: hash,
          p_device_label: 'SONAR HQ Arbeitsgerät (30 Tage)',
          p_days: 30,
        });
        if (trustErr) {
          console.error('[SONAR HQ 2FA] 30-Tage-Gerätevertrauen konnte nicht gespeichert werden:', trustErr);
        }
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

  const pageShellStyle = {
    minHeight: '100vh',
    backgroundColor: palette.bg,
    color: palette.text,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1.5rem',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  };

  const cardBaseStyle = {
    width: '100%',
    backgroundColor: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: '14px',
    padding: '1.9rem',
    boxShadow: palette.shadow,
  };

  const primaryBtnStyle = {
    padding: '0.72rem 1.05rem',
    borderRadius: '9px',
    backgroundColor: palette.blue,
    color: '#FDFCF9',
    border: `1px solid ${palette.blue}`,
    fontWeight: 700,
    fontSize: '0.9rem',
    cursor: 'pointer',
  };

  const secondaryBtnStyle = {
    padding: '0.72rem 1.05rem',
    borderRadius: '9px',
    backgroundColor: 'transparent',
    color: palette.text,
    border: `1px solid ${palette.border}`,
    fontWeight: 600,
    fontSize: '0.9rem',
    cursor: 'pointer',
  };

  const alertBoxStyle = {
    padding: '0.7rem 0.85rem',
    borderRadius: '8px',
    backgroundColor: palette.orangeSoft,
    border: `1px solid ${palette.orange}`,
    color: palette.orange,
    fontSize: '0.84rem',
    fontWeight: 600,
    marginBottom: '0.95rem',
  };

  const codeInputStyle = {
    padding: '0.75rem',
    borderRadius: '10px',
    backgroundColor: palette.inputBg,
    color: palette.text,
    border: `1px solid ${palette.border}`,
    fontSize: '1.22rem',
    textAlign: 'center' as const,
    letterSpacing: '0.32em',
    fontWeight: 800,
  };

  if (checking) {
    return (
      <div
        style={{
          ...pageShellStyle,
          color: palette.muted,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: '0.9rem',
        }}
      >
        Prüfe Sicherheitsstatus &amp; 2-Faktor-Freigabe...
      </div>
    );
  }

  // 1. Einzel-Mandanten-Quarantäne (Owner ist unantastbar)
  if (gate.is_quarantined && !gate.is_protected_owner) {
    return (
      <div style={pageShellStyle}>
        <div
          role="alert"
          style={{
            ...cardBaseStyle,
            maxWidth: '500px',
            borderTop: `4px solid ${palette.orange}`,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: palette.orange, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
            Sicherheits-Quarantäne
          </div>
          <h1 style={{ margin: '0 0 0.75rem 0', fontSize: '1.3rem', color: palette.text }}>
            Zugang vorübergehend sicherheitsisoliert
          </h1>
          <p style={{ color: palette.muted, fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '1.45rem' }}>
            {gate.quarantine_reason ||
              'Zu Ihrem Schutz wurde dieser Zugang nach einer Sicherheitsauffälligkeit vorübergehend pausiert. Bitte kontaktieren Sie das SONAR Team.'}
          </p>
          <button type="button" onClick={onLogout} style={secondaryBtnStyle}>
            Abmelden
          </button>
        </div>
      </div>
    );
  }

  // 2. Globaler DEFCON Lockdown („Haus dicht“ – nur Primär-Owner kommt durch)
  if (gate.is_locked_down && !gate.is_protected_owner) {
    return (
      <div style={pageShellStyle}>
        <div
          role="status"
          style={{
            ...cardBaseStyle,
            maxWidth: '520px',
            borderTop: `4px solid ${palette.blue}`,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: palette.blue, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
            Wartung &amp; Schutzmodus
          </div>
          <h1 style={{ margin: '0 0 0.75rem 0', fontSize: '1.3rem', color: palette.text }}>
            Sicherheits-Wartungsfenster aktiv
          </h1>
          <p style={{ color: palette.muted, fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            {gate.lockdown_notice ||
              'Wir führen aktuell eine geplante Sicherheitsprüfung durch. Ihre Daten, Dokumente und eingehenden Fristnachrichten sind vollständig geschützt.'}
          </p>
          <div style={{ display: 'flex', gap: '0.7rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" onClick={evaluateGate} style={primaryBtnStyle}>
              Status erneut prüfen
            </button>
            <button type="button" onClick={onNavigateHome} style={secondaryBtnStyle}>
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
      <div style={pageShellStyle}>
        <div
          style={{
            ...cardBaseStyle,
            maxWidth: '480px',
            borderTop: `4px solid ${palette.blue}`,
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: palette.blue, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            SONAR HQ · Pflicht-2FA (einmalige Einrichtung)
          </div>
          <h1 style={{ margin: '0.45rem 0 0.6rem 0', fontSize: '1.3rem', color: palette.text }}>
            Authenticator-App verbinden
          </h1>
          <p style={{ margin: '0 0 1.1rem 0', fontSize: '0.88rem', color: palette.muted, lineHeight: 1.55 }}>
            Für den HQ-Zugang (<strong style={{ color: palette.text }}>{actorEmail}</strong>) ist 2-Faktor-Schutz verpflichtend. Auf vertrauenswürdigen Geräten musst du den Code danach 30 Tage lang nicht erneut eingeben.
          </p>

          {errorMsg && (
            <div role="alert" style={alertBoxStyle}>
              {errorMsg}
            </div>
          )}

          {!enrollFactorId || !enrollQrSrc ? (
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={busy}
                onClick={handleStartEnroll}
                style={{ ...primaryBtnStyle, flex: 1 }}
              >
                {busy ? 'Erzeuge QR-Code...' : 'QR-Code für Authenticator anzeigen'}
              </button>
              <button type="button" onClick={onLogout} style={secondaryBtnStyle}>
                Logout
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => handleVerifyCode(e, enrollFactorId)} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div
                style={{
                  display: 'flex',
                  gap: '0.9rem',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  backgroundColor: palette.blueSoft,
                  border: `1px solid ${palette.border}`,
                  padding: '0.85rem',
                  borderRadius: '10px',
                }}
              >
                <img
                  src={enrollQrSrc}
                  alt="2FA QR-Code"
                  style={{ width: '144px', height: '144px', background: '#FFFFFF', padding: '6px', borderRadius: '8px', border: `1px solid ${palette.border}` }}
                />
                {enrollSecret && (
                  <div style={{ flex: '1 1 160px', fontSize: '0.78rem', color: palette.muted }}>
                    Manueller Schlüssel:
                    <code style={{ display: 'block', marginTop: '0.35rem', color: palette.blue, wordBreak: 'break-all', fontSize: '0.8rem', fontWeight: 700 }}>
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
                style={codeInputStyle}
              />

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: palette.muted, cursor: 'pointer' }}>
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
                style={{ ...primaryBtnStyle, padding: '0.8rem', fontSize: '0.94rem', opacity: busy || code.length < 6 ? 0.65 : 1 }}
              >
                {busy ? 'Prüfe Code...' : '2FA aktivieren & Cockpit öffnen'}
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
      <div style={pageShellStyle}>
        <div
          style={{
            ...cardBaseStyle,
            maxWidth: '440px',
            borderTop: `4px solid ${palette.blue}`,
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: palette.blue, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            SONAR Security · 2-Faktor-Bestätigung
          </div>
          <h1 style={{ margin: '0.45rem 0 0.5rem 0', fontSize: '1.26rem', color: palette.text }}>
            6-stelligen Authenticator-Code eingeben
          </h1>
          <p style={{ margin: '0 0 1rem 0', fontSize: '0.86rem', color: palette.muted, lineHeight: 1.5 }}>
            Konto: <strong style={{ color: palette.text }}>{actorEmail}</strong> ({primaryFactor.friendly_name || 'Authenticator-App'})
          </p>

          {errorMsg && (
            <div role="alert" style={alertBoxStyle}>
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
              style={codeInputStyle}
            />

            {!gate.is_locked_down && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: palette.muted, cursor: 'pointer' }}>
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
                style={{ ...primaryBtnStyle, flex: 1, opacity: busy || code.length < 6 ? 0.65 : 1 }}
              >
                {busy ? 'Prüfe...' : 'Bestätigen'}
              </button>
              <button type="button" onClick={onLogout} style={secondaryBtnStyle}>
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
            backgroundColor: palette.orange,
            color: '#FDFCF9',
            padding: '0.6rem 1rem',
            textAlign: 'center',
            fontSize: '0.84rem',
            fontWeight: 700,
            borderBottom: '2px solid rgba(253, 252, 249, 0.35)',
          }}
        >
          DEFCON LOCKDOWN AKTIV („HAUS IST DICHT“) – Nur dein Owner-Zugang ist freigeschaltet. Entriegelung über Flügel B → Technik-Leitwarte.
        </div>
      )}
      {children}
    </>
  );
}
