// src/components/LegalDocsManager.tsx
// HQ-Zentrale für versionierte Rechtsdokumente (AGB, AVV, Datenschutz, Subprozessoren)
// inkl. automatischer Kunden-Benachrichtigungs-Warteschlange & Notbremse (Abbruch-Puffer)

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';

type DocType = 'agb' | 'avv' | 'subprocessors' | 'datenschutz';
type DocStatus = 'draft' | 'published' | 'archived';

interface LegalDocumentRow {
  id: string;
  doc_type: DocType;
  version: string;
  title: string;
  content_md: string;
  change_summary: string;
  status: DocStatus;
  requires_reacceptance: boolean;
  notify_customers: boolean;
  effective_from: string;
  published_at: string | null;
  updated_at: string;
}

interface NotificationRow {
  id: string;
  event_type: 'legal_update' | 'subprocessor_update' | 'tariff_change';
  recipient_email: string;
  subject: string;
  change_summary: string;
  requires_reacceptance: boolean;
  effective_from: string;
  scheduled_at: string;
  status: 'pending' | 'sent' | 'cancelled' | 'failed';
  sent_at: string | null;
  error_message: string | null;
}

interface AcceptanceRow {
  id: string;
  document_id?: string;
  doc_type: string;
  version: string;
  content_hash?: string | null;
  accepted_at: string;
  user_id: string;
  user_email?: string | null;
}

const DOC_TYPE_LABELS: Record<DocType, string> = {
  agb: 'B2B-AGB',
  avv: 'AVV (Art. 28 DSGVO)',
  subprocessors: 'Unterauftragsverarbeiter',
  datenschutz: 'Datenschutzhinweise',
};

