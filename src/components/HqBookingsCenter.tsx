// src/components/HqBookingsCenter.tsx
// Stufe 3.5b: Gemeinsamer HQ-Buchungskalender im SONAR Managercockpit
// Übersicht aller Erstgespräche aus sonar_public_bookings inkl. 1-Klick-Host-Übergabe (Jens <-> Nico)
// sowie Stornierung mit Storno-Mail (.ics) und idempotenter Google-Calendar-Bereinigung.
// Design: 3-Farben-System Papier-Weiß / Schiefer-Dark (#0F3D6E Blau, #C2410C Orange, 0 Emojis).

import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../supabase';

interface BookingHostInfo {
  host_key: 'jens' | 'nico';
  display_name: string;
  notification_email: string;
  is_active: boolean;
  slot_duration_minutes: number;
  buffer_minutes: number;
  workdays: number[];
  work_start_hour: number;
  work_end_hour: number;
  last_assigned_at: string | null;
  total_bookings: number;
}

interface PublicBooking {
  id: string;
  host_key: 'jens' | 'nico';
  slot_start: string;
  slot_end: string;
  timezone: string;
  customer_name: string;
  customer_email: string;
  customer_company: string | null;
  customer_phone: string | null;
  interest_product: string;
  topic_summary: string | null;
  status: string;
  google_event_id: string | null;
  created_at: string;
  updated_at: string | null;
}

type StatusFilter = 'upcoming' | 'all' | 'past' | 'cancelled';
type HostFilter = 'all' | 'jens' | 'nico';

interface HqBookingsCenterProps {
  onDataChanged?: () => void;
}

const FUNCTION_NAME = 'sonar-public-advisor_index';
const TIMEZONE = 'Europe/Berlin';

const PRODUCT_LABELS: Record<string, string> = {
  general: 'Allgemein / SONAR Hub',
  cockpit: 'SONAR Cockpit',
  foerdercockpit: 'SONAR Fördercockpit',
  managercockpit: 'SONAR Managercockpit',
};

