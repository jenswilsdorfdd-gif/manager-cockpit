// src/lib/affiliateCreditNoteExport.ts
// ZUGFeRD EN16931 XML (TypeCode 389 – Gutschrift nach § 14 Abs. 2 S. 2 UStG),
// druckfertige A4-Gutschrifts-PDF-Ansicht und Excel-DE-CSV für SONAR Stufe 4.7

export interface AffiliatePartnerSnapshot {
    display_name?: string;
    contact_name?: string | null;
    email?: string;
    address_line?: string | null;
    postal_code?: string | null;
    city?: string | null;
    country_code?: string;
    iban?: string | null;
    bic?: string | null;
    account_holder?: string | null;
    tax_id?: string | null;
    is_small_business_19_ustg?: boolean;
  }
  
  export interface AffiliateCreditNoteLineItem {
    commission_id?: string;
    customer_name?: string;
    source_invoice_number?: string | null;
    commission_type?: string;
    net_base_eur: number;
    rate_pct: number;
    commission_net_eur: number;
    eligible_at?: string | null;
  }
  
  export interface AffiliateCreditNoteRecord {
    id: string;
    workspace_id: string;
    partner_id: string;
    credit_note_number: string;
    zugferd_type_code: string;
    issue_date: string;
    due_date: string;
    period_label: string;
    partner_snapshot: AffiliatePartnerSnapshot;
    line_items: AffiliateCreditNoteLineItem[];
    net_amount_eur: number;
    tax_rate_pct: number;
    tax_amount_eur: number;
    gross_amount_eur: number;
    currency: string;
    status: 'issued' | 'paid' | 'cancelled';
    paid_at?: string | null;
    gobd_locked_at?: string | null;
    notes?: string | null;
    partner_name?: string;
    partner_ref_code?: string;
    partner_email?: string;
  }
  
  export interface CreditNoteIssuerProfile {
    companyName: string;
    addressLine: string;
    postalCode: string;
    city: string;
    countryCode: string;
    email: string;
    phone?: string;
    taxId?: string;
  }
  
  // Standard-Aussteller im Außenverhältnis (SONAR HQ)
  export const DEFAULT_CREDIT_NOTE_ISSUER: CreditNoteIssuerProfile = {
    companyName: 'Unternehmensberatung Nicolas Luca Afritsch (SONAR Hub)',
    addressLine: 'Hauptstraße 42',
    postalCode: '23843',
    city: 'Bad Oldesloe',
    countryCode: 'DE',
    email: 'mail@agenturbooster.de',
    phone: '+49 176 81559491',
    taxId: '',
  };
  
  const COMMISSION_TYPE_LABELS: Record<string, string> = {
    setup: 'Setup-Provision (5 % Standard)',
    monthly_recurring: 'Laufende Lizenz-Provision',
    addon: 'Zusatzpaket-Provision',
    bafa_referral: 'Förder-Empfehlungsprovision',
    manual_bonus: 'Sonderprovision / Bonus',
  };
  
  export function getCommissionTypeLabel(type?: string): string {
    if (!type) return 'Empfehlungsprovision';
    return COMMISSION_TYPE_LABELS[type] || type;
  }
  
  function escapeXml(value: unknown): string {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
  
  function escapeHtml(value: unknown): string {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  
  function toIsoCompactDate(dateStr?: string | null): string {
    if (!dateStr) {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      return `${y}${m}${d}`;
    }
    const clean = String(dateStr).slice(0, 10).replace(/-/g, '');
    return /^\d{8}$/.test(clean) ? clean : '20261218';
  }
  
  function formatDateDe(dateStr?: string | null): string {
    if (!dateStr) return '–';
    const raw = String(dateStr).slice(0, 10);
    const parts = raw.split('-');
    if (parts.length !== 3) return raw;
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  
  function formatEurDe(amount: number): string {
    return Number(amount || 0).toLocaleString('de-DE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  
  function formatXmlAmount(amount: number): string {
    return Number(amount || 0).toFixed(2);
  }
  
  function triggerBlobDownload(content: string, mimeType: string, filename: string): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  
  // Erzeugt normkonformes ZUGFeRD / Factur-X EN16931 CII XML mit TypeCode 389 (Gutschrift)
  // Hinweis: Bei einer Gutschrift nach § 14 Abs. 2 S. 2 UStG ist der Empfehler SellerTradeParty
  // (Leistungserbringer) und SONAR BuyerTradeParty (Leistungsempfänger & Gutschriftsaussteller).
  export function buildAffiliateCreditNoteZugferdXml(
    cn: AffiliateCreditNoteRecord,
    issuer: CreditNoteIssuerProfile = DEFAULT_CREDIT_NOTE_ISSUER
  ): string {
    const snap = cn.partner_snapshot || {};
    const partnerName = snap.display_name || cn.partner_name || 'Affiliate-Partner';
    const isSmallBiz = Boolean(snap.is_small_business_19_ustg) || Number(cn.tax_rate_pct) === 0;
    const taxCatCode = isSmallBiz ? 'E' : 'S';
    const taxRate = isSmallBiz ? 0 : Number(cn.tax_rate_pct || 19);
    const taxIdRaw = (snap.tax_id || '').trim();
    const isVatId = /^[A-Z]{2}[A-Z0-9]{6,15}$/i.test(taxIdRaw.replace(/\s+/g, ''));
    const taxSchemeId = isVatId ? 'VA' : 'FC';
    const currency = cn.currency || 'EUR';
    const items = Array.isArray(cn.line_items) ? cn.line_items : [];
  
    const lineXml = items
      .map((item, idx) => {
        const desc = `${getCommissionTypeLabel(item.commission_type)} – Kunde: ${
          item.customer_name || 'SONAR Kunde'
        }${item.source_invoice_number ? ` (Bezug: ${item.source_invoice_number})` : ''} | Basis: ${formatEurDe(
          item.net_base_eur
        )} EUR x ${Number(item.rate_pct || 0).toFixed(2)} %`;
        const lineNet = formatXmlAmount(item.commission_net_eur);
        return `    <ram:IncludedSupplyChainTradeLineItem>
        <ram:AssociatedDocumentLineDocument>
          <ram:LineID>${idx + 1}</ram:LineID>
        </ram:AssociatedDocumentLineDocument>
        <ram:SpecifiedTradeProduct>
          <ram:Name>${escapeXml(desc)}</ram:Name>
        </ram:SpecifiedTradeProduct>
        <ram:SpecifiedLineTradeAgreement>
          <ram:NetPriceProductTradePrice>
            <ram:ChargeAmount>${lineNet}</ram:ChargeAmount>
          </ram:NetPriceProductTradePrice>
        </ram:SpecifiedLineTradeAgreement>
        <ram:SpecifiedLineTradeDelivery>
          <ram:BilledQuantity unitCode="C62">1.00</ram:BilledQuantity>
        </ram:SpecifiedLineTradeDelivery>
        <ram:SpecifiedLineTradeSettlement>
          <ram:ApplicableTradeTax>
            <ram:TypeCode>VAT</ram:TypeCode>
            <ram:CategoryCode>${taxCatCode}</ram:CategoryCode>
            <ram:RateApplicablePercent>${formatXmlAmount(taxRate)}</ram:RateApplicablePercent>
          </ram:ApplicableTradeTax>
          <ram:SpecifiedTradeSettlementLineMonetarySummation>
            <ram:LineTotalAmount>${lineNet}</ram:LineTotalAmount>
          </ram:SpecifiedTradeSettlementLineMonetarySummation>
        </ram:SpecifiedLineTradeSettlement>
      </ram:IncludedSupplyChainTradeLineItem>`;
      })
      .join('\n');
  
    const exemptionNote = isSmallBiz
      ? 'Kein Ausweis von Umsatzsteuer gemäß § 19 UStG (Kleinunternehmerregelung).'
      : `Provisions-Gutschrift gemäß § 14 Abs. 2 S. 2 UStG für Abrechnungszeitraum ${cn.period_label}.`;
  
    return `<?xml version="1.0" encoding="UTF-8"?>
  <rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
    xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
    xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
    <rsm:ExchangedDocumentContext>
      <ram:GuidelineSpecifiedDocumentContextParameter>
        <ram:ID>urn:cen.eu:en16931:2017#conformant#urn:factur-x.eu:1p0:extended</ram:ID>
      </ram:GuidelineSpecifiedDocumentContextParameter>
    </rsm:ExchangedDocumentContext>
    <rsm:ExchangedDocument>
      <ram:ID>${escapeXml(cn.credit_note_number)}</ram:ID>
      <ram:TypeCode>${escapeXml(cn.zugferd_type_code || '389')}</ram:TypeCode>
      <ram:IssueDateTime>
        <udt:DateTimeString format="102">${toIsoCompactDate(cn.issue_date)}</udt:DateTimeString>
      </ram:IssueDateTime>
      <ram:IncludedNote>
        <ram:Content>GUTSCHRIFT gemäß § 14 Abs. 2 S. 2 UStG (Affiliate-Provisionen ${escapeXml(cn.period_label)})</ram:Content>
      </ram:IncludedNote>
      <ram:IncludedNote>
        <ram:Content>${escapeXml(exemptionNote)}</ram:Content>
      </ram:IncludedNote>
    </rsm:ExchangedDocument>
    <rsm:SupplyChainTradeTransaction>
  ${lineXml}
      <ram:ApplicableHeaderTradeAgreement>
        <ram:SellerTradeParty>
          <ram:Name>${escapeXml(partnerName)}</ram:Name>
          <ram:PostalTradeAddress>
            <ram:PostcodeCode>${escapeXml(snap.postal_code || '')}</ram:PostcodeCode>
            <ram:LineOne>${escapeXml(snap.address_line || '')}</ram:LineOne>
            <ram:CityName>${escapeXml(snap.city || '')}</ram:CityName>
            <ram:CountryID>${escapeXml(snap.country_code || 'DE')}</ram:CountryID>
          </ram:PostalTradeAddress>
          ${
            taxIdRaw
              ? `<ram:SpecifiedTaxRegistration>
            <ram:ID schemeID="${taxSchemeId}">${escapeXml(taxIdRaw)}</ram:ID>
          </ram:SpecifiedTaxRegistration>`
              : ''
          }
        </ram:SellerTradeParty>
        <ram:BuyerTradeParty>
          <ram:Name>${escapeXml(issuer.companyName)}</ram:Name>
          <ram:PostalTradeAddress>
            <ram:PostcodeCode>${escapeXml(issuer.postalCode)}</ram:PostcodeCode>
            <ram:LineOne>${escapeXml(issuer.addressLine)}</ram:LineOne>
            <ram:CityName>${escapeXml(issuer.city)}</ram:CityName>
            <ram:CountryID>${escapeXml(issuer.countryCode || 'DE')}</ram:CountryID>
          </ram:PostalTradeAddress>
          ${
            issuer.taxId
              ? `<ram:SpecifiedTaxRegistration>
            <ram:ID schemeID="FC">${escapeXml(issuer.taxId)}</ram:ID>
          </ram:SpecifiedTaxRegistration>`
              : ''
          }
        </ram:BuyerTradeParty>
      </ram:ApplicableHeaderTradeAgreement>
      <ram:ApplicableHeaderTradeDelivery>
        <ram:ActualDeliverySupplyChainEvent>
          <ram:OccurrenceDateTime>
            <udt:DateTimeString format="102">${toIsoCompactDate(cn.issue_date)}</udt:DateTimeString>
          </ram:OccurrenceDateTime>
        </ram:ActualDeliverySupplyChainEvent>
      </ram:ApplicableHeaderTradeDelivery>
      <ram:ApplicableHeaderTradeSettlement>
        <ram:PaymentReference>${escapeXml(cn.credit_note_number)}</ram:PaymentReference>
        <ram:InvoiceCurrencyCode>${escapeXml(currency)}</ram:InvoiceCurrencyCode>
        <ram:SpecifiedTradeSettlementPaymentMeans>
          <ram:TypeCode>58</ram:TypeCode>
          <ram:PayeePartyCreditorFinancialAccount>
            <ram:IBANID>${escapeXml(snap.iban || '')}</ram:IBANID>
            <ram:AccountName>${escapeXml(snap.account_holder || partnerName)}</ram:AccountName>
          </ram:PayeePartyCreditorFinancialAccount>
          ${
            snap.bic
              ? `<ram:PayeeSpecifiedCreditorFinancialInstitution>
            <ram:BICID>${escapeXml(snap.bic)}</ram:BICID>
          </ram:PayeeSpecifiedCreditorFinancialInstitution>`
              : ''
          }
        </ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:ApplicableTradeTax>
          <ram:CalculatedAmount>${formatXmlAmount(cn.tax_amount_eur)}</ram:CalculatedAmount>
          <ram:TypeCode>VAT</ram:TypeCode>
          ${isSmallBiz ? '<ram:ExemptionReason>Kleinunternehmer gemäß § 19 UStG</ram:ExemptionReason>' : ''}
          <ram:BasisAmount>${formatXmlAmount(cn.net_amount_eur)}</ram:BasisAmount>
          <ram:CategoryCode>${taxCatCode}</ram:CategoryCode>
          <ram:RateApplicablePercent>${formatXmlAmount(taxRate)}</ram:RateApplicablePercent>
        </ram:ApplicableTradeTax>
        <ram:SpecifiedTradePaymentTerms>
          <ram:Description>Auszahlung per SEPA-Überweisung bis ${formatDateDe(cn.due_date)}</ram:Description>
          <ram:DueDateDateTime>
            <udt:DateTimeString format="102">${toIsoCompactDate(cn.due_date)}</udt:DateTimeString>
          </ram:DueDateDateTime>
        </ram:SpecifiedTradePaymentTerms>
        <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
          <ram:LineTotalAmount>${formatXmlAmount(cn.net_amount_eur)}</ram:LineTotalAmount>
          <ram:TaxBasisTotalAmount>${formatXmlAmount(cn.net_amount_eur)}</ram:TaxBasisTotalAmount>
          <ram:TaxTotalAmount currencyID="${escapeXml(currency)}">${formatXmlAmount(cn.tax_amount_eur)}</ram:TaxTotalAmount>
          <ram:GrandTotalAmount>${formatXmlAmount(cn.gross_amount_eur)}</ram:GrandTotalAmount>
          <ram:DuePayableAmount>${formatXmlAmount(cn.gross_amount_eur)}</ram:DuePayableAmount>
        </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
      </ram:ApplicableHeaderTradeSettlement>
    </rsm:SupplyChainTradeTransaction>
  </rsm:CrossIndustryInvoice>`;
  }
  
  export function downloadAffiliateCreditNoteXml(
    cn: AffiliateCreditNoteRecord,
    issuer: CreditNoteIssuerProfile = DEFAULT_CREDIT_NOTE_ISSUER
  ): void {
    const xml = buildAffiliateCreditNoteZugferdXml(cn, issuer);
    const safeNum = (cn.credit_note_number || 'Gutschrift').replace(/[^a-zA-Z0-9_-]/g, '_');
    triggerBlobDownload(xml, 'application/xml;charset=utf-8', `ZUGFeRD_389_${safeNum}.xml`);
  }
  
  export function downloadAffiliateCreditNotesCsv(creditNotes: AffiliateCreditNoteRecord[]): void {
    const header = [
      'Gutschriftsnummer',
      'Typ',
      'Zeitraum',
      'Ausstellungsdatum',
      'Faellig_am',
      'Partner',
      'Ref_Code',
      'Steuernummer_UStID',
      'Kleinunternehmer_19_UStG',
      'IBAN',
      'BIC',
      'Netto_EUR',
      'USt_Satz_Prozent',
      'USt_EUR',
      'Brutto_EUR',
      'Status',
      'Ausgezahlt_am',
    ];
  
    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };
  
    const rows = creditNotes.map((cn) => {
      const snap = cn.partner_snapshot || {};
      return [
        cn.credit_note_number,
        `ZUGFeRD ${cn.zugferd_type_code || '389'}`,
        cn.period_label,
        formatDateDe(cn.issue_date),
        formatDateDe(cn.due_date),
        snap.display_name || cn.partner_name || '',
        cn.partner_ref_code || '',
        snap.tax_id || '',
        snap.is_small_business_19_ustg ? 'Ja' : 'Nein',
        snap.iban || '',
        snap.bic || '',
        formatEurDe(cn.net_amount_eur),
        formatEurDe(cn.tax_rate_pct),
        formatEurDe(cn.tax_amount_eur),
        formatEurDe(cn.gross_amount_eur),
        cn.status === 'paid' ? 'Ausgezahlt' : cn.status === 'cancelled' ? 'Storniert' : 'Erstellt',
        cn.paid_at ? formatDateDe(cn.paid_at) : '',
      ]
        .map(escapeCsv)
        .join(';');
    });
  
    const csv = '\uFEFF' + [header.map(escapeCsv).join(';'), ...rows].join('\r\n');
    const today = new Date().toISOString().slice(0, 10);
    triggerBlobDownload(csv, 'text/csv;charset=utf-8', `SONAR_Affiliate_Gutschriften_${today}.csv`);
  }
  
  // Öffnet ein sauberes A4-Druckfenster zum Speichern als PDF (analog SONAR-Buchhaltungsdruck)
  export function openAffiliateCreditNotePrintView(
    cn: AffiliateCreditNoteRecord,
    issuer: CreditNoteIssuerProfile = DEFAULT_CREDIT_NOTE_ISSUER
  ): boolean {
    if (typeof window === 'undefined') return false;
    const popup = window.open('', '_blank', 'width=940,height=1020');
    if (!popup) return false;
  
    const snap = cn.partner_snapshot || {};
    const partnerName = snap.display_name || cn.partner_name || 'Affiliate-Partner';
    const isSmallBiz = Boolean(snap.is_small_business_19_ustg) || Number(cn.tax_rate_pct) === 0;
    const items = Array.isArray(cn.line_items) ? cn.line_items : [];
  
    const rowsHtml = items
      .map(
        (item, idx) => `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td>
            <strong>${escapeHtml(getCommissionTypeLabel(item.commission_type))}</strong><br/>
            <span style="color:#475569;font-size:11px;">Kunde: ${escapeHtml(
              item.customer_name || 'SONAR Kunde'
            )}${
              item.source_invoice_number
                ? ` · Kundenrechnung: ${escapeHtml(item.source_invoice_number)}`
                : ''
            }</span>
          </td>
          <td style="text-align:right;">${formatEurDe(item.net_base_eur)} €</td>
          <td style="text-align:right;">${Number(item.rate_pct || 0).toFixed(2)} %</td>
          <td style="text-align:right;font-weight:700;">${formatEurDe(item.commission_net_eur)} €</td>
        </tr>`
      )
      .join('');
  
    const html = `<!DOCTYPE html>
  <html lang="de">
  <head>
    <meta charset="utf-8" />
    <title>Gutschrift ${escapeHtml(cn.credit_note_number)}</title>
    <style>
      @page { size: A4 portrait; margin: 16mm 16mm 18mm 16mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #121722;
        background: #FFFFFF;
        font-size: 12.5px;
        line-height: 1.48;
      }
      .toolbar {
        display: flex; justify-content: flex-end; gap: 8px;
        padding: 10px 16px; background: #F4F3EE; border-bottom: 1px solid #D6DCE5;
      }
      .toolbar button {
        padding: 7px 14px; border-radius: 6px; border: 1px solid #0F3D6E;
        background: #0F3D6E; color: #FFFFFF; font-weight: 600; cursor: pointer; font-size: 12px;
      }
      .page { max-width: 794px; margin: 0 auto; padding: 24px 28px; }
      .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F3D6E; padding-bottom: 14px; margin-bottom: 18px; }
      .brand { font-size: 18px; font-weight: 700; color: #0F3D6E; letter-spacing: 0.02em; }
      .doc-badge { font-size: 11px; font-weight: 700; color: #C2410C; text-transform: uppercase; letter-spacing: 0.08em; }
      .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 18px; }
      .box { background: #FDFCF9; border: 1px solid #D6DCE5; border-radius: 8px; padding: 12px 14px; }
      .box-label { font-size: 10.5px; font-weight: 700; color: #0F3D6E; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 5px; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      th { background: #EBF4FC; color: #0F3D6E; text-align: left; padding: 8px 9px; font-size: 11.5px; border-bottom: 1.5px solid #0F3D6E; }
      td { padding: 8px 9px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
      .totals { width: 320px; margin-left: auto; margin-top: 14px; }
      .totals tr td { padding: 5px 8px; border-bottom: 1px solid #E2E8F0; }
      .totals .grand td { border-top: 2px solid #0F3D6E; border-bottom: 2px solid #0F3D6E; font-weight: 800; font-size: 14px; color: #0F3D6E; }
      .note { margin-top: 18px; padding: 11px 14px; background: #F4F3EE; border-left: 3px solid #0F3D6E; border-radius: 4px; font-size: 11.5px; }
      .foot { margin-top: 26px; padding-top: 10px; border-top: 1px solid #D6DCE5; font-size: 10.5px; color: #475569; display: flex; justify-content: space-between; }
      @media print { .toolbar { display: none !important; } .page { padding: 0; } }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <button type="button" onclick="window.print()">Als PDF drucken / speichern</button>
    </div>
    <div class="page">
      <div class="head">
        <div>
          <div class="brand">((o)) SONAR HUB</div>
          <div style="color:#475569;font-size:11.5px;margin-top:3px;">
            ${escapeHtml(issuer.companyName)}<br/>
            ${escapeHtml(issuer.addressLine)}, ${escapeHtml(issuer.postalCode)} ${escapeHtml(issuer.city)} · ${escapeHtml(issuer.email)}
          </div>
        </div>
        <div style="text-align:right;">
          <div class="doc-badge">Gutschrift gemäß § 14 Abs. 2 S. 2 UStG</div>
          <div style="font-size:18px;font-weight:800;color:#121722;margin-top:2px;">${escapeHtml(cn.credit_note_number)}</div>
          <div style="font-size:11.5px;color:#475569;">ZUGFeRD EN16931 · TypeCode ${escapeHtml(cn.zugferd_type_code || '389')}</div>
        </div>
      </div>
  
      <div class="grid2">
        <div class="box">
          <div class="box-label">Gutschriftsempfänger (Leistungserbringer)</div>
          <strong>${escapeHtml(partnerName)}</strong><br/>
          ${snap.contact_name ? `${escapeHtml(snap.contact_name)}<br/>` : ''}
          ${snap.address_line ? `${escapeHtml(snap.address_line)}<br/>` : ''}
          ${snap.postal_code || snap.city ? `${escapeHtml(snap.postal_code || '')} ${escapeHtml(snap.city || '')}<br/>` : ''}
          E-Mail: ${escapeHtml(snap.email || cn.partner_email || '–')}<br/>
          Steuer-Nr. / USt-IdNr.: <strong>${escapeHtml(snap.tax_id || '–')}</strong>
        </div>
        <div class="box">
          <div class="box-label">Abrechnungs- &amp; Auszahlungsdaten</div>
          Ausstellungsdatum: <strong>${formatDateDe(cn.issue_date)}</strong><br/>
          Abrechnungszeitraum: <strong>${escapeHtml(cn.period_label)}</strong><br/>
          Auszahlung bis: <strong>${formatDateDe(cn.due_date)}</strong><br/>
          Kontoinhaber: ${escapeHtml(snap.account_holder || partnerName)}<br/>
          IBAN: <strong>${escapeHtml(snap.iban || '–')}</strong>${snap.bic ? ` · BIC: ${escapeHtml(snap.bic)}` : ''}
        </div>
      </div>
  
      <table>
        <thead>
          <tr>
            <th style="width:42px;text-align:center;">Pos.</th>
            <th>Provisionsleistung &amp; Kundenbezug</th>
            <th style="width:115px;text-align:right;">Basis (Netto)</th>
            <th style="width:82px;text-align:right;">Satz</th>
            <th style="width:115px;text-align:right;">Provision</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
  
      <table class="totals">
        <tr>
          <td>Summe Netto</td>
          <td style="text-align:right;">${formatEurDe(cn.net_amount_eur)} €</td>
        </tr>
        <tr>
          <td>${isSmallBiz ? 'Umsatzsteuer (0 % · § 19 UStG)' : `Umsatzsteuer (${Number(cn.tax_rate_pct || 19).toFixed(0)} %)`}</td>
          <td style="text-align:right;">${formatEurDe(cn.tax_amount_eur)} €</td>
        </tr>
        <tr class="grand">
          <td>Auszahlungsbetrag (Brutto)</td>
          <td style="text-align:right;">${formatEurDe(cn.gross_amount_eur)} €</td>
        </tr>
      </table>
  
      <div class="note">
        <strong>Steuerlicher &amp; rechtlicher Hinweis:</strong>
        ${
          isSmallBiz
            ? 'Gemäß Angaben des Gutschriftsempfängers erfolgt kein Ausweis von Umsatzsteuer nach § 19 UStG (Kleinunternehmerregelung).'
            : 'Die ausgewiesene Umsatzsteuer ist vom Gutschriftsempfänger abzuführen.'
        }
        Der Auszahlungsbetrag wird per SEPA-Überweisung auf die oben genannte Bankverbindung überwiesen. Widersprüche gegen diese Gutschrift sind unverzüglich schriftlich mitzuteilen.
      </div>
  
      <div class="foot">
        <span>GoBD-Dokument: ${escapeHtml(cn.credit_note_number)}</span>
        <span>Erstellt über SONAR Manager Cockpit · ${formatDateDe(cn.issue_date)}</span>
      </div>
    </div>
  </body>
  </html>`;
  
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    return true;
  }
  