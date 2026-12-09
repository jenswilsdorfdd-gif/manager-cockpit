// src/components/MobileEmergencyScreen.tsx
// Stufe 6.2d: Mobiler DEFCON-Notfallschalter (öffnet über ?emergency_token=..., scanner-sicher & 4-Stellen-PIN-geschützt)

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

export default function MobileEmergencyScreen({
  token,
  onExitToCockpit,
}: MobileEmergencyScreenProps) {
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

  const borderColor = done ? '#059669' : valid ? '#ef4444' : '#64748b';
  const badgeColor = done ? '#6ee7b7' : valid ? '#fca5a5' : '#cbd5e1';

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: '1.5rem',
        background: '#0b0f19',
        color: '#ffffff',
        fontFamily: 'system-ui, -apple-system, sans-serif',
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
          background: '#111827',
          border: `2px solid ${borderColor}`,
          borderRadius: '16px',
          padding: '1.6rem',
          boxShadow: '0 20px 40px rgba(0,0,0,0.65)',
          color: '#ffffff',
        }}
      >
        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 800,
            letterSpacing: '0.1em',
            color: badgeColor,
            textTransform: 'uppercase',
          }}
        >
          SONAR SECURITY GUARD • MOBILER NOTFALLSCHALTER
        </div>

        {loading ? (
          <p style={{ margin: '1rem 0 0 0', fontSize: '0.92rem', color: '#e2e8f0', fontFamily: 'monospace' }}>
            Prüfe Einmal-Notfalllink...
          </p>
        ) : done ? (
          <>
            <h1 style={{ margin: '0.55rem 0 0.65rem 0', fontSize: '1.38rem', fontWeight: 800, color: '#6ee7b7' }}>
              ✅ HAUS IST DICHT (DEFCON AKTIV)
            </h1>
            <p style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', color: '#e2e8f0', lineHeight: 1.55 }}>
              Alle externen Zugänge, Exporte, KI-Aufrufe und Versandkanäle wurden sofort eingefroren. Dein Owner-Zugang bleibt zur Analyse aktiv.
            </p>
            {reason && (
              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: '10px',
                  background: '#1f2937',
                  border: '1px solid rgba(251, 191, 36, 0.3)',
                  fontSize: '0.84rem',
                  color: '#fef08a',
                  marginBottom: '1.1rem',
                }}
              >
                <strong style={{ color: '#ffffff' }}>Auslöser:</strong> {reason}
              </div>
            )}
            <button
              type="button"
              onClick={onExitToCockpit}
              style={{
                width: '100%',
                padding: '0.8rem 1rem',
                borderRadius: '10px',
                background: '#1f2937',
                color: '#7dd3fc',
                border: '1px solid rgba(125,211,252,0.35)',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer',
              }}
            >
              → Zum SONAR Managercockpit
            </button>
          </>
        ) : !valid ? (
          <>
            <h1 style={{ margin: '0.55rem 0 0.65rem 0', fontSize: '1.3rem', fontWeight: 800, color: '#fca5a5' }}>
              Notfall-Link ungültig oder gesperrt
            </h1>
            <p style={{ margin: '0 0 1.2rem 0', fontSize: '0.88rem', color: '#e2e8f0', lineHeight: 1.55 }}>
              {errorMsg ||
                'Dieser Einmal-Link wurde bereits verwendet oder ist abgelaufen. Nutze bei Bedarf direkt Flügel B im Managercockpit.'}
            </p>
            <button
              type="button"
              onClick={onExitToCockpit}
              style={{
                width: '100%',
                padding: '0.8rem 1rem',
                borderRadius: '10px',
                background: '#1f2937',
                color: '#7dd3fc',
                border: '1px solid rgba(125,211,252,0.35)',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              → Zum SONAR Managercockpit
            </button>
          </>
        ) : (
          <>
            <h1
              style={{
                margin: '0.55rem 0 0.6rem 0',
                fontSize: '1.4rem',
                fontWeight: 800,
                lineHeight: 1.25,
                color: '#ffffff',
              }}
            >
              DEFCON Lockdown bestätigen
            </h1>
            <p style={{ margin: '0 0 0.95rem 0', fontSize: '0.9rem', color: '#e2e8f0', lineHeight: 1.55 }}>
              Gib deinen 4-stelligen Notfall-PIN ein und tippe auf den roten Knopf, um alle externen SONAR-Zugänge, Exporte, KI-Aufrufe und Versandkanäle sofort abzuriegeln.
            </p>

            <div
              style={{
                padding: '0.78rem',
                borderRadius: '10px',
                background: '#1f2937',
                border: '1px solid rgba(251, 191, 36, 0.3)',
                fontSize: '0.84rem',
                color: '#fef08a',
                marginBottom: '1rem',
              }}
            >
              <div>
                <strong style={{ color: '#ffffff' }}>Auslöser:</strong> {reason}
              </div>
              {expiresAt && (
                <div style={{ marginTop: '0.32rem', fontSize: '0.78rem', color: '#cbd5e1' }}>
                  Gültig bis: {new Date(expiresAt).toLocaleTimeString('de-DE')} Uhr
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                style={{
                  padding: '0.65rem 0.8rem',
                  borderRadius: '8px',
                  background: 'rgba(220,38,38,0.22)',
                  border: '1px solid #f87171',
                  fontSize: '0.84rem',
                  color: '#fecaca',
                  fontWeight: 700,
                  marginBottom: '0.9rem',
                }}
              >
                ❌ {errorMsg}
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
                      color: '#ffffff',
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
                      border: '1px solid rgba(255,255,255,0.35)',
                      background: '#0b0f19',
                      color: '#ffffff',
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
                  padding: '0.95rem 1.1rem',
                  border: 'none',
                  borderRadius: '10px',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontSize: '1rem',
                  fontWeight: 900,
                  cursor: 'pointer',
                  letterSpacing: '0.03em',
                  opacity: submitting || (pinRequired && pin.length < 4) ? 0.65 : 1,
                }}
              >
                {submitting ? '⏳ Verriegelt...' : '🚨 JETZT HAUS DICHT MACHEN'}
              </button>
            </form>

            <p style={{ margin: '0.85rem 0 0 0', fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.45 }}>
              Dein Owner-Zugang (Jens) bleibt für die ruhige Analyse erreichbar. Eingehende Mails/Faxe werden weiter still gesichert.
            </p>
          </>
        )}
      </div>
    </div>
  );
}