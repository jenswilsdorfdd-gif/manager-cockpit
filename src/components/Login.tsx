// src/components/Login.tsx
// Interner Management-Login im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design

import { useState, type FormEvent } from 'react';
import { supabase } from '../supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setErrorMsg('Login fehlgeschlagen. Bitte Zugangsdaten prüfen.');
    }

    setLoading(false);
  };

  return (
    <div
      className="fade-in"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '72vh',
        padding: '1.5rem',
      }}
    >
      {/* Logo-Bereich */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '2rem' }}>
        <span
          aria-hidden="true"
          style={{
            color: 'var(--mgmt-blue, #0F3D6E)',
            fontSize: '2.15rem',
            fontWeight: 800,
            letterSpacing: '-0.04em',
          }}
        >
          ((o))
        </span>
        <h1
          style={{
            margin: 0,
            fontSize: '1.75rem',
            fontWeight: 400,
            color: 'var(--mgmt-text, #121722)',
            letterSpacing: '0.04em',
          }}
        >
          SONAR <span style={{ fontWeight: 700, color: 'var(--mgmt-blue, #0F3D6E)' }}>AUTH</span>
        </h1>
      </div>

      {/* Login-Kachel */}
      <div
        style={{
          backgroundColor: 'var(--mgmt-surface, #FDFCF9)',
          padding: '2.25rem 2.1rem',
          borderRadius: '14px',
          width: '100%',
          maxWidth: '410px',
          boxShadow: 'var(--mgmt-shadow, 0 2px 10px rgba(18, 23, 34, 0.06))',
          border: '1px solid var(--mgmt-border, #D6DCE5)',
          borderTop: '4px solid var(--mgmt-blue, #0F3D6E)',
          color: 'var(--mgmt-text, #121722)',
        }}
      >
        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            color: 'var(--mgmt-blue, #0F3D6E)',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            textAlign: 'center',
            marginBottom: '0.35rem',
          }}
        >
          Management-Zugang
        </div>
        <h2
          style={{
            marginTop: 0,
            marginBottom: '1.65rem',
            fontSize: '1.35rem',
            fontWeight: 700,
            textAlign: 'center',
            color: 'var(--mgmt-text, #121722)',
          }}
        >
          System-Login
        </h2>

        {errorMsg && (
          <div
            role="alert"
            style={{
              backgroundColor: 'var(--mgmt-orange-soft, #FFF7ED)',
              color: 'var(--mgmt-orange, #C2410C)',
              padding: '0.85rem 1rem',
              borderRadius: '8px',
              marginBottom: '1.25rem',
              fontSize: '0.86rem',
              fontWeight: 600,
              border: '1px solid var(--mgmt-orange, #C2410C)',
            }}
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label
              htmlFor="email"
              style={{ fontSize: '0.86rem', color: 'var(--mgmt-muted, #475569)', fontWeight: 600 }}
            >
              E-Mail Adresse
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              style={{
                padding: '0.78rem 0.95rem',
                borderRadius: '8px',
                backgroundColor: 'var(--mgmt-bg, #F4F3EE)',
                color: 'var(--mgmt-text, #121722)',
                border: '1px solid var(--mgmt-border, #D6DCE5)',
                fontSize: '0.94rem',
                outlineColor: 'var(--mgmt-blue, #0F3D6E)',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label
              htmlFor="password"
              style={{ fontSize: '0.86rem', color: 'var(--mgmt-muted, #475569)', fontWeight: 600 }}
            >
              Passwort
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              style={{
                padding: '0.78rem 0.95rem',
                borderRadius: '8px',
                backgroundColor: 'var(--mgmt-bg, #F4F3EE)',
                color: 'var(--mgmt-text, #121722)',
                border: '1px solid var(--mgmt-border, #D6DCE5)',
                fontSize: '0.94rem',
                outlineColor: 'var(--mgmt-blue, #0F3D6E)',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mgmt-btn mgmt-btn-primary"
            style={{
              marginTop: '0.5rem',
              padding: '0.88rem 1rem',
              borderRadius: '9px',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontWeight: 700,
              fontSize: '0.95rem',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Authentifiziere...' : 'Einloggen'}
          </button>
        </form>
      </div>
    </div>
  );
}
