// src/components/LegalDocsManager.tsx
// HQ-Zentrale für versionierte Rechtsdokumente (AGB, AVV, Datenschutz, Subprozessoren)
// inkl. automatischer Kunden-Benachrichtigungs-Warteschlange & Notbremse im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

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

const legalStyles = `
  .ld-wrap { display: flex; flex-direction: column; gap: 1.3rem; color: var(--mgmt-text, #121722); }
  .ld-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; }
  .ld-card { background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); border-radius: 14px; padding: 1.25rem; box-shadow: var(--mgmt-shadow, 0 2px 10px rgba(18,23,34,0.06)); }
  .ld-card-top { border-top: 4px solid var(--mgmt-blue, #0F3D6E); }
  .ld-split { display: grid; grid-template-columns: minmax(240px, 320px) 1fr; gap: 1.2rem; align-items: start; }
  @media (max-width: 820px) { .ld-split { grid-template-columns: 1fr; } }
  .ld-in { width: 100%; padding: 0.56rem 0.78rem; border-radius: 8px; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-text, #121722); font-size: 0.87rem; box-sizing: border-box; }
  .ld-in:disabled { opacity: 0.78; cursor: not-allowed; }
  .ld-lbl { display: block; font-size: 0.75rem; color: var(--mgmt-muted, #475569); margin-bottom: 0.28rem; font-weight: 600; }
  .ld-btn { padding: 0.52rem 0.92rem; border-radius: 8px; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); font-weight: 600; font-size: 0.84rem; cursor: pointer; transition: all 0.16s ease; }
  .ld-btn:hover:not(:disabled) { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .ld-btn:disabled { opacity: 0.6; cursor: not-allowed; }
  .ld-btn-pri { background: var(--mgmt-blue, #0F3D6E); border-color: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; font-weight: 700; }
  .ld-btn-pri:hover:not(:disabled) { background: #0B2E54; border-color: #0B2E54; color: #FDFCF9; }
  .ld-btn-alert { color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.45); background: var(--mgmt-orange-soft, #FFF7ED); font-weight: 700; }
  .ld-btn-alert:hover:not(:disabled) { background: var(--mgmt-orange, #C2410C); border-color: var(--mgmt-orange, #C2410C); color: #FDFCF9; }
  .ld-doc-item { text-align: left; padding: 0.72rem 0.85rem; border-radius: 10px; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-text, #121722); cursor: pointer; transition: all 0.14s ease; }
  .ld-doc-item:hover { border-color: var(--mgmt-blue, #0F3D6E); background: var(--mgmt-blue-soft, #EBF4FC); }
  .ld-doc-active { border-color: var(--mgmt-blue, #0F3D6E); border-left: 4px solid var(--mgmt-blue, #0F3D6E); background: var(--mgmt-blue-soft, #EBF4FC); }
  .ld-badge { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; padding: 0.12rem 0.45rem; border-radius: 5px; background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-blue, #0F3D6E); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .ld-badge-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.4); }
  .ld-badge-muted { background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-muted, #475569); border-color: var(--mgmt-border, #D6DCE5); }
  .ld-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.65rem; padding: 0.7rem 0.9rem; border-radius: 10px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); font-size: 0.82rem; }
  .ld-in:focus-visible, .ld-btn:focus-visible, .ld-doc-item:focus-visible { outline: 2px solid var(--mgmt-focus, #0F3D6E) !important; outline-offset: 2px !important; }
`;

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
        text: `Veröffentlicht. ${notifyCustomers ? 'Kunden-Benachrichtigungen liegen mit 5-Min.-Puffer in der Warteschlange.' : 'Ohne Mail-Versand aktiv geschaltet.'}`,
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

  return (
    <div className="fade-in ld-wrap">
      <style>{legalStyles}</style>

      <div className="ld-card ld-card-top">
        <div className="ld-between">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 700, color: 'var(--mgmt-blue, #0F3D6E)' }}>
              Rechtsdokumente, Versionen &amp; Auto-Benachrichtigungen
            </h2>
            <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.2rem' }}>
              Entwürfe lösen 0 Mails aus · Erst „Veröffentlichen“ aktiviert Click-Wrap-Gate &amp; 5-Min.-Mail-Warteschlange
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ld-btn ld-btn-pri"
              onClick={() => startNewDraft(selectedDoc || undefined)}
            >
              + Neue Version (Entwurf)
            </button>
            <button
              type="button"
              disabled={saving}
              className="ld-btn"
              onClick={loadAll}
            >
              Aktualisieren
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          style={{
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            backgroundColor: feedback.type === 'ok' ? 'var(--mgmt-blue-soft, #EBF4FC)' : 'var(--mgmt-orange-soft, #FFF7ED)',
            border: `1px solid ${feedback.type === 'ok' ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)'}`,
            color: feedback.type === 'ok' ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)',
            fontSize: '0.86rem',
            fontWeight: 600,
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Hauptbereich: Liste links, Editor rechts */}
      <div className="ld-split">
        <div className="ld-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--mgmt-blue, #0F3D6E)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Dokument-Versionen ({docs.length})
          </div>
          {loading && <div style={{ fontSize: '0.84rem', color: 'var(--mgmt-muted, #475569)' }}>Lade...</div>}
          {docs.map((d) => {
            const active = d.id === selectedId;
            const badgeClass =
              d.status === 'published'
                ? 'ld-badge'
                : d.status === 'draft'
                  ? 'ld-badge ld-badge-alert'
                  : 'ld-badge ld-badge-muted';
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => selectDoc(d)}
                className={`ld-doc-item ${active ? 'ld-doc-active' : ''}`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <strong style={{ fontSize: '0.84rem', color: 'var(--mgmt-text, #121722)' }}>
                    {DOC_TYPE_LABELS[d.doc_type]}
                  </strong>
                  <span className={badgeClass}>
                    {d.status} · v{d.version}
                  </span>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.25rem' }}>
                  Ab {toDateInputValue(d.effective_from)}
                  {d.requires_reacceptance ? ' · Click-Wrap Pflicht' : ''}
                </div>
              </button>
            );
          })}
        </div>

        {/* Editor */}
        <div className="ld-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
            <div>
              <label className="ld-lbl">Dokumenttyp</label>
              <select
                disabled={!isEditable || Boolean(selectedId)}
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocType)}
                className="ld-in"
              >
                <option value="agb">B2B-AGB</option>
                <option value="avv">AVV (Art. 28 DSGVO)</option>
                <option value="subprocessors">Unterauftragsverarbeiter</option>
                <option value="datenschutz">Datenschutzhinweise</option>
              </select>
            </div>
            <div>
              <label className="ld-lbl">Version</label>
              <input disabled={!isEditable} value={version} onChange={(e) => setVersion(e.target.value)} className="ld-in" />
            </div>
            <div>
              <label className="ld-lbl">Gültig ab</label>
              <input type="date" disabled={!isEditable} value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} className="ld-in" />
            </div>
          </div>

          <div>
            <label className="ld-lbl">Titel</label>
            <input disabled={!isEditable} value={title} onChange={(e) => setTitle(e.target.value)} className="ld-in" />
          </div>

          <div>
            <label className="ld-lbl">
              Änderungs-Zusammenfassung (erscheint in der Kunden-Info-Mail &amp; im Cockpit-Banner)
            </label>
            <input
              disabled={!isEditable}
              placeholder="z. B. Neuer EU-Subprozessor ergänzt / Preisanpassung ab 01.02.2027"
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              className="ld-in"
            />
          </div>

          <div>
            <label className="ld-lbl">
              Dokumenttext (Markdown / Klartext – später 1:1 aus Rechtskanzlei-Skill einfügen)
            </label>
            <textarea
              disabled={!isEditable}
              rows={10}
              value={contentMd}
              onChange={(e) => setContentMd(e.target.value)}
              className="ld-in"
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', lineHeight: 1.5, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', fontSize: '0.84rem', color: 'var(--mgmt-text, #121722)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: isEditable ? 'pointer' : 'default' }}>
              <input type="checkbox" disabled={!isEditable} checked={notifyCustomers} onChange={(e) => setNotifyCustomers(e.target.checked)} />
              Kunden automatisch per E-Mail informieren (5-Min.-Puffer)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: isEditable ? 'pointer' : 'default' }}>
              <input type="checkbox" disabled={!isEditable} checked={requiresReacceptance} onChange={(e) => setRequiresReacceptance(e.target.checked)} />
              Erneute Click-Wrap-Zustimmung im Cockpit erzwingen
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid var(--mgmt-border, #D6DCE5)' }}>
            {!isEditable ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', width: '100%' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted, #475569)', fontWeight: 600 }}>
                  Veröffentlichte/archivierte Versionen sind revisionssicher schreibgeschützt. Nutze „+ Neue Version (Entwurf)“.
                </span>
                {selectedDoc?.status === 'published' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleArchivePublished}
                    className="ld-btn ld-btn-alert"
                  >
                    Archivieren (aus Gate nehmen)
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDraft}
                  className="ld-btn"
                >
                  Als Entwurf speichern
                </button>
                {selectedDoc?.status === 'draft' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handlePublish}
                    className="ld-btn ld-btn-pri"
                  >
                    Jetzt veröffentlichen &amp; Automatik starten
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Automatische Kunden-Benachrichtigungen (Warteschlange + Notbremse) */}
      <div className="ld-card">
        <div className="ld-between" style={{ marginBottom: '0.85rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
            Auto-Benachrichtigungs-Warteschlange (inkl. Tarif-Wächter) · {pendingNotifs.length} ausstehend
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={handleRunNotifierNow}
            className="ld-btn"
          >
            Fällige jetzt versenden
          </button>
        </div>

        {notifications.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: 'var(--mgmt-muted, #475569)' }}>
            Noch keine automatischen Kunden-Benachrichtigungen in der Warteschlange.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {notifications.slice(0, 12).map((n) => {
              const isAlert = n.status === 'pending' || n.status === 'failed' || n.status === 'cancelled';
              return (
                <div
                  key={n.id}
                  className="ld-row"
                  style={{
                    borderLeft: `4px solid ${isAlert ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)'}`,
                  }}
                >
                  <div>
                    <strong style={{ color: 'var(--mgmt-text, #121722)' }}>{n.subject}</strong>{' '}
                    <span style={{ color: 'var(--mgmt-muted, #475569)' }}>-&gt; {n.recipient_email}</span>
                    <div style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.18rem' }}>
                      Status:{' '}
                      <strong style={{ color: isAlert ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)' }}>
                        {n.status.toUpperCase()}
                      </strong>{' '}
                      · Geplant: {fmtDateTime(n.scheduled_at)}
                      {n.error_message ? ` · Fehler: ${n.error_message}` : ''}
                    </div>
                  </div>
                  {n.status === 'pending' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleCancelNotification(n.id)}
                      className="ld-btn ld-btn-alert"
                      style={{ padding: '0.38rem 0.72rem', fontSize: '0.78rem' }}
                    >
                      Notbremse (Abbrechen)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Revisionssicheres Click-Wrap-Protokoll */}
      <div className="ld-card">
        <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.05rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
          Click-Wrap-Zustimmungsprotokoll ({acceptances.length} Nachweise)
        </h3>
        {acceptances.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: 'var(--mgmt-muted, #475569)' }}>
            Noch keine Kunden-Zustimmungen protokolliert.
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
            {acceptances.slice(0, 15).map((a) => (
              <div
                key={a.id}
                style={{
                  padding: '0.55rem 0.8rem',
                  borderRadius: '8px',
                  background: 'var(--mgmt-bg, #F4F3EE)',
                  border: '1px solid var(--mgmt-border, #D6DCE5)',
                  borderLeft: '3px solid var(--mgmt-blue, #0F3D6E)',
                  fontSize: '0.78rem',
                  color: 'var(--mgmt-text, #121722)',
                }}
              >
                <div>
                  <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>
                    {a.doc_type.toUpperCase()} v{a.version}
                  </strong>{' '}
                  · {a.user_email || a.user_id}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', marginTop: '0.15rem' }}>
                  Akzeptiert: {fmtDateTime(a.accepted_at)}
                  {a.content_hash ? ` · SHA-256: ${a.content_hash.slice(0, 12)}…` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