function fmtDateTime(iso?: string | null): string {
  if (!iso) return '–';
  try {
    return new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  return iso.slice(0, 10);
}

export default function LegalDocsManager({ onDataChanged }: { onDataChanged?: () => void }) {
  const [docs, setDocs] = useState<LegalDocumentRow[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [acceptances, setAcceptances] = useState<AcceptanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Editor-State
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [docType, setDocType] = useState<DocType>('agb');
  const [version, setVersion] = useState('1.1');
  const [title, setTitle] = useState('');
  const [contentMd, setContentMd] = useState('');
  const [changeSummary, setChangeSummary] = useState('');
  const [requiresReacceptance, setRequiresReacceptance] = useState(false);
  const [notifyCustomers, setNotifyCustomers] = useState(true);
  const [effectiveDate, setEffectiveDate] = useState(toDateInputValue());

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [dRes, nRes, aRes] = await Promise.all([
      supabase
        .from('sonar_legal_documents')
        .select('*')
        .order('doc_type', { ascending: true })
        .order('updated_at', { ascending: false }),
      supabase
        .from('sonar_customer_notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40),
      supabase.rpc('hq_list_legal_acceptances', { p_limit: 50 }),
    ]);

    const loadErr = dRes.error || nRes.error || aRes.error;
    if (loadErr) {
      setFeedback({ type: 'err', text: `Ladefehler im Rechts-Modul: ${loadErr.message}` });
    }

    if (!dRes.error && dRes.data) {
      const list = dRes.data as LegalDocumentRow[];
      setDocs(list);
      if (!selectedId && list.length > 0) {
        const first = list[0];
        setSelectedId(first.id);
        setDocType(first.doc_type);
        setVersion(first.version);
        setTitle(first.title);
        setContentMd(first.content_md);
        setChangeSummary(first.change_summary || '');
        setRequiresReacceptance(Boolean(first.requires_reacceptance));
        setNotifyCustomers(Boolean(first.notify_customers));
        setEffectiveDate(toDateInputValue(first.effective_from));
      }
    }
    if (!nRes.error && nRes.data) setNotifications(nRes.data as NotificationRow[]);
    if (!aRes.error && Array.isArray(aRes.data)) setAcceptances(aRes.data as AcceptanceRow[]);
    setLoading(false);
  }, [selectedId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectDoc = (d: LegalDocumentRow) => {
    setSelectedId(d.id);
    setDocType(d.doc_type);
    setVersion(d.version);
    setTitle(d.title);
    setContentMd(d.content_md);
    setChangeSummary(d.change_summary || '');
    setRequiresReacceptance(Boolean(d.requires_reacceptance));
    setNotifyCustomers(Boolean(d.notify_customers));
    setEffectiveDate(toDateInputValue(d.effective_from));
    setFeedback(null);
  };

  const startNewDraft = (baseDoc?: LegalDocumentRow) => {
    setSelectedId(null);
    const nextType = baseDoc?.doc_type ?? docType;
    setDocType(nextType);
    const prevNum = parseFloat(baseDoc?.version || '1.0');
    setVersion(Number.isFinite(prevNum) ? (prevNum + 0.1).toFixed(1) : '1.1');
    setTitle(baseDoc?.title || DOC_TYPE_LABELS[nextType]);
    setContentMd(baseDoc?.content_md || `# ${DOC_TYPE_LABELS[nextType]}\n\nText hier einfügen...`);
    setChangeSummary('');
    setRequiresReacceptance(nextType === 'agb' || nextType === 'avv');
    setNotifyCustomers(true);
    setEffectiveDate(toDateInputValue());
    setFeedback({ type: 'ok', text: 'Neuer Entwurf vorbereitet (noch nicht gespeichert – 0 Mails).' });
  };

  const selectedDoc = docs.find((d) => d.id === selectedId) || null;
  const isEditable = !selectedDoc || selectedDoc.status === 'draft';

  const parseEffectiveIso = (rawDate: string): string | null => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return null;
    const parsed = new Date(`${rawDate}T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  };

  const handleSaveDraft = async () => {
    const effIso = parseEffectiveIso(effectiveDate);
    if (!title.trim() || !version.trim() || !effIso) {
      setFeedback({ type: 'err', text: 'Bitte Titel, Version und ein gültiges Datum („Gültig ab“) angeben.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    const payload = {
      doc_type: docType,
      version: version.trim(),
      title: title.trim(),
      content_md: contentMd,
      change_summary: changeSummary.trim(),
      requires_reacceptance: requiresReacceptance,
      notify_customers: notifyCustomers,
      effective_from: effIso,
      status: 'draft' as DocStatus,
    };

    const res = selectedId
      ? await supabase.from('sonar_legal_documents').update(payload).eq('id', selectedId).select().single()
      : await supabase.from('sonar_legal_documents').insert(payload).select().single();

    if (res.error) {
      setFeedback({ type: 'err', text: `Speichern fehlgeschlagen: ${res.error.message}` });
    } else if (res.data) {
      const saved = res.data as LegalDocumentRow;
      setSelectedId(saved.id);
      setFeedback({ type: 'ok', text: `Entwurf ${saved.doc_type.toUpperCase()} v${saved.version} gespeichert (0 Mails ausgelöst).` });
      await loadAll();
      onDataChanged?.();
    }
    setSaving(false);
  };

  const handlePublish = async () => {
    if (!selectedDoc || selectedDoc.status !== 'draft') return;
    const cleanTitle = title.trim();
    const cleanVersion = version.trim();
    const effIso = parseEffectiveIso(effectiveDate);
    if (!cleanTitle || !cleanVersion || !effIso) {
      setFeedback({ type: 'err', text: 'Bitte vor dem Veröffentlichen Titel, Version und ein gültiges Datum prüfen.' });
      return;
    }
    const msg = notifyCustomers
      ? `Entwurf "${cleanTitle} (v${cleanVersion})" jetzt VERÖFFENTLICHEN?\n\nDadurch wird diese Fassung sofort aktiv und die automatische Kunden-Info-Mail mit 5-Min.-Abbruchpuffer eingereiht.`
      : `Entwurf "${cleanTitle} (v${cleanVersion})" ohne E-Mail-Benachrichtigung veröffentlichen?`;
    if (!window.confirm(msg)) return;

    setSaving(true);
    setFeedback(null);
    const { error } = await supabase
      .from('sonar_legal_documents')
      .update({
        version: cleanVersion,
        title: cleanTitle,
        content_md: contentMd,
        change_summary: changeSummary.trim(),
        requires_reacceptance: requiresReacceptance,
        notify_customers: notifyCustomers,
        effective_from: effIso,
        status: 'published',
      })
      .eq('id', selectedDoc.id);

    if (error) {
      setFeedback({ type: 'err', text: `Veröffentlichung fehlgeschlagen: ${error.message}` });
    } else {
      setFeedback({
        type: 'ok',
        text: `Veröffentlicht! ${notifyCustomers ? 'Kunden-Benachrichtigungen liegen mit 5-Min.-Puffer in der Warteschlange.' : 'Ohne Mail-Versand aktiv geschaltet.'}`,
      });
      await loadAll();
      onDataChanged?.();
    }
    setSaving(false);
  };

  const handleArchivePublished = async () => {
    if (!selectedDoc || selectedDoc.status !== 'published') return;
    const ok = window.confirm(
      `Veröffentlichte Version "${selectedDoc.title} (v${selectedDoc.version})" jetzt ARCHIVIEREN?\n\nDadurch wird diese Fassung sofort aus dem aktiven Cockpit-Click-Wrap-Gate genommen (0 Mails ausgelöst).`
    );
    if (!ok) return;

    setSaving(true);
    setFeedback(null);
    const { error } = await supabase
      .from('sonar_legal_documents')
      .update({ status: 'archived' })
      .eq('id', selectedDoc.id);

    if (error) {
      setFeedback({ type: 'err', text: `Archivierung fehlgeschlagen: ${error.message}` });
    } else {
      setFeedback({
        type: 'ok',
        text: `${selectedDoc.doc_type.toUpperCase()} v${selectedDoc.version} archiviert und aus dem Click-Wrap-Gate genommen.`,
      });
      await loadAll();
      onDataChanged?.();
    }
    setSaving(false);
  };

  const handleCancelNotification = async (id: string) => {
    setSaving(true);
    const { error } = await supabase.rpc('hq_cancel_pending_notification', { p_notification_id: id });
    if (error) {
      setFeedback({ type: 'err', text: `Notbremse fehlgeschlagen: ${error.message}` });
    } else {
      setFeedback({ type: 'ok', text: 'Gepufferte Kunden-Benachrichtigung erfolgreich abgebrochen.' });
      await loadAll();
    }
    setSaving(false);
  };

  const handleRunNotifierNow = async () => {
    setSaving(true);
    setFeedback(null);
    const { data, error } = await supabase.functions.invoke('sonar-customer-notifier', { body: {} });
    if (error) {
      setFeedback({ type: 'err', text: `Versand-Worker Fehler: ${error.message}` });
    } else {
      const info = data as { processed?: number; sent?: number; failed?: number };
      setFeedback({
        type: 'ok',
        text: `Versand-Worker ausgeführt: ${info?.sent ?? 0} gesendet, ${info?.failed ?? 0} fehlgeschlagen (von ${info?.processed ?? 0} fälligen).`,
      });
      await loadAll();
    }
    setSaving(false);
  };

  const pendingNotifs = notifications.filter((n) => n.status === 'pending');

  const inputStyle = {
    width: '100%',
    padding: '0.55rem 0.75rem',
    borderRadius: '8px',
    border: '1px solid #334155',
    backgroundColor: '#020617',
    color: '#ffffff',
    fontSize: '0.88rem',
    boxSizing: 'border-box' as const,
  };

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.35rem', color: '#ffffff' }}>
            ⚖️ Rechtsdokumente, Versionen &amp; Auto-Benachrichtigungen
          </h2>
          <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: '0.2rem' }}>
            Entwürfe lösen 0 Mails aus · Erst „Veröffentlichen“ aktiviert Click-Wrap-Gate &amp; 5-Min.-Mail-Warteschlange
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => startNewDraft(selectedDoc || undefined)}
            style={{ padding: '0.55rem 0.95rem', borderRadius: '8px', border: '1px solid #38bdf8', background: 'rgba(56,189,248,0.14)', color: '#7dd3fc', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
          >
            + Neue Version (Entwurf)
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={loadAll}
            style={{ padding: '0.55rem 0.9rem', borderRadius: '8px', border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0', fontWeight: 600, fontSize: '0.84rem', cursor: 'pointer' }}
          >
            ↻ Aktualisieren
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          style={{
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            backgroundColor: feedback.type === 'ok' ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)',
            border: `1px solid ${feedback.type === 'ok' ? '#10b981' : '#f43f5e'}`,
            color: feedback.type === 'ok' ? '#6ee7b7' : '#fda4af',
            fontSize: '0.88rem',
            fontWeight: 600,
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Hauptbereich: Liste links, Editor rechts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 320px) 1fr', gap: '1.2rem', alignItems: 'start' }}>
        <div style={{ background: '#111827', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
            Dokument-Versionen ({docs.length})
          </div>
          {loading && <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>Lade...</div>}
          {docs.map((d) => {
            const active = d.id === selectedId;
            const badgeColor = d.status === 'published' ? '#10b981' : d.status === 'draft' ? '#fbbf24' : '#64748b';
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => selectDoc(d)}
                style={{
                  textAlign: 'left',
                  padding: '0.7rem 0.8rem',
                  borderRadius: '9px',
                  border: active ? '1.5px solid #00E5FF' : '1px solid rgba(255,255,255,0.08)',
                  background: active ? '#1f2937' : '#0b0f19',
                  color: '#f8fafc',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <strong style={{ fontSize: '0.84rem' }}>{DOC_TYPE_LABELS[d.doc_type]}</strong>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, color: badgeColor, textTransform: 'uppercase' }}>
                    {d.status} · v{d.version}
                  </span>
                </div>
                <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                  Ab {toDateInputValue(d.effective_from)} {d.requires_reacceptance ? '· Click-Wrap Pflicht' : ''}
                </div>
              </button>
            );
          })}
        </div>

        {/* Editor */}
        <div style={{ background: '#111827', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 160px', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Dokumenttyp</label>
              <select
                disabled={!isEditable || Boolean(selectedId)}
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocType)}
                style={inputStyle}
              >
                <option value="agb">B2B-AGB</option>
                <option value="avv">AVV (Art. 28 DSGVO)</option>
                <option value="subprocessors">Unterauftragsverarbeiter</option>
                <option value="datenschutz">Datenschutzhinweise</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Version</label>
              <input disabled={!isEditable} value={version} onChange={(e) => setVersion(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Gültig ab</label>
              <input type="date" disabled={!isEditable} value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Titel</label>
            <input disabled={!isEditable} value={title} onChange={(e) => setTitle(e.target.value)} style={inputStyle} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.3rem' }}>
              Änderungs-Zusammenfassung (erscheint in der Kunden-Info-Mail &amp; im Cockpit-Banner)
            </label>
            <input
              disabled={!isEditable}
              placeholder="z. B. Neuer EU-Subprozessor ergänzt / Preisanpassung ab 01.02.2027"
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.3rem' }}>
              Dokumenttext (Markdown / Klartext – später 1:1 aus Rechtskanzlei-Skill einfügen)
            </label>
            <textarea
              disabled={!isEditable}
              rows={10}
              value={contentMd}
              onChange={(e) => setContentMd(e.target.value)}
              style={{ ...inputStyle, fontFamily: 'monospace', lineHeight: 1.5, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', fontSize: '0.84rem', color: '#e2e8f0' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: isEditable ? 'pointer' : 'default' }}>
              <input type="checkbox" disabled={!isEditable} checked={notifyCustomers} onChange={(e) => setNotifyCustomers(e.target.checked)} />
              Kunden automatisch per E-Mail informieren (5-Min.-Puffer)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: isEditable ? 'pointer' : 'default' }}>
              <input type="checkbox" disabled={!isEditable} checked={requiresReacceptance} onChange={(e) => setRequiresReacceptance(e.target.checked)} />
              Erneute Click-Wrap-Zustimmung im Cockpit erzwingen
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            {!isEditable ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', width: '100%' }}>
                <span style={{ fontSize: '0.82rem', color: '#fbbf24' }}>
                  Veröffentlichte/archivierte Versionen sind revisionssicher schreibgeschützt. Nutze „+ Neue Version (Entwurf)“.
                </span>
                {selectedDoc?.status === 'published' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleArchivePublished}
                    style={{ padding: '0.5rem 0.9rem', borderRadius: '8px', border: '1px solid #f59e0b', background: 'rgba(245,158,11,0.14)', color: '#fde68a', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                  >
                    📦 Archivieren (aus Gate nehmen)
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDraft}
                  style={{ padding: '0.6rem 1.05rem', borderRadius: '8px', border: '1px solid #475569', background: '#1e293b', color: '#ffffff', fontWeight: 700, fontSize: '0.86rem', cursor: 'pointer' }}
                >
                  💾 Als Entwurf speichern
                </button>
                {selectedDoc?.status === 'draft' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handlePublish}
                    style={{ padding: '0.6rem 1.15rem', borderRadius: '8px', border: 'none', background: '#10b981', color: '#020617', fontWeight: 800, fontSize: '0.86rem', cursor: 'pointer' }}
                  >
                    🚀 Jetzt veröffentlichen &amp; Automatik starten
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Automatische Kunden-Benachrichtigungen (Warteschlange + Notbremse) */}
      <div style={{ background: '#111827', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '1.15rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.8rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#ffffff' }}>
            📨 Auto-Benachrichtigungs-Warteschlange (inkl. Tarif-Wächter) · {pendingNotifs.length} ausstehend
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={handleRunNotifierNow}
            style={{ padding: '0.45rem 0.85rem', borderRadius: '8px', border: '1px solid rgba(16,185,129,0.45)', background: 'rgba(16,185,129,0.12)', color: '#6ee7b7', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
          >
            ▶ Fällige jetzt versenden
          </button>
        </div>

        {notifications.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>Noch keine automatischen Kunden-Benachrichtigungen in der Warteschlange.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {notifications.slice(0, 12).map((n) => (
              <div
                key={n.id}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', padding: '0.65rem 0.85rem', borderRadius: '8px', background: '#0b0f19', border: '1px solid rgba(255,255,255,0.06)', fontSize: '0.82rem' }}
              >
                <div>
                  <strong style={{ color: '#ffffff' }}>{n.subject}</strong>{' '}
                  <span style={{ color: '#94a3b8' }}>→ {n.recipient_email}</span>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.15rem' }}>
                    Status: <strong style={{ color: n.status === 'sent' ? '#10b981' : n.status === 'pending' ? '#fbbf24' : '#f43f5e' }}>{n.status.toUpperCase()}</strong> · Geplant: {fmtDateTime(n.scheduled_at)}
                    {n.error_message ? ` · Fehler: ${n.error_message}` : ''}
                  </div>
                </div>
                {n.status === 'pending' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleCancelNotification(n.id)}
                    style={{ padding: '0.4rem 0.75rem', borderRadius: '7px', border: '1px solid #f43f5e', background: 'rgba(244,63,94,0.16)', color: '#fda4af', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
                  >
                    🛑 Notbremse (Abbrechen)
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Revisionssicheres Click-Wrap-Protokoll */}
      <div style={{ background: '#111827', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '1.15rem' }}>
        <h3 style={{ margin: '0 0 0.65rem 0', fontSize: '1.05rem', color: '#ffffff' }}>
          ✅ Click-Wrap-Zustimmungsprotokoll ({acceptances.length} Nachweise)
        </h3>
        {acceptances.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>Noch keine Kunden-Zustimmungen protokolliert.</div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {acceptances.slice(0, 15).map((a) => (
              <div key={a.id} style={{ padding: '0.5rem 0.75rem', borderRadius: '8px', background: '#0b0f19', border: '1px solid rgba(16,185,129,0.28)', fontSize: '0.78rem', color: '#cbd5e1' }}>
                <div>
                  <strong style={{ color: '#6ee7b7' }}>{a.doc_type.toUpperCase()} v{a.version}</strong> · {a.user_email || a.user_id}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '0.15rem' }}>
                  Akzeptiert: {fmtDateTime(a.accepted_at)}{a.content_hash ? ` · SHA-256: ${a.content_hash.slice(0, 12)}…` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