function formatDateDe(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('de-DE', {
    timeZone: TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function formatTimeRangeDe(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return '';
  const fmt = new Intl.DateTimeFormat('de-DE', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${fmt.format(s)} – ${fmt.format(e)} Uhr`;
}

function formatCreatedAtDe(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('de-DE', {
    timeZone: TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export default function HqBookingsCenter({ onDataChanged }: HqBookingsCenterProps) {
  const [hosts, setHosts] = useState<BookingHostInfo[]>([]);
  const [bookings, setBookings] = useState<PublicBooking[]>([]);
  const [icloudNicoConfigured, setIcloudNicoConfigured] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [noticeMsg, setNoticeMsg] = useState<string>('');

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('upcoming');
  const [hostFilter, setHostFilter] = useState<HostFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [notifyCustomerOnReassign, setNotifyCustomerOnReassign] = useState<boolean>(true);

  // Inline-Storno-Dialog je Buchung
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelNotifyCustomer, setCancelNotifyCustomer] = useState<boolean>(true);

  const callAdvisorHq = useCallback(async <T,>(payload: Record<string, unknown>): Promise<T> => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      throw new Error('Keine aktive HQ-Sitzung gefunden. Bitte neu anmelden.');
    }

    const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, {
      body: payload,
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });

    if (error) {
      let detail = error.message || 'Unbekannter Serverfehler.';
      try {
        const ctx = (error as { context?: Response }).context;
        if (ctx && typeof ctx.json === 'function') {
          const parsed = await ctx.json();
          if (parsed?.error) detail = String(parsed.error);
        }
      } catch {
        // Fallback auf Standard-Fehlermeldung
      }
      throw new Error(detail);
    }

    if (data && typeof data === 'object' && 'error' in data && data.error) {
      throw new Error(String((data as { error: unknown }).error));
    }

    return data as T;
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await callAdvisorHq<{
        hosts: BookingHostInfo[];
        bookings: PublicBooking[];
        icloud_nico_configured: boolean;
      }>({ action: 'hq_list' });

      setHosts(Array.isArray(res.hosts) ? res.hosts : []);
      setBookings(Array.isArray(res.bookings) ? res.bookings : []);
      setIcloudNicoConfigured(Boolean(res.icloud_nico_configured));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Buchungen konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, [callAdvisorHq]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const hostNameMap = useMemo(() => {
    const map: Record<string, string> = {
      jens: 'Jens Wilsdorf',
      nico: 'Nicolas Luca Afritsch',
    };
    for (const h of hosts) {
      map[h.host_key] = h.display_name;
    }
    return map;
  }, [hosts]);

  const stats = useMemo(() => {
    const nowMs = Date.now();
    let upcomingTotal = 0;
    let upcomingJens = 0;
    let upcomingNico = 0;
    let cancelledTotal = 0;

    for (const b of bookings) {
      if (b.status === 'cancelled') {
        cancelledTotal += 1;
        continue;
      }
      const endMs = Date.parse(b.slot_end);
      if (b.status === 'confirmed' && endMs >= nowMs) {
        upcomingTotal += 1;
        if (b.host_key === 'jens') upcomingJens += 1;
        if (b.host_key === 'nico') upcomingNico += 1;
      }
    }

    return { upcomingTotal, upcomingJens, upcomingNico, cancelledTotal };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const nowMs = Date.now();
    const q = searchQuery.trim().toLowerCase();

    const list = bookings.filter((b) => {
      if (hostFilter !== 'all' && b.host_key !== hostFilter) return false;

      const endMs = Date.parse(b.slot_end);
      if (statusFilter === 'upcoming') {
        if (b.status !== 'confirmed' || endMs < nowMs) return false;
      } else if (statusFilter === 'past') {
        if (b.status !== 'confirmed' || endMs >= nowMs) return false;
      } else if (statusFilter === 'cancelled') {
        if (b.status !== 'cancelled') return false;
      }

      if (q) {
        const hay = [
          b.customer_name,
          b.customer_email,
          b.customer_company || '',
          b.customer_phone || '',
          b.topic_summary || '',
          PRODUCT_LABELS[b.interest_product] || b.interest_product,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    // Anstehende Termine aufsteigend (naechster Termin zuerst), Historie/Storno absteigend
    return list.sort((a, b) => {
      const diff = Date.parse(a.slot_start) - Date.parse(b.slot_start);
      return statusFilter === 'upcoming' ? diff : -diff;
    });
  }, [bookings, hostFilter, statusFilter, searchQuery]);

  const handleReassign = async (booking: PublicBooking) => {
    const targetHostKey: 'jens' | 'nico' = booking.host_key === 'jens' ? 'nico' : 'jens';
    setBusyBookingId(booking.id);
    setErrorMsg('');
    setNoticeMsg('');

    try {
      const res = await callAdvisorHq<{
        booking: PublicBooking;
        calendar_cleaned: boolean;
        calendar_created: boolean;
        customer_notified: boolean;
      }>({
        action: 'hq_reassign',
        booking_id: booking.id,
        target_host_key: targetHostKey,
        notify_customer: notifyCustomerOnReassign,
      });

      setBookings((prev) =>
        prev.map((item) => (item.id === booking.id ? res.booking : item)),
      );

      const targetName = hostNameMap[targetHostKey] || targetHostKey;
      const details: string[] = [
        `Termin mit ${booking.customer_name} an ${targetName} übergeben.`,
        res.calendar_cleaned ? 'Alter Google-Kalendereintrag bereinigt.' : 'Kein alter Google-Eintrag vorhanden.',
        res.calendar_created ? 'Neuer Google-Kalendereintrag angelegt.' : 'Neuer Host nutzt .ics-Einladung per Mail.',
      ];
      if (notifyCustomerOnReassign) {
        details.push(
          res.customer_notified
            ? 'Interessent per E-Mail informiert.'
            : 'Kunden-Mail konnte nicht zugestellt werden.',
        );
      }
      setNoticeMsg(details.join(' '));
      onDataChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Host-Übergabe fehlgeschlagen.');
    } finally {
      setBusyBookingId(null);
    }
  };

  const openCancelDialog = (bookingId: string) => {
    setCancelTargetId(bookingId);
    setCancelReason('');
    setCancelNotifyCustomer(true);
    setErrorMsg('');
  };

  const handleConfirmCancel = async (booking: PublicBooking) => {
    setBusyBookingId(booking.id);
    setErrorMsg('');
    setNoticeMsg('');

    try {
      const res = await callAdvisorHq<{
        booking: PublicBooking;
        calendar_cleaned: boolean;
        customer_notified: boolean;
      }>({
        action: 'hq_cancel',
        booking_id: booking.id,
        cancel_reason: cancelReason.trim(),
        notify_customer: cancelNotifyCustomer,
      });

      setBookings((prev) =>
        prev.map((item) => (item.id === booking.id ? res.booking : item)),
      );
      setCancelTargetId(null);
      setCancelReason('');

      const details: string[] = [
        `Termin mit ${booking.customer_name} storniert.`,
        res.calendar_cleaned
          ? 'Google Calendar bereinigt.'
          : 'Kein Google-Calendar-Eintrag zu löschen.',
      ];
      if (cancelNotifyCustomer) {
        details.push(
          res.customer_notified
            ? 'Storno-E-Mail inkl. Cancel-.ics an Interessent gesendet.'
            : 'Storno-E-Mail an Interessent fehlgeschlagen.',
        );
      }
      setNoticeMsg(details.join(' '));
      onDataChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Stornierung fehlgeschlagen.');
    } finally {
      setBusyBookingId(null);
    }
  };

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Kopfbereich */}
      <div
        style={{
          background: 'var(--mgmt-surface)',
          border: '1px solid var(--mgmt-border)',
          borderTop: '3px solid var(--mgmt-blue)',
          borderRadius: '14px',
          padding: '1.25rem 1.4rem',
          boxShadow: 'var(--mgmt-shadow)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div className="mgmt-section-label" style={{ marginBottom: '0.3rem' }}>
            Flügel A · Gemeinsamer HQ-Buchungskalender (sonar-hub.de)
          </div>
          <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 700, color: 'var(--mgmt-text)' }}>
            Erstgespräche &amp; Host-Übergabe (Jens / Nico)
          </h2>
          <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.88rem', color: 'var(--mgmt-muted)' }}>
            Zentrale Übersicht aller Buchungen aus dem öffentlichen SONAR-Berater-Widget mit 1-Klick-Übergabe und Storno-Bereinigung.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span
            className={`mgmt-badge ${!icloudNicoConfigured ? 'mgmt-badge-alert' : ''}`}
            title="Live-Kalender-Status für Nico"
          >
            iCloud Nico: {icloudNicoConfigured ? 'Verbunden' : 'Secrets offen (Fallback aktiv)'}
          </span>
          <button
            type="button"
            className="mgmt-btn"
            onClick={loadBookings}
            disabled={loading}
          >
            {loading ? 'Aktualisiere...' : 'Aktualisieren'}
          </button>
        </div>
      </div>

      {/* KPI-Leiste */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '0.9rem',
        }}
      >
        <div
          style={{
            background: 'var(--mgmt-surface)',
            border: '1px solid var(--mgmt-border)',
            borderRadius: '12px',
            padding: '0.95rem 1.1rem',
          }}
        >
          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)', fontWeight: 600 }}>
            Anstehende Termine
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--mgmt-blue)', marginTop: '0.2rem' }}>
            {stats.upcomingTotal}
          </div>
        </div>

        <div
          style={{
            background: 'var(--mgmt-surface)',
            border: '1px solid var(--mgmt-border)',
            borderRadius: '12px',
            padding: '0.95rem 1.1rem',
          }}
        >
          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)', fontWeight: 600 }}>
            Zugewiesen an Jens
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--mgmt-text)', marginTop: '0.2rem' }}>
            {stats.upcomingJens}
          </div>
        </div>

        <div
          style={{
            background: 'var(--mgmt-surface)',
            border: '1px solid var(--mgmt-border)',
            borderRadius: '12px',
            padding: '0.95rem 1.1rem',
          }}
        >
          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)', fontWeight: 600 }}>
            Zugewiesen an Nico
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--mgmt-text)', marginTop: '0.2rem' }}>
            {stats.upcomingNico}
          </div>
        </div>

        <div
          style={{
            background: 'var(--mgmt-surface)',
            border: '1px solid var(--mgmt-border)',
            borderRadius: '12px',
            padding: '0.95rem 1.1rem',
          }}
        >
          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)', fontWeight: 600 }}>
            Storniert (gesamt)
          </div>
          <div
            style={{
              fontSize: '1.6rem',
              fontWeight: 800,
              color: stats.cancelledTotal > 0 ? 'var(--mgmt-orange)' : 'var(--mgmt-muted)',
              marginTop: '0.2rem',
            }}
          >
            {stats.cancelledTotal}
          </div>
        </div>
      </div>

      {/* Status- und Fehlermeldungen */}
      {errorMsg && (
        <div
          role="alert"
          style={{
            background: 'var(--mgmt-orange-soft)',
            border: '1px solid var(--mgmt-orange)',
            color: 'var(--mgmt-orange)',
            padding: '0.85rem 1rem',
            borderRadius: '10px',
            fontSize: '0.88rem',
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div
          role="status"
          style={{
            background: 'var(--mgmt-blue-soft)',
            border: '1px solid var(--mgmt-blue)',
            color: 'var(--mgmt-blue)',
            padding: '0.85rem 1rem',
            borderRadius: '10px',
            fontSize: '0.88rem',
            fontWeight: 600,
          }}
        >
          {noticeMsg}
        </div>
      )}

      {/* Filter- & Steuerungsleiste */}
      <div
        style={{
          background: 'var(--mgmt-surface)',
          border: '1px solid var(--mgmt-border)',
          borderRadius: '12px',
          padding: '0.95rem 1.1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {(
              [
                ['upcoming', 'Anstehend'],
                ['all', 'Alle'],
                ['past', 'Vergangen'],
                ['cancelled', 'Storniert'],
              ] as Array<[StatusFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`mgmt-nav-btn ${statusFilter === key ? 'mgmt-nav-active' : ''}`}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              aria-label="Nach Host filtern"
              className="mgmt-ws-select"
              value={hostFilter}
              onChange={(e) => setHostFilter(e.target.value as HostFilter)}
            >
              <option value="all">Alle Hosts (Jens &amp; Nico)</option>
              <option value="jens">Nur Jens</option>
              <option value="nico">Nur Nico</option>
            </select>

            <input
              type="search"
              aria-label="Buchungen durchsuchen"
              placeholder="Name, Firma, E-Mail, Thema..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                padding: '0.5rem 0.8rem',
                borderRadius: '8px',
                border: '1px solid var(--mgmt-border)',
                background: 'var(--mgmt-bg)',
                color: 'var(--mgmt-text)',
                fontSize: '0.84rem',
                minWidth: '220px',
              }}
            />
          </div>
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.83rem',
            color: 'var(--mgmt-muted)',
            cursor: 'pointer',
            width: 'fit-content',
          }}
        >
          <input
            type="checkbox"
            checked={notifyCustomerOnReassign}
            onChange={(e) => setNotifyCustomerOnReassign(e.target.checked)}
          />
          Interessent bei 1-Klick-Host-Übergabe automatisch per E-Mail über neuen Ansprechpartner informieren
        </label>
      </div>

      {/* Buchungsliste */}
      {loading ? (
        <div
          style={{
            background: 'var(--mgmt-surface)',
            border: '1px solid var(--mgmt-border)',
            borderRadius: '12px',
            padding: '2rem',
            textAlign: 'center',
            color: 'var(--mgmt-muted)',
            fontSize: '0.9rem',
          }}
        >
          Lade HQ-Buchungskalender...
        </div>
      ) : filteredBookings.length === 0 ? (
        <div
          style={{
            background: 'var(--mgmt-surface)',
            border: '1px solid var(--mgmt-border)',
            borderRadius: '12px',
            padding: '2rem',
            textAlign: 'center',
            color: 'var(--mgmt-muted)',
            fontSize: '0.9rem',
          }}
        >
          Keine Buchungen für den gewählten Filter vorhanden.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {filteredBookings.map((b) => {
            const isConfirmed = b.status === 'confirmed';
            const isPast = Date.parse(b.slot_end) < Date.now();
            const isBusy = busyBookingId === b.id;
            const otherHostKey: 'jens' | 'nico' = b.host_key === 'jens' ? 'nico' : 'jens';
            const otherHostShort = otherHostKey === 'jens' ? 'Jens' : 'Nico';
            const currentHostName = hostNameMap[b.host_key] || b.host_key;
            const isCancelOpen = cancelTargetId === b.id;

            return (
              <article
                key={b.id}
                style={{
                  background: 'var(--mgmt-surface)',
                  border: '1px solid var(--mgmt-border)',
                  borderLeft: `4px solid ${isConfirmed ? 'var(--mgmt-blue)' : 'var(--mgmt-orange)'}`,
                  borderRadius: '12px',
                  padding: '1.1rem 1.25rem',
                  boxShadow: 'var(--mgmt-shadow)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                  opacity: b.status === 'cancelled' ? 0.78 : 1,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: '0.85rem',
                  }}
                >
                  {/* Termin & Interessent */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', flex: '1 1 320px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.02rem', color: 'var(--mgmt-text)' }}>
                        {formatDateDe(b.slot_start)} · {formatTimeRangeDe(b.slot_start, b.slot_end)}
                      </strong>
                      <span className={`mgmt-badge ${!isConfirmed ? 'mgmt-badge-alert' : ''}`}>
                        {isConfirmed ? (isPast ? 'Durchgeführt / Vergangen' : 'Bestätigt') : 'Storniert'}
                      </span>
                      <span className="mgmt-badge">
                        Host: {currentHostName}
                      </span>
                      <span className="mgmt-badge">
                        {PRODUCT_LABELS[b.interest_product] || b.interest_product}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.94rem', color: 'var(--mgmt-text)', marginTop: '0.15rem' }}>
                      <strong>{b.customer_name}</strong>
                      {b.customer_company ? ` (${b.customer_company})` : ''}
                    </div>

                    <div style={{ fontSize: '0.84rem', color: 'var(--mgmt-muted)', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                      <a
                        href={`mailto:${b.customer_email}`}
                        style={{ color: 'var(--mgmt-blue)', textDecoration: 'none', fontWeight: 600 }}
                      >
                        {b.customer_email}
                      </a>
                      {b.customer_phone && (
                        <a
                          href={`tel:${b.customer_phone}`}
                          style={{ color: 'var(--mgmt-text)', textDecoration: 'none' }}
                        >
                          Tel: {b.customer_phone}
                        </a>
                      )}
                      <span>
                        Google Calendar: {b.google_event_id ? 'Verknüpft' : 'Kein Event gespeichert'}
                      </span>
                      <span>Gebucht: {formatCreatedAtDe(b.created_at)}</span>
                    </div>

                    {b.topic_summary && (
                      <div
                        style={{
                          marginTop: '0.35rem',
                          padding: '0.6rem 0.8rem',
                          borderRadius: '8px',
                          background: 'var(--mgmt-bg)',
                          border: '1px solid var(--mgmt-border)',
                          fontSize: '0.84rem',
                          color: 'var(--mgmt-text)',
                          lineHeight: 1.45,
                        }}
                      >
                        <strong style={{ color: 'var(--mgmt-muted)' }}>Thema: </strong>
                        {b.topic_summary}
                      </div>
                    )}
                  </div>

                  {/* Aktionen */}
                  {isConfirmed && (
                    <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="mgmt-btn mgmt-btn-primary"
                        disabled={isBusy}
                        onClick={() => handleReassign(b)}
                      >
                        {isBusy ? 'Wird ausgeführt...' : `1-Klick an ${otherHostShort} übergeben`}
                      </button>

                      <button
                        type="button"
                        className="mgmt-btn mgmt-btn-danger"
                        disabled={isBusy}
                        onClick={() => (isCancelOpen ? setCancelTargetId(null) : openCancelDialog(b.id))}
                      >
                        {isCancelOpen ? 'Abbrechen' : 'Stornieren'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline-Storno-Bestaetigung */}
                {isConfirmed && isCancelOpen && (
                  <div
                    style={{
                      marginTop: '0.2rem',
                      padding: '0.9rem 1rem',
                      borderRadius: '10px',
                      background: 'var(--mgmt-orange-soft)',
                      border: '1px solid var(--mgmt-orange)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.7rem',
                    }}
                  >
                    <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--mgmt-orange)' }}>
                      Termin stornieren und Google Calendar bereinigen
                    </div>

                    <input
                      type="text"
                      aria-label="Optionaler Hinweis oder Grund für die Stornierung"
                      placeholder="Optionaler Hinweis für die Storno-Mail (z. B. kurzfristiger Auswärtstermin, neuer Vorschlag folgt)"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      maxLength={400}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '0.55rem 0.75rem',
                        borderRadius: '8px',
                        border: '1px solid var(--mgmt-border)',
                        background: 'var(--mgmt-surface)',
                        color: 'var(--mgmt-text)',
                        fontSize: '0.84rem',
                      }}
                    />

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                      }}
                    >
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          fontSize: '0.83rem',
                          color: 'var(--mgmt-text)',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={cancelNotifyCustomer}
                          onChange={(e) => setCancelNotifyCustomer(e.target.checked)}
                        />
                        Storno-E-Mail + Cancel-.ics an Interessent ({b.customer_email}) senden
                      </label>

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          type="button"
                          className="mgmt-btn"
                          disabled={isBusy}
                          onClick={() => setCancelTargetId(null)}
                        >
                          Abbrechen
                        </button>
                        <button
                          type="button"
                          className="mgmt-btn mgmt-btn-danger"
                          disabled={isBusy}
                          onClick={() => handleConfirmCancel(b)}
                          style={{ fontWeight: 700 }}
                        >
                          {isBusy ? 'Storniere...' : 'Verbindlich stornieren'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
