// src/lib/usageStatementExport.ts
// Stufe 4.8 Teil 3: Kundenfähige Einzelnachweis-Beilage (Druck-/PDF-Ansicht & CSV-Export)
// für monatliche ZUGFeRD-Rechnungen – strikt ohne interne API-Einkaufskosten oder Provider-Interna

export interface UsageStatementMetricSummary {
    metric: string;
    events: number;
    units_net: number;
  }
  
  export interface UsageStatementSummary {
    total_events?: number;
    charged_events?: number;
    rollback_events?: number;
    byok_events?: number;
    total_units_charged?: number;
    by_metric?: UsageStatementMetricSummary[];
  }
  
  export interface UsageStatementEntry {
    id: string;
    created_at: string;
    organ: string | null;
    module: string | null;
    action_label_de: string | null;
    akte_label: string | null;
    quota_metric: string | null;
    quota_units_charged: number;
    quota_remaining_after: number | null;
    is_byok: boolean;
    is_rollback: boolean;
  }
  
  export interface UsageStatementAddon {
    id: string;
    created_at: string;
    metric: string | null;
    credits_added: number;
    price_eur_net: number;
    billing_status: string | null;
  }
  
  export interface BillingUsageStatement {
    available: boolean;
    reason?: string;
    billing_period: string;
    rechnungs_nummer?: string;
    kunde_name?: string;
    kunden_nummer?: string | null;
    summary: UsageStatementSummary;
    entries: UsageStatementEntry[];
    addons: UsageStatementAddon[];
  }
  
  export interface UsageStatementDocMeta {
    rechnungs_nummer: string;
    rechnungs_datum: string;
    kunde_name: string;
    kunden_nummer?: string | null;
    seller_name: string;
    billing_period_key?: string | null;
  }
  
  const METRIC_LABELS: Record<string, string> = {
    warroom: 'War-Room Analyse',
    warroom_sessions: 'War-Room Analyse',
    scan: 'Dokumenten-Scan / Triage',
    scans: 'Dokumenten-Scan / Triage',
    fax_pages: 'Fax-Seiten',
    fax: 'Fax-Seiten',
    sonstige: 'Sonstige KI-Funktion',
  };
  
  const ORGAN_LABELS: Record<string, string> = {
    cockpit: 'SONAR Cockpit',
    sonar_cockpit: 'SONAR Cockpit',
    foerdercockpit: 'SONAR Fördercockpit',
    managercockpit: 'SONAR Managercockpit',
    radar: 'SONAR Radar',
  };
  
  function escapeHtml(val: string | number | null | undefined): string {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  
  function escapeCsvCell(val: string | number | null | undefined): string {
    const s = String(val ?? '').replace(/\r?\n/g, ' ').trim();
    return `"${s.replace(/"/g, '""')}"`;
  }
  
  function formatMetricLabel(metric: string | null | undefined): string {
    if (!metric) return 'Sonstige KI-Funktion';
    const key = metric.toLowerCase().trim();
    return METRIC_LABELS[key] || metric;
  }
  
  function formatOrganLabel(organ: string | null | undefined): string {
    if (!organ) return 'SONAR';
    const key = organ.toLowerCase().trim();
    return ORGAN_LABELS[key] || organ;
  }
  
  function formatEur(val: number): string {
    return Number(val || 0).toLocaleString('de-DE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  
  function formatDateTimeDe(iso: string | null | undefined): string {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  
  function formatSignedUnits(entry: UsageStatementEntry): string {
    const units = Math.abs(Number(entry.quota_units_charged || 0));
    if (entry.is_rollback) return `-${units}`;
    if (entry.is_byok) return '0';
    return String(units);
  }
  
  function formatBillingNote(entry: UsageStatementEntry): string {
    if (entry.is_rollback) return 'Gutschrift / Rollback';
    if (entry.is_byok) return 'Eigener API-Key (BYOK)';
    return 'Kontingent';
  }
  
  function sanitizeFilenamePart(raw: string): string {
    return String(raw || 'Beleg').replace(/[^a-zA-Z0-9_-]/g, '_');
  }
  
  // 1-Klick-CSV-Export der kundenfähigen Einzelnachweis-Beilage (Excel-DE-kompatibel)
  export function downloadUsageStatementCsv(
    statement: BillingUsageStatement,
    docMeta: UsageStatementDocMeta
  ): void {
    const invNr = statement.rechnungs_nummer || docMeta.rechnungs_nummer;
    const period = statement.billing_period || docMeta.billing_period_key || docMeta.rechnungs_datum.slice(0, 7);
    const entries = Array.isArray(statement.entries) ? statement.entries : [];
  
    const header = [
      'Rechnungsnummer',
      'Abrechnungszeitraum',
      'Zeitpunkt',
      'System',
      'Modul',
      'Aktion',
      'Akte_Referenz',
      'Kontingent_Art',
      'Einheiten',
      'Restkontingent_danach',
      'Abrechnungsart',
    ].join(';');
  
    const rows = entries.map((e) =>
      [
        escapeCsvCell(invNr),
        escapeCsvCell(period),
        escapeCsvCell(formatDateTimeDe(e.created_at)),
        escapeCsvCell(formatOrganLabel(e.organ)),
        escapeCsvCell(e.module || '-'),
        escapeCsvCell(e.action_label_de || e.module || 'KI-Vorgang'),
        escapeCsvCell(e.akte_label || '-'),
        escapeCsvCell(formatMetricLabel(e.quota_metric)),
        escapeCsvCell(formatSignedUnits(e)),
        escapeCsvCell(e.quota_remaining_after ?? '-'),
        escapeCsvCell(formatBillingNote(e)),
      ].join(';')
    );
  
    const csvContent = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Einzelnachweis_${sanitizeFilenamePart(invNr)}_${sanitizeFilenamePart(period)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  
  // Öffnet die druckfertige Einzelnachweis-Beilage (PDF-Druck) passend zur ZUGFeRD-Belegansicht
  export function openUsageStatementPrintView(
    statement: BillingUsageStatement,
    docMeta: UsageStatementDocMeta
  ): boolean {
    const win = window.open('', '_blank', 'noopener,noreferrer,width=920,height=980');
    if (!win) return false;
  
    const invNr = statement.rechnungs_nummer || docMeta.rechnungs_nummer;
    const period = statement.billing_period || docMeta.billing_period_key || docMeta.rechnungs_datum.slice(0, 7);
    const customerName = statement.kunde_name || docMeta.kunde_name;
    const customerNo = statement.kunden_nummer || docMeta.kunden_nummer || '';
    const summary = statement.summary || {};
    const byMetric = Array.isArray(summary.by_metric) ? summary.by_metric : [];
    const entries = Array.isArray(statement.entries) ? statement.entries : [];
    const addons = Array.isArray(statement.addons) ? statement.addons : [];
  
    const metricRowsHtml =
      byMetric.length > 0
        ? byMetric
            .map(
              (m) => `<tr>
                <td style="padding:7px 8px;border-bottom:1px solid #D6DCE5;"><strong>${escapeHtml(formatMetricLabel(m.metric))}</strong></td>
                <td style="padding:7px 8px;border-bottom:1px solid #D6DCE5;text-align:right;">${Number(m.events || 0)}</td>
                <td style="padding:7px 8px;border-bottom:1px solid #D6DCE5;text-align:right;font-weight:700;">${Number(m.units_net || 0)}</td>
              </tr>`
            )
            .join('')
        : `<tr><td colspan="3" style="padding:10px 8px;color:#475569;text-align:center;">Keine kontingentpflichtigen Einzelvorgänge im Abrechnungszeitraum.</td></tr>`;
  
    const addonsSectionHtml =
      addons.length > 0
        ? `<h2 style="font-size:14px;color:#0F3D6E;margin:22px 0 8px 0;">Enthaltene 1-Klick-Zusatzpakete</h2>
           <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:18px;">
             <thead>
               <tr style="background:#EBF4FC;color:#0F3D6E;text-align:left;">
                 <th style="padding:7px 8px;">Datum</th>
                 <th style="padding:7px 8px;">Kontingent-Paket</th>
                 <th style="padding:7px 8px;text-align:right;">Zusatz-Einheiten</th>
                 <th style="padding:7px 8px;text-align:right;">Nettobetrag</th>
               </tr>
             </thead>
             <tbody>
               ${addons
                 .map(
                   (a) => `<tr>
                     <td style="padding:7px 8px;border-bottom:1px solid #D6DCE5;">${escapeHtml(formatDateTimeDe(a.created_at))}</td>
                     <td style="padding:7px 8px;border-bottom:1px solid #D6DCE5;"><strong>${escapeHtml(formatMetricLabel(a.metric))}</strong></td>
                     <td style="padding:7px 8px;border-bottom:1px solid #D6DCE5;text-align:right;">+${Number(a.credits_added || 0)}</td>
                     <td style="padding:7px 8px;border-bottom:1px solid #D6DCE5;text-align:right;">${formatEur(Number(a.price_eur_net || 0))} €</td>
                   </tr>`
                 )
                 .join('')}
             </tbody>
           </table>`
        : '';
  
    const entryRowsHtml =
      entries.length > 0
        ? entries
            .map(
              (e, idx) => `<tr>
                <td style="padding:6px 8px;border-bottom:1px solid #D6DCE5;color:#475569;">${idx + 1}</td>
                <td style="padding:6px 8px;border-bottom:1px solid #D6DCE5;white-space:nowrap;">${escapeHtml(formatDateTimeDe(e.created_at))}</td>
                <td style="padding:6px 8px;border-bottom:1px solid #D6DCE5;">
                  <strong>${escapeHtml(e.action_label_de || e.module || 'KI-Vorgang')}</strong>
                  <div style="font-size:11px;color:#475569;">${escapeHtml(formatOrganLabel(e.organ))}${e.akte_label ? ` · ${escapeHtml(e.akte_label)}` : ''}</div>
                </td>
                <td style="padding:6px 8px;border-bottom:1px solid #D6DCE5;">${escapeHtml(formatMetricLabel(e.quota_metric))}</td>
                <td style="padding:6px 8px;border-bottom:1px solid #D6DCE5;text-align:right;font-weight:700;color:${e.is_rollback ? '#0F3D6E' : '#121722'};">${escapeHtml(formatSignedUnits(e))}</td>
                <td style="padding:6px 8px;border-bottom:1px solid #D6DCE5;font-size:11.5px;color:#475569;">${escapeHtml(formatBillingNote(e))}</td>
              </tr>`
            )
            .join('')
        : `<tr><td colspan="6" style="padding:14px 8px;color:#475569;text-align:center;">Im Abrechnungszeitraum ${escapeHtml(period)} wurden keine KI-Einzelvorgänge protokolliert.</td></tr>`;
  
    const issueDateDe = docMeta.rechnungs_datum
      ? new Date(docMeta.rechnungs_datum).toLocaleDateString('de-DE')
      : new Date().toLocaleDateString('de-DE');
  
    win.document.write(`<!doctype html>
  <html lang="de">
  <head>
    <meta charset="utf-8" />
    <title>Einzelnachweis ${escapeHtml(invNr)} (${escapeHtml(period)})</title>
    <style>
      @media print {
        .no-print { display: none !important; }
        body { padding: 18px !important; background: #FFFFFF !important; }
      }
    </style>
  </head>
  <body style="font-family:system-ui,-apple-system,sans-serif;padding:36px;color:#121722;background:#FDFCF9;max-width:860px;margin:0 auto;">
    <div class="no-print" style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:16px;">
      <button type="button" onclick="window.print()" style="padding:8px 14px;border-radius:8px;border:1px solid #0F3D6E;background:#0F3D6E;color:#FDFCF9;font-weight:700;cursor:pointer;">
        Als PDF drucken / speichern
      </button>
    </div>
  
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0F3D6E;padding-bottom:14px;margin-bottom:20px;gap:16px;">
      <div>
        <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#475569;">
          Anlage zur ZUGFeRD-Rechnung (keine eigenständige Rechnung)
        </div>
        <h1 style="margin:4px 0 0 0;font-size:20px;color:#0F3D6E;">
          Einzelnachweis-Beilage zu ${escapeHtml(invNr)}
        </h1>
        <div style="font-size:12px;color:#475569;margin-top:4px;">
          ${escapeHtml(docMeta.seller_name)}
        </div>
      </div>
      <div style="text-align:right;font-size:12.5px;line-height:1.5;">
        Abrechnungszeitraum: <strong>${escapeHtml(period)}</strong><br/>
        Rechnungsdatum: <strong>${escapeHtml(issueDateDe)}</strong><br/>
        Erstellt am: <strong>${new Date().toLocaleDateString('de-DE')}</strong>
      </div>
    </div>
  
    <div style="background:#F4F3EE;border:1px solid #D6DCE5;border-radius:8px;padding:12px 14px;margin-bottom:20px;font-size:13px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <div>
        <strong>Mandant / Kunde:</strong> ${escapeHtml(customerName)}
        ${customerNo ? `<span style="color:#475569;margin-left:6px;">[${escapeHtml(customerNo)}]</span>` : ''}
      </div>
      <div style="color:#475569;">
        Vorgänge gesamt: <strong style="color:#121722;">${Number(summary.total_events || 0)}</strong> ·
        Belastete Einheiten (netto): <strong style="color:#0F3D6E;">${Number(summary.total_units_charged || 0)}</strong>
        ${Number(summary.rollback_events || 0) > 0 ? ` · Rollbacks/Gutschriften: <strong>${Number(summary.rollback_events)}</strong>` : ''}
        ${Number(summary.byok_events || 0) > 0 ? ` · BYOK: <strong>${Number(summary.byok_events)}</strong>` : ''}
      </div>
    </div>
  
    <h2 style="font-size:14px;color:#0F3D6E;margin:0 0 8px 0;">Zusammenfassung nach Kontingent-Art</h2>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:18px;">
      <thead>
        <tr style="background:#EBF4FC;color:#0F3D6E;text-align:left;">
          <th style="padding:7px 8px;">Kontingent-Art</th>
          <th style="padding:7px 8px;text-align:right;">Anzahl Vorgänge</th>
          <th style="padding:7px 8px;text-align:right;">Belastete Einheiten (netto)</th>
        </tr>
      </thead>
      <tbody>${metricRowsHtml}</tbody>
    </table>
  
    ${addonsSectionHtml}
  
    <h2 style="font-size:14px;color:#0F3D6E;margin:20px 0 8px 0;">Chronologischer Einzelnachweis (${entries.length} Einträge)</h2>
    <table style="width:100%;border-collapse:collapse;font-size:12px;">
      <thead>
        <tr style="background:#EBF4FC;color:#0F3D6E;text-align:left;">
          <th style="padding:6px 8px;">Nr.</th>
          <th style="padding:6px 8px;">Zeitpunkt</th>
          <th style="padding:6px 8px;">Aktion / Vorgang</th>
          <th style="padding:6px 8px;">Kontingent</th>
          <th style="padding:6px 8px;text-align:right;">Einheiten</th>
          <th style="padding:6px 8px;">Vermerk</th>
        </tr>
      </thead>
      <tbody>${entryRowsHtml}</tbody>
    </table>
  
    <p style="margin-top:22px;font-size:11px;color:#475569;border-top:1px solid #D6DCE5;padding-top:10px;">
      Datenschutz-Hinweis: Dieser Einzelnachweis enthält ausschließlich abrechnungsrelevante Nutzungs-Metadaten (Zeitpunkt, Modul, Akten-Kurzbezeichnung, Kontingent-Einheiten) und keinerlei Dokumenten- oder Gesprächsinhalte. Die EN-16931-ZUGFeRD-Rechnung bleibt hiervon unberührt.
    </p>
    <script>window.focus();</script>
  </body>
  </html>`);
    win.document.close();
    return true;
  }
  