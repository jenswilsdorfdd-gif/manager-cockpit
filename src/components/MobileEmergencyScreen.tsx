// src/components/MobileEmergencyScreen.tsx
// Stufe 6.2d: Mobiler DEFCON-Notfallschalter (öffnet über ?emergency_token=..., scanner-sicher & 4-Stellen-PIN-geschützt)
// im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { supabase } from '../supabase';

export interface MobileEmergencyScreenProps {
  token: string;
  onExitToCockpit: () => void;
}

interface InspectResult {
  valid?: boolean;
  emergency_action?: string;
  reason?: string;
  expires_at?: string;
  pin_required?: boolean;
  remaining_attempts?: number;
  error?: string;
}

interface ConsumeResult {
  success?: boolean;
  done?: boolean;
  pin_error?: boolean;
  locked?: boolean;
  remaining_attempts?: number;
  reason?: string;
  error?: string;
}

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
        shadow: '0 10px 28px rgba(0, 0, 0, 0.42)',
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
        shadow: '0 6px 22px rgba(18, 23, 34, 0.08)',
      };
}

export default function MobileEmergencyScreen({
  token,
  onExitToCockpit,
}: MobileEmergencyScreenProps) {
  const palette = getThemePalette();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [valid, setValid] = useState(false);
  const [done, setDone] = useState(false);

  const [reason, setReason] = useState('');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [pinRequired, setPinRequired] = useState(true);
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inspectToken = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke('sonar-security-guard', {
        body: {
          action: 'inspect_emergency_token',
          emergency_token: token,
        },
      });
      if (error) throw error;
      const res = (data || {}) as InspectResult;
      if (!res.valid) {
        setValid(false);
        setErrorMsg(
          res.error ||
            'Dieser Einmal-Link wurde bereits verwendet, gesperrt oder ist älter als 30 Minuten.'
        );
      } else {
        setValid(true);
        setReason(res.reason || 'Mobiler Sicherheits-Notfall');
        setExpiresAt(res.expires_at || null);
        setPinRequired(Boolean(res.pin_required));
      }
    } catch (err: unknown) {
      setValid(false);
      setErrorMsg(
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || 'Verbindungsfehler zum Security Guard.')
          : 'Verbindungsfehler zum Security Guard.'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    inspectToken();
  }, [inspectToken]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (pinRequired && pin.trim().length < 4) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke('sonar-security-guard', {
        body: {
          action: 'consume_emergency_token',
          emergency_token: token,
          emergency_pin: pin.trim(),
        },
      });
      if (error) throw error;
      const res = (data || {}) as ConsumeResult;

      if (res.success && res.done) {
        setDone(true);
        setPin('');
        return;
      }

      if (res.locked) {
        setValid(false);
      }
      setPin('');
      setErrorMsg(res.error || 'Auslösung fehlgeschlagen.');
    } catch (err: unknown) {
      setErrorMsg(
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || 'Auslösung fehlgeschlagen.')
          : 'Auslösung fehlgeschlagen.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const topAccentColor = done ? palette.blue : valid ? palette.orange : palette.border;
  const badgeColor = done ? palette.blue : valid ? palette.orange : palette.muted;

  const secondaryBtnStyle = {
    width: '100%',
    padding: '0.82rem 1rem',
    borderRadius: '10px',
    backgroundColor: palette.blue,
    color: '#FDFCF9',
    border: `1px solid ${palette.blue}`,
    fontWeight: 700,
    fontSize: '0.9rem',
    cursor: 'pointer',
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: '1.5rem',
        backgroundColor: palette.bg,
        color: palette.text,
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: palette.surface,
          border: `1px solid ${palette.border}`,
          borderTop: `4px solid ${topAccentColor}`,
          borderRadius: '14px',
          padding: '1.75rem',
          boxShadow: palette.shadow,
          color: palette.text,
        }}
      >
        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            color: badgeColor,
            textTransform: 'uppercase',
          }}
        >
          SONAR Security Guard · Mobiler Notfallschalter
        </div>

        {loading ? (
          <p
            style={{
              margin: '1rem 0 0 0',
              fontSize: '0.9rem',
              color: palette.muted,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            }}
          >
            Prüfe Einmal-Notfalllink...
          </p>
        ) : done ? (
          <>
            <h1
              style={{
                margin: '0.55rem 0 0.65rem 0',
                fontSize: '1.35rem',
                fontWeight: 800,
                color: palette.blue,
              }}
            >
              HAUS IST DICHT (DEFCON AKTIV)
            </h1>
            <p
              style={{
                margin: '0 0 1rem 0',
                fontSize: '0.9rem',
                color: palette.muted,
                lineHeight: 1.55,
              }}
            >
              Alle externen Zugänge, Exporte, KI-Aufrufe und Versandkanäle wurden sofort eingefroren. Dein Owner-Zugang bleibt zur Analyse aktiv.
            </p>
            {reason && (
              <div
                style={{
                  padding: '0.78rem 0.9rem',
                  borderRadius: '10px',
                  backgroundColor: palette.blueSoft,
                  border: `1px solid ${palette.border}`,
                  fontSize: '0.84rem',
                  color: palette.text,
                  marginBottom: '1.15rem',
                }}
              >
                <strong style={{ color: palette.blue }}>Auslöser:</strong> {reason}
              </div>
            )}
            <button type="button" onClick={onExitToCockpit} style={secondaryBtnStyle}>
              Zum SONAR Managercockpit
            </button>
          </>
        ) : !valid ? (
          <>
            <h1
              style={{
                margin: '0.55rem 0 0.65rem 0',
                fontSize: '1.28rem',
                fontWeight: 800,
                color: palette.orange,
              }}
            >
              Notfall-Link ungültig oder gesperrt
            </h1>
            <p
              style={{
                margin: '0 0 1.25rem 0',
                fontSize: '0.88rem',
                color: palette.muted,
                lineHeight: 1.55,
              }}
            >
              {errorMsg ||
                'Dieser Einmal-Link wurde bereits verwendet oder ist abgelaufen. Nutze bei Bedarf direkt Flügel B im Managercockpit.'}
            </p>
            <button type="button" onClick={onExitToCockpit} style={secondaryBtnStyle}>
              Zum SONAR Managercockpit
            </button>
          </>
        ) : (
          <>
            <h1
              style={{
                margin: '0.55rem 0 0.6rem 0',
                fontSize: '1.38rem',
                fontWeight: 800,
                lineHeight: 1.25,
                color: palette.text,
              }}
            >
              DEFCON Lockdown bestätigen
            </h1>
            <p
              style={{
                margin: '0 0 0.95rem 0',
                fontSize: '0.9rem',
                color: palette.muted,
                lineHeight: 1.55,
              }}
            >
              Gib deinen 4-stelligen Notfall-PIN ein und tippe auf den Auslöser, um alle externen SONAR-Zugänge, Exporte, KI-Aufrufe und Versandkanäle sofort abzuriegeln.
            </p>

            <div
              style={{
                padding: '0.8rem 0.9rem',
                borderRadius: '10px',
                backgroundColor: palette.orangeSoft,
                border: `1px solid ${palette.orange}`,
                fontSize: '0.84rem',
                color: palette.text,
                marginBottom: '1rem',
              }}
            >
              <div>
                <strong style={{ color: palette.orange }}>Auslöser:</strong> {reason}
              </div>
              {expiresAt && (
                <div style={{ marginTop: '0.32rem', fontSize: '0.78rem', color: palette.muted }}>
                  Gültig bis: {new Date(expiresAt).toLocaleTimeString('de-DE')} Uhr
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                style={{
                  padding: '0.68rem 0.85rem',
                  borderRadius: '8px',
                  backgroundColor: palette.orangeSoft,
                  border: `1px solid ${palette.orange}`,
                  fontSize: '0.84rem',
                  color: palette.orange,
                  fontWeight: 700,
                  marginBottom: '0.95rem',
                }}
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {pinRequired && (
                <>
                  <label
                    htmlFor="sonar-emergency-pin"
                    style={{
                      display: 'block',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: palette.text,
                      marginBottom: '0.45rem',
                    }}
                  >
                    4-stelliger Owner-Notfall-PIN:
                  </label>
                  <input
                    id="sonar-emergency-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    autoFocus
                    autoComplete="off"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '0.8rem 0.9rem',
                      marginBottom: '0.95rem',
                      borderRadius: '10px',
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.inputBg,
                      color: palette.text,
                      fontSize: '1.4rem',
                      fontWeight: 800,
                      textAlign: 'center',
                      letterSpacing: '0.35em',
                    }}
                  />
                </>
              )}

              <button
                type="submit"
                disabled={submitting || (pinRequired && pin.length < 4)}
                style={{
                  width: '100%',
                  padding: '0.92rem 1.1rem',
                  border: `1px solid ${palette.orange}`,
                  borderRadius: '10px',
                  backgroundColor: palette.orange,
                  color: '#FDFCF9',
                  fontSize: '0.98rem',
                  fontWeight: 800,
                  cursor: submitting || (pinRequired && pin.length < 4) ? 'not-allowed' : 'pointer',
                  letterSpacing: '0.03em',
                  opacity: submitting || (pinRequired && pin.length < 4) ? 0.65 : 1,
                }}
              >
                {submitting ? 'Verriegelt...' : 'JETZT HAUS DICHT MACHEN'}
              </button>
            </form>

            <p
              style={{
                margin: '0.85rem 0 0 0',
                fontSize: '0.78rem',
                color: palette.muted,
                lineHeight: 1.45,
              }}
            >
              Dein Owner-Zugang (Jens) bleibt für die ruhige Analyse erreichbar. Eingehende Mails/Faxe werden weiter still gesichert.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
