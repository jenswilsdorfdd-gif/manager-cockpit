// src/components/FinanceAndBillingCenter.tsx
// SONAR Buchhaltung, Angebote, ZUGFeRD-Rechnungen & Prüfbelege im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

import { useState, useEffect, useCallback, useMemo, type FormEvent } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';
import {
  downloadUsageStatementCsv,
  openUsageStatementPrintView,
  type BillingUsageStatement,
} from '../lib/usageStatementExport';

export interface BillingLineItem {
  id: string;
  bezeichnung: string;
  details: string;
  menge: number;
  einzelpreis: number;
}

export interface SonarBillingDocument {
  id: string;
  workspace_id: string;
  actor_id: string | null;
  actor_email: string | null;
  source_organ: string;
  source_vorgang_id: string | null;
  source_firma_id: string | null;
  customer_user_id?: string | null;
  doc_category: string;
  rechnungs_typ: string;
  rechnungs_art: string;
  rechnungs_nummer: string;
  rechnungs_datum: string;
  faellig_am: string | null;
  leistungszeitraum: string | null;
  kunden_nummer: string | null;
  kunde_name: string;
  kunde_adresse: string | null;
  kunde_ust_id: string | null;
  netto_betrag: number;
  steuer_satz: number;
  steuer_betrag: number;
  brutto_betrag: number;
  zahlbetrag: number;
  waehrung: string;
  positionen: BillingLineItem[];
  dokument_url: string | null;
  zahlungs_status: string;
  bezahlt_am: string | null;
  notizen: string | null;
  dauerauftrag_referenz?: string | null;
  billing_period_key?: string | null;
  gobd_locked_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ManagementTransaction {
  id: string;
  workspace_id: string;
  actor_id: string | null;
  actor_email: string | null;
  amount: number;
  currency: string | null;
  category: string;
  description: string | null;
  direction: 'income' | 'expense';
  status: 'open' | 'paid' | 'pending_invoice' | 'cancelled';
  review_status?: 'pending_review' | 'approved' | 'rejected' | null;
  rejection_reason?: string | null;
  reviewed_by_email?: string | null;
  booking_date: string;
  reference_code: string | null;
  source_organ: string | null;
  source_ref_id?: string | null;
  bank_tx_hash?: string | null;
  document_url: string | null;
  created_at: string | null;
}

interface WorkspaceBillingProfile {
  workspace_id: string;
  seller_name: string;
  seller_street: string | null;
  seller_zip: string | null;
  seller_city: string | null;
  seller_country: string;
  seller_ust_id: string | null;
  seller_steuernummer: string | null;
  seller_email: string | null;
  bank_account_holder: string | null;
  bank_iban: string | null;
  bank_bic: string | null;
  bank_name: string | null;
  default_payment_days: number;
  footer_note: string | null;
}

interface BankCsvCandidate {
  rowKey: string;
  bookingDate: string;
  amount: number;
  purposeText: string;
  bankTxHash: string;
  matchedDoc: SonarBillingDocument | null;
  matchType: 'exact_ref' | 'amount_fuzzy' | 'none';
}

const TX_CATEGORIES = [
  'SaaS-Umsatz (Cockpit)',
  'SaaS-Umsatz (Fördercockpit)',
  'Zusatzpakete (Addons)',
  'Förderberatung',
  'Individual-Setup & Beratung',
  'EpicStay / Partner',
  'KI-API & Cloud-Infrastruktur',
  'Marketing & Vertrieb',
  'Fremdleistungen / Freelancer',
  'Steuern, Recht & Gebühren',
  'Sonstiges',
];

const ORGAN_LABELS: Record<string, string> = {
  managercockpit: 'Managercockpit',
  foerdercockpit: 'Fördercockpit-Brücke',
  cockpit: 'SONAR Cockpit',
  sonar_cockpit: 'SONAR Cockpit (Posteingang)',
  epicstay: 'EpicStay',
  radar: 'SONAR Radar',
};

const finStyles = `
  .fb-wrap { padding: 1.75rem; background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); border-top: 4px solid var(--mgmt-blue, #0F3D6E); border-radius: 14px; min-height: 74vh; color: var(--mgmt-text, #121722); box-shadow: var(--mgmt-shadow, 0 2px 10px rgba(18,23,34,0.06)); }
  .fb-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.8rem; }
  .fb-tabs { display: flex; gap: 0.5rem; flex-wrap: wrap; margin: 1.2rem 0; border-bottom: 1px solid var(--mgmt-border, #D6DCE5); padding-bottom: 0.85rem; align-items: center; }
  .fb-tab { padding: 0.52rem 1rem; border-radius: 8px; font-weight: 700; font-size: 0.84rem; cursor: pointer; background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-muted, #475569); border: 1px solid var(--mgmt-border, #D6DCE5); transition: all 0.16s ease; }
  .fb-tab:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .fb-tab-active { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); }
  .fb-tab-active:hover { background: #0B2E54; color: #FDFCF9; border-color: #0B2E54; }
  .fb-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 0.85rem; margin-bottom: 1.25rem; }
  .fb-kpi { padding: 0.95rem 1.05rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .fb-kpi-alert { border-color: rgba(194,65,12,0.4); background: var(--mgmt-orange-soft, #FFF7ED); }
  .fb-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.8rem; }
  .fb-in { width: 100%; padding: 0.58rem 0.8rem; border-radius: 8px; background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); font-size: 0.86rem; box-sizing: border-box; }
  .fb-lbl { display: block; font-size: 0.75rem; color: var(--mgmt-muted, #475569); margin-bottom: 0.25rem; font-weight: 600; }
  .fb-btn { padding: 0.52rem 0.92rem; border-radius: 8px; font-weight: 600; font-size: 0.84rem; cursor: pointer; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease; }
  .fb-btn:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .fb-btn-pri { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .fb-btn-pri:hover { background: #0B2E54; border-color: #0B2E54; color: #FDFCF9; }
  .fb-chip { padding: 0.3rem 0.65rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer; background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); text-decoration: none; display: inline-flex; align-items: center; gap: 0.3rem; transition: all 0.14s ease; }
  .fb-chip:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .fb-chip-pri { background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .fb-chip-alert { color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.4); }
  .fb-chip-alert:hover { background: var(--mgmt-orange-soft, #FFF7ED); border-color: var(--mgmt-orange, #C2410C); color: var(--mgmt-orange, #C2410C); }
  .fb-panel { margin-bottom: 1.3rem; padding: 1.2rem 1.3rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); border-top: 3px solid var(--mgmt-blue, #0F3D6E); display: grid; gap: 0.85rem; }
  .fb-row { padding: 1.05rem 1.2rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); display: flex; flex-direction: column; gap: 0.55rem; }
  .fb-badge { padding: 0.16rem 0.55rem; border-radius: 6px; font-size: 0.74rem; font-weight: 700; background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .fb-badge-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.4); }
  .fb-in:focus-visible, .fb-btn:focus-visible, .fb-chip:focus-visible, .fb-tab:focus-visible { outline: 2px solid var(--mgmt-focus, #0F3D6E) !important; outline-offset: 2px !important; }
`;

function escapeXml(val: string | null | undefined): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatEur(val: number): string {
  return Number(val || 0).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function isoToCompactYmd(iso: string | null | undefined): string {
  const clean = String(iso || '').slice(0, 10).replace(/-/g, '');
  return clean.length === 8 ? clean : new Date().toISOString().slice(0, 10).replace(/-/g, '');
}

// Erzeugt den EPC QR-Code-Payload (Standard EPC069-12 v2) für bequeme Überweisung / Dauerauftrag ohne Stripe
function buildEpcGiroCodePayload(doc: SonarBillingDocument, profile: WorkspaceBillingProfile | null): string | null {
  const cleanIban = String(profile?.bank_iban || '').replace(/\s+/g, '').toUpperCase();
  if (!cleanIban || cleanIban.length < 15) return null;
  const bic = String(profile?.bank_bic || '').replace(/\s+/g, '').toUpperCase();
  const beneficiary = String(profile?.bank_account_holder || profile?.seller_name || 'SONAR HQ')
    .trim()
    .slice(0, 70);
  const amountNum = Number(doc.zahlbetrag ?? doc.brutto_betrag ?? 0);
  const amountStr = amountNum > 0 ? `EUR${amountNum.toFixed(2)}` : '';
  const remitRef = String(doc.dauerauftrag_referenz || doc.rechnungs_nummer || '')
    .trim()
    .slice(0, 140);

  return ['BCD', '002', '1', 'SCT', bic, beneficiary, cleanIban, amountStr, '', remitRef, ''].join('\n');
}

function buildZugferdEn16931Xml(
  doc: SonarBillingDocument,
  sellerName: string,
  profile: WorkspaceBillingProfile | null
): string {
  const issueYmd = isoToCompactYmd(doc.rechnungs_datum);
  const dueYmd = isoToCompactYmd(doc.faellig_am || doc.rechnungs_datum);
  const items =
    Array.isArray(doc.positionen) && doc.positionen.length > 0
      ? doc.positionen
      : [
          {
            id: '1',
            bezeichnung: doc.rechnungs_nummer,
            details: '',
            menge: 1,
            einzelpreis: Number(doc.netto_betrag),
          },
        ];

  const addrLines = String(doc.kunde_adresse || '').split('\n');
  const buyerStreet = addrLines[1] || addrLines[0] || '';
  const buyerCityRow = addrLines[2] || '';
  const buyerZip = buyerCityRow.replace(/[^0-9]/g, '').trim();
  const buyerCity = buyerCityRow.replace(/[0-9]/g, '').trim();
  const taxRate = Number(doc.steuer_satz ?? 19);
  const taxCat = taxRate > 0 ? 'S' : 'Z';
  const cleanIban = String(profile?.bank_iban || '').replace(/\s+/g, '').toUpperCase();
  const paymentRef = String(doc.dauerauftrag_referenz || doc.rechnungs_nummer || '').trim();

  const linesXml = items
    .map((it, idx) => {
      const lineTotal = (Number(it.menge || 1) * Number(it.einzelpreis || 0)).toFixed(2);
      return `
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>${idx + 1}</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct>
        <ram:Name>${escapeXml(it.bezeichnung)}</ram:Name>
        <ram:Description>${escapeXml(it.details)}</ram:Description>
      </ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement>
        <ram:NetPriceProductTradePrice><ram:ChargeAmount>${Number(it.einzelpreis || 0).toFixed(2)}</ram:ChargeAmount></ram:NetPriceProductTradePrice>
      </ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery>
        <ram:BilledQuantity unitCode="C62">${Number(it.menge || 1)}</ram:BilledQuantity>
      </ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax>
          <ram:TypeCode>VAT</ram:TypeCode>
          <ram:CategoryCode>${taxCat}</ram:CategoryCode>
          <ram:RateApplicablePercent>${taxRate.toFixed(2)}</ram:RateApplicablePercent>
        </ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>${lineTotal}</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>`;
    })
    .join('');

  const typeCode = doc.doc_category === 'gutschrift' ? '381' : '380';
  const settlementMeansXml = cleanIban
    ? `
      <ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:TypeCode>58</ram:TypeCode>
        <ram:PayeePartyCreditorFinancialAccount>
          <ram:IBANID>${escapeXml(cleanIban)}</ram:IBANID>
        </ram:PayeePartyCreditorFinancialAccount>
      </ram:SpecifiedTradeSettlementPaymentMeans>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>${escapeXml(doc.rechnungs_nummer)}</ram:ID>
    <ram:TypeCode>${typeCode}</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">${issueYmd}</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>${linesXml}
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty><ram:Name>${escapeXml(profile?.seller_name || sellerName)}</ram:Name></ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>${escapeXml(doc.kunde_name)}</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>${escapeXml(buyerZip)}</ram:PostcodeCode>
          <ram:LineOne>${escapeXml(buyerStreet)}</ram:LineOne>
          <ram:CityName>${escapeXml(buyerCity)}</ram:CityName>
          <ram:CountryID>DE</ram:CountryID>
        </ram:PostalTradeAddress>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery>
      <ram:ActualDeliverySupplyChainEvent>
        <ram:OccurrenceDateTime><udt:DateTimeString format="102">${issueYmd}</udt:DateTimeString></ram:OccurrenceDateTime>
      </ram:ActualDeliverySupplyChainEvent>
    </ram:ApplicableHeaderTradeDelivery>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:PaymentReference>${escapeXml(paymentRef)}</ram:PaymentReference>
      <ram:InvoiceCurrencyCode>${escapeXml(doc.waehrung || 'EUR')}</ram:InvoiceCurrencyCode>${settlementMeansXml}
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>${Number(doc.steuer_betrag).toFixed(2)}</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>${Number(doc.netto_betrag).toFixed(2)}</ram:BasisAmount>
        <ram:CategoryCode>${taxCat}</ram:CategoryCode>
        <ram:RateApplicablePercent>${taxRate.toFixed(2)}</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradePaymentTerms>
        <ram:DueDateDateTime><udt:DateTimeString format="102">${dueYmd}</udt:DateTimeString></ram:DueDateDateTime>
      </ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>${Number(doc.netto_betrag).toFixed(2)}</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>${Number(doc.netto_betrag).toFixed(2)}</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="${escapeXml(doc.waehrung || 'EUR')}">${Number(doc.steuer_betrag).toFixed(2)}</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>${Number(doc.brutto_betrag).toFixed(2)}</ram:GrandTotalAmount>
        <ram:DuePayableAmount>${Number(doc.zahlbetrag).toFixed(2)}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;
}

// Einfacher Hash & CSV-Parser für Kontoauszugs-Dateien (Dauerauftrag / Überweisung ohne Stripe)
async function sha256Hex(raw: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 0;
  for (let i = 0; i < raw.length; i++) h = (h * 31 + raw.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

function parseGermanOrIsoDate(raw: string): string {
  const s = String(raw || '').trim();
  const de = s.match(/^([0-3]?\d)\.([01]?\d)\.(202\d)/);
  if (de) return `${de[3]}-${de[2].padStart(2, '0')}-${de[1].padStart(2, '0')}`;
  const iso = s.match(/^(202\d-[01]\d-[0-3]\d)/);
  if (iso) return iso[1];
  return new Date().toISOString().slice(0, 10);
}

function parseEuroNumber(raw: string): number {
  const cleaned = String(raw || '')
    .replace(/[€EUR\s]/gi, '')
    .trim();
  if (!cleaned) return 0;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.')) || 0;
  }
  if (cleaned.includes(',')) {
    return Number(cleaned.replace(',', '.')) || 0;
  }
  return Number(cleaned) || 0;
}

function getErrMsg(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || fallback)
    : fallback;
}

export default function FinanceAndBillingCenter({ onDataChanged }: { onDataChanged?: () => void }) {
  const { activeWorkspaceId, activeWorkspace, isHqWorkspace, actorId, actorEmail, actorName } =
    useManagement();
  const wsId = activeWorkspaceId || HQ_WORKSPACE_ID;

  const [subTab, setSubTab] = useState<'billing' | 'ledger'>('billing');
  const [docs, setDocs] = useState<SonarBillingDocument[]>([]);
  const [txs, setTxs] = useState<ManagementTransaction[]>([]);
  const [billingProfile, setBillingProfile] = useState<WorkspaceBillingProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Filter Belege & Cashflow
  const [docCatFilter, setDocCatFilter] = useState('all');
  const [docPayFilter, setDocPayFilter] = useState('all');
  const [txDirFilter, setTxDirFilter] = useState('all');
  const [txStatusFilter, setTxStatusFilter] = useState('all');
  const [txReviewFilter, setTxReviewFilter] = useState<'all' | 'pending_review' | 'approved' | 'rejected'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Stufe 6.1c: Monatsrechnungslauf (Dauerauftrag ohne Stripe) & Bank-CSV-Abgleich
  const [billingPeriod, setBillingPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [runningMonthlyBilling, setRunningMonthlyBilling] = useState(false);
  // Stufe 4.8 Teil 3: Ladezustand für Einzelnachweis-Beilage (PDF / CSV)
  const [statementBusyDocId, setStatementBusyDocId] = useState<string | null>(null);
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [profileForm, setProfileForm] = useState({
    seller_name: '',
    seller_street: '',
    seller_zip: '',
    seller_city: '',
    seller_ust_id: '',
    seller_email: '',
    bank_account_holder: '',
    bank_iban: '',
    bank_bic: '',
    default_payment_days: 14,
  });
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvRawText, setCsvRawText] = useState('');
  const [csvCandidates, setCsvCandidates] = useState<BankCsvCandidate[]>([]);
  const [reconcilingCsv, setReconcilingCsv] = useState(false);

  // Stufe 4.1b: Inline-Bearbeitung von Prüfbelegen vor Übernahme oder Ablehnung
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [reviewAmountDraft, setReviewAmountDraft] = useState('');
  const [reviewCategoryDraft, setReviewCategoryDraft] = useState(TX_CATEGORIES[0]);
  const [reviewReasonDraft, setReviewReasonDraft] = useState('');
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);

  // Formular Beleg (Angebot / Rechnung)
  const [showDocForm, setShowDocForm] = useState(false);
  const [docCategory, setDocCategory] = useState<'rechnung' | 'angebot'>('rechnung');
  const [rechnungsArt, setRechnungsArt] = useState<'standard' | 'erstrechnung' | 'schlussrechnung'>('standard');
  const [rechnungsNummer, setRechnungsNummer] = useState('');
  const [rechnungsDatum, setRechnungsDatum] = useState(() => new Date().toISOString().slice(0, 10));
  const [faelligAm, setFaelligAm] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [leistungszeitraum, setLeistungszeitraum] = useState(() => new Date().toLocaleDateString('de-DE'));
  const [kundenNummer, setKundenNummer] = useState('');
  const [kundeName, setKundeName] = useState('');
  const [kundeAdresse, setKundeAdresse] = useState('');
  const [kundeUstId, setKundeUstId] = useState('');
  const [steuerSatz, setSteuerSatz] = useState<number>(19);
  const [docNotizen, setDocNotizen] = useState('');
  const [lineItems, setLineItems] = useState<BillingLineItem[]>([
    { id: '1', bezeichnung: '', details: '', menge: 1, einzelpreis: 0 },
  ]);

  // Formular Cashflow-Buchung (transactions)
  const [showTxForm, setShowTxForm] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [txDirection, setTxDirection] = useState<'income' | 'expense'>('income');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState(TX_CATEGORIES[0]);
  const [txStatus, setTxStatus] = useState<'open' | 'paid' | 'pending_invoice' | 'cancelled'>('paid');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [txRefCode, setTxRefCode] = useState('');
  const [txOrgan, setTxOrgan] = useState('managercockpit');
  const [txDocUrl, setTxDocUrl] = useState('');
  const [txDesc, setTxDesc] = useState('');

  const logAudit = useCallback(
    async (domain: 'billing' | 'finance', action: string, entityId: string | null, summary: string) => {
      try {
        await supabase.from('management_audit_log').insert([
          {
            workspace_id: wsId,
            actor_id: actorId,
            actor_email: actorEmail || null,
            actor_name: actorName || null,
            domain,
            action,
            entity_type: domain === 'billing' ? 'billing_document' : 'transaction',
            entity_id: entityId,
            summary,
          },
        ]);
      } catch {
        /* Audit blockiert keine Buchung */
      }
    },
    [wsId, actorId, actorEmail, actorName]
  );

  const loadFinanceData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [docsRes, txRes, profRes] = await Promise.all([
        supabase
          .from('sonar_billing_documents')
          .select('*')
          .eq('workspace_id', wsId)
          .order('rechnungs_datum', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('transactions')
          .select('*')
          .eq('workspace_id', wsId)
          .order('booking_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('management_workspace_billing_profiles')
          .select('*')
          .eq('workspace_id', wsId)
          .maybeSingle(),
      ]);

      if (docsRes.error) throw docsRes.error;
      if (txRes.error) throw txRes.error;

      setDocs((docsRes.data as SonarBillingDocument[]) || []);
      setTxs((txRes.data as ManagementTransaction[]) || []);

      const prof = (profRes.data as WorkspaceBillingProfile | null) || null;
      setBillingProfile(prof);
      setProfileForm({
        seller_name: prof?.seller_name || activeWorkspace?.name || 'SONAR HQ',
        seller_street: prof?.seller_street || '',
        seller_zip: prof?.seller_zip || '',
        seller_city: prof?.seller_city || '',
        seller_ust_id: prof?.seller_ust_id || '',
        seller_email: prof?.seller_email || actorEmail || '',
        bank_account_holder: prof?.bank_account_holder || prof?.seller_name || '',
        bank_iban: prof?.bank_iban || '',
        bank_bic: prof?.bank_bic || '',
        default_payment_days: Number(prof?.default_payment_days || 14),
      });
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Finanz- und Rechnungsdaten konnten nicht geladen werden.'));
    } finally {
      setLoading(false);
    }
  }, [wsId, activeWorkspace?.name, actorEmail]);

  useEffect(() => {
    loadFinanceData();
  }, [loadFinanceData]);

  const handleSaveBillingProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profileForm.seller_name.trim() || saving) return;
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const { error } = await supabase.from('management_workspace_billing_profiles').upsert(
        [
          {
            workspace_id: wsId,
            seller_name: profileForm.seller_name.trim(),
            seller_street: profileForm.seller_street.trim() || null,
            seller_zip: profileForm.seller_zip.trim() || null,
            seller_city: profileForm.seller_city.trim() || null,
            seller_country: 'DE',
            seller_ust_id: profileForm.seller_ust_id.trim() || null,
            seller_email: profileForm.seller_email.trim() || null,
            bank_account_holder: profileForm.bank_account_holder.trim() || null,
            bank_iban: profileForm.bank_iban.trim().toUpperCase() || null,
            bank_bic: profileForm.bank_bic.trim().toUpperCase() || null,
            default_payment_days: Math.max(1, Math.min(90, Number(profileForm.default_payment_days || 14))),
            updated_by_email: actorEmail || null,
            updated_at: new Date().toISOString(),
          },
        ],
        { onConflict: 'workspace_id' }
      );
      if (error) throw error;
      setFeedbackMsg('Rechnungssteller- & Dauerauftrags-Bankdaten gespeichert.');
      setShowProfilePanel(false);
      await loadFinanceData();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Bankprofil konnte nicht gespeichert werden.'));
    } finally {
      setSaving(false);
    }
  };

  // Stufe 6.1c: Monatlicher ZUGFeRD-Rechnungslauf (SaaS-Grundtarife + offene 1-Klick-Zusatzpakete ohne Stripe)
  const handleRunMonthlyBilling = async (dryRun = false) => {
    if (!isHqWorkspace || runningMonthlyBilling) return;
    setRunningMonthlyBilling(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const { data, error } = await supabase.rpc('hq_run_monthly_saas_zugferd_billing', {
        p_billing_period: billingPeriod,
        p_dry_run: dryRun,
      });
      if (error) throw error;

      const count = Number(data?.invoices_count || 0);
      const addons = Number(data?.bundled_addons_count || 0);
      const gross = Number(data?.total_gross || 0);

      if (dryRun) {
        setFeedbackMsg(
          `Vorschau ${billingPeriod}: ${count} fällige Mandanten-Rechnung(en) inkl. ${addons} Zusatzpaket(en) (${formatEur(
            gross
          )} € brutto – noch nicht gebucht).`
        );
      } else {
        setFeedbackMsg(
          count > 0
            ? `Monatslauf ${billingPeriod} erstellt: ${count} ZUGFeRD-Rechnung(en) inkl. ${addons} Zusatzpaket(en) (${formatEur(
                gross
              )} € brutto).`
            : `Keine neuen offenen Tarife oder Zusatzpakete für ${billingPeriod} abzurechnen.`
        );
        await loadFinanceData();
        onDataChanged?.();
      }
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Monatsrechnungslauf fehlgeschlagen.'));
    } finally {
      setRunningMonthlyBilling(false);
    }
  };

  // Stufe 4.8 Teil 3: Optionale kundenfähige Einzelnachweis-Beilage (PDF-Druckansicht oder 1-Klick-CSV)
  const handleExportUsageStatement = async (doc: SonarBillingDocument, mode: 'print' | 'csv') => {
    if (statementBusyDocId) return;
    setStatementBusyDocId(doc.id);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const { data, error } = await supabase.rpc('hq_get_billing_usage_statement', {
        p_doc_id: doc.id,
      });
      if (error) throw error;

      const statement = data as BillingUsageStatement | null;
      if (!statement || !statement.available) {
        setFeedbackMsg(
          statement?.reason ||
            `Für Beleg ${doc.rechnungs_nummer} ist kein SaaS-Einzelnachweis zugeordnet.`
        );
        return;
      }

      const entriesCount = Array.isArray(statement.entries) ? statement.entries.length : 0;
      const addonsCount = Array.isArray(statement.addons) ? statement.addons.length : 0;
      const docMeta = {
        rechnungs_nummer: doc.rechnungs_nummer,
        rechnungs_datum: doc.rechnungs_datum,
        kunde_name: doc.kunde_name,
        kunden_nummer: doc.kunden_nummer,
        seller_name: billingProfile?.seller_name || activeWorkspace?.name || 'SONAR HQ',
        billing_period_key: doc.billing_period_key,
      };

      if (mode === 'csv') {
        if (entriesCount === 0) {
          setFeedbackMsg(
            `Einzelnachweis ${doc.rechnungs_nummer} (${statement.billing_period}): 0 KI-Einzelvorgänge im Zeitraum – kein CSV-Export erforderlich.`
          );
          return;
        }
        downloadUsageStatementCsv(statement, docMeta);
        setFeedbackMsg(
          `Einzelnachweis-CSV für ${doc.rechnungs_nummer} (${statement.billing_period}) heruntergeladen (${entriesCount} Vorgänge).`
        );
        await logAudit(
          'billing',
          'export_usage_statement_csv',
          doc.id,
          `Einzelnachweis-CSV zu ${doc.rechnungs_nummer} (${statement.billing_period}, ${entriesCount} Vorgänge) exportiert`
        );
      } else {
        const opened = openUsageStatementPrintView(statement, docMeta);
        if (!opened) {
          setErrorMsg('Popup wurde vom Browser blockiert – bitte Popups für das Managercockpit erlauben.');
          return;
        }
        setFeedbackMsg(
          `Einzelnachweis-Beilage zu ${doc.rechnungs_nummer} (${statement.billing_period}) geöffnet (${entriesCount} Vorgänge, ${addonsCount} Zusatzpakete).`
        );
        await logAudit(
          'billing',
          'open_usage_statement_print',
          doc.id,
          `Einzelnachweis-Beilage zu ${doc.rechnungs_nummer} (${statement.billing_period}) geöffnet`
        );
      }
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Einzelnachweis konnte nicht geladen werden.'));
    } finally {
      setStatementBusyDocId(null);
    }
  };

  // Stufe 6.1c: Kontoauszugs-CSV parsen & gegen Dauerauftrags-Referenz / Rechnungsnummer matchen
  const handleAnalyzeBankCsv = async () => {
    const lines = csvRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const openDocs = docs.filter(
      (d) => d.doc_category === 'rechnung' && String(d.zahlungs_status).toLowerCase() !== 'bezahlt'
    );

    const parsed: BankCsvCandidate[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (i === 0 && /(buchungstag|datum|valuta|verwendungszweck|betrag)/i.test(line)) continue;

      const sep = line.includes(';') ? ';' : ',';
      const cols = line
        .split(sep)
        .map((c) => c.replace(/^["']+|["']+$/g, '').trim());

      const dateCol = cols.find((c) => /^([0-3]?\d\.[01]?\d\.202\d|202\d-[01]\d-[0-3]\d)$/.test(c)) || '';
      const amountCol =
        [...cols]
          .reverse()
          .find((c) => /^-?\s*[0-9.,]+\s*(?:€|EUR)?$/i.test(c) && parseEuroNumber(c) !== 0) || '';
      const amount = parseEuroNumber(amountCol);
      if (amount <= 0) continue;

      const bookingDate = parseGermanOrIsoDate(dateCol);
      const purposeText = cols.filter((c) => c !== dateCol && c !== amountCol).join(' | ');
      const hash = await sha256Hex(`${wsId}|${bookingDate}|${amount.toFixed(2)}|${purposeText}`);

      const purposeLow = purposeText.toLowerCase();
      let matchedDoc: SonarBillingDocument | null = null;
      let matchType: 'exact_ref' | 'amount_fuzzy' | 'none' = 'none';

      for (const od of openDocs) {
        const kdRef = String(od.dauerauftrag_referenz || '').trim().toLowerCase();
        const invNo = String(od.rechnungs_nummer || '').trim().toLowerCase();
        if ((kdRef && purposeLow.includes(kdRef)) || (invNo && purposeLow.includes(invNo))) {
          matchedDoc = od;
          matchType = 'exact_ref';
          break;
        }
      }

      if (!matchedDoc) {
        const amtHit = openDocs.find(
          (od) => Math.abs(Number(od.zahlbetrag ?? od.brutto_betrag ?? 0) - amount) < 0.02
        );
        if (amtHit) {
          matchedDoc = amtHit;
          matchType = 'amount_fuzzy';
        }
      }

      parsed.push({
        rowKey: `${i}-${hash.slice(0, 10)}`,
        bookingDate,
        amount,
        purposeText,
        bankTxHash: hash,
        matchedDoc,
        matchType,
      });
    }

    setCsvCandidates(parsed);
  };

  const handleApplyBankCsv = async () => {
    const toReconcile = csvCandidates
      .filter((c) => c.matchedDoc && !txs.some((t) => t.bank_tx_hash === c.bankTxHash))
      .map((c) => ({
        doc_id: c.matchedDoc!.id,
        booking_date: c.bookingDate,
        amount: c.amount,
        bank_tx_hash: c.bankTxHash,
      }));

    if (toReconcile.length === 0) {
      setFeedbackMsg('Keine neuen eindeutigen Rechnungs-Treffer im Kontoauszug gefunden.');
      return;
    }

    setReconcilingCsv(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.rpc('reconcile_bank_statement_entries', {
        p_workspace_id: wsId,
        p_entries: toReconcile,
      });
      if (error) throw error;

      setFeedbackMsg(
        `Bankabgleich abgeschlossen: ${Number(data?.reconciled_count || 0)} Rechnung(en) als bezahlt verbucht (${Number(
          data?.skipped_duplicates || 0
        )} Dubletten übersprungen).`
      );
      setShowCsvModal(false);
      setCsvRawText('');
      setCsvCandidates([]);
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'CSV-Bankabgleich fehlgeschlagen.'));
    } finally {
      setReconcilingCsv(false);
    }
  };

  // Stufe 4.1b: Prüfbeleg aus Posteingang übernehmen oder als strittig/abgelehnt markieren
  const openReviewEditor = (tx: ManagementTransaction) => {
    setEditingReviewId(tx.id);
    setReviewAmountDraft(String(Number(tx.amount || 0)));
    setReviewCategoryDraft(
      tx.category && !tx.category.includes('Prüfbeleg')
        ? tx.category
        : tx.direction === 'income'
          ? 'Sonstiges'
          : 'KI-API & Cloud-Infrastruktur'
    );
    setReviewReasonDraft(tx.rejection_reason || '');
  };

  const handleApproveReviewBeleg = async (tx: ManagementTransaction, customAmount?: number, customCategory?: string) => {
    if (reviewBusyId) return;
    setReviewBusyId(tx.id);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const amtToUse =
        typeof customAmount === 'number' && !Number.isNaN(customAmount)
          ? Math.abs(customAmount)
          : Math.abs(Number(tx.amount || 0));
      const catToUse =
        customCategory ||
        (tx.category && !tx.category.includes('Prüfbeleg')
          ? tx.category
          : tx.direction === 'income'
            ? 'Sonstiges'
            : 'KI-API & Cloud-Infrastruktur');

      const { error } = await supabase.rpc('review_inbound_transaction_beleg', {
        p_transaction_id: tx.id,
        p_decision: 'approve',
        p_amount: amtToUse,
        p_category: catToUse,
        p_direction: tx.direction,
        p_payment_status: tx.status === 'cancelled' ? 'open' : tx.status,
        p_reference_code: tx.reference_code,
        p_description: tx.description,
        p_rejection_reason: null,
        p_reopen_in_cockpit: false,
      });
      if (error) throw error;

      setEditingReviewId(null);
      setFeedbackMsg(`Prüfbeleg (${formatEur(amtToUse)} € · ${catToUse}) in Buchhaltung übernommen.`);
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Übernahme des Prüfbelegs fehlgeschlagen.'));
    } finally {
      setReviewBusyId(null);
    }
  };

  const handleRejectReviewBeleg = async (
    tx: ManagementTransaction,
    reasonText: string,
    reopenInCockpit = false
  ) => {
    if (reviewBusyId) return;
    setReviewBusyId(tx.id);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const { data, error } = await supabase.rpc('review_inbound_transaction_beleg', {
        p_transaction_id: tx.id,
        p_decision: 'reject',
        p_amount: null,
        p_category: null,
        p_direction: null,
        p_payment_status: null,
        p_reference_code: null,
        p_description: null,
        p_rejection_reason: reasonText.trim() || 'Strittige / unberechtigte Forderung',
        p_reopen_in_cockpit: reopenInCockpit,
      });
      if (error) throw error;

      setEditingReviewId(null);
      setReviewReasonDraft('');
      setFeedbackMsg(
        data?.reopened_in_cockpit
          ? 'Prüfbeleg als strittig markiert & Original-Mail im SONAR Cockpit für War-Room wieder geöffnet.'
          : 'Prüfbeleg als strittig / abgelehnt storniert (0 Buchungsabfluss).'
      );
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Ablehnung des Prüfbelegs fehlgeschlagen.'));
    } finally {
      setReviewBusyId(null);
    }
  };

  const computeNextDocNumber = useCallback(
    (cat: 'rechnung' | 'angebot', existingDocs: SonarBillingDocument[]) => {
      const now = new Date();
      const prefix = `${cat === 'angebot' ? 'AN' : 'RE'}${now.getFullYear()}${String(
        now.getMonth() + 1
      ).padStart(2, '0')}-`;
      let maxNum = 0;
      for (const d of existingDocs) {
        if (d.rechnungs_nummer?.startsWith(prefix)) {
          const m = d.rechnungs_nummer.slice(prefix.length).match(/^(\d+)/);
          if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
        }
      }
      return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
    },
    []
  );

  const openNewDocModal = (cat: 'rechnung' | 'angebot') => {
    setDocCategory(cat);
    setRechnungsArt('standard');
    setRechnungsNummer(computeNextDocNumber(cat, docs));
    setRechnungsDatum(new Date().toISOString().slice(0, 10));
    setFaelligAm(
      new Date(Date.now() + Number(billingProfile?.default_payment_days || 14) * 86400000)
        .toISOString()
        .slice(0, 10)
    );
    setLeistungszeitraum(new Date().toLocaleDateString('de-DE'));
    setKundenNummer('');
    setKundeName('');
    setKundeAdresse('');
    setKundeUstId('');
    setSteuerSatz(19);
    setDocNotizen('');
    setLineItems([{ id: String(Date.now()), bezeichnung: '', details: '', menge: 1, einzelpreis: 0 }]);
    setShowDocForm(true);
    setSubTab('billing');
  };

  const sumFormNetto = lineItems.reduce(
    (acc, it) => acc + Number(it.menge || 0) * Number(it.einzelpreis || 0),
    0
  );
  const sumFormTax = Number(((sumFormNetto * Number(steuerSatz || 0)) / 100).toFixed(2));
  const sumFormBrutto = Number((sumFormNetto + sumFormTax).toFixed(2));
  const sumFormPayable = rechnungsArt === 'schlussrechnung' ? 0 : sumFormBrutto;

  const handleSaveBillingDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!kundeName.trim() || !rechnungsNummer.trim() || saving) return;
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    const payload = {
      workspace_id: wsId,
      actor_id: actorId,
      actor_email: actorEmail || null,
      source_organ: 'managercockpit',
      doc_category: docCategory,
      rechnungs_typ: 'standard',
      rechnungs_art: rechnungsArt,
      rechnungs_nummer: rechnungsNummer.trim(),
      rechnungs_datum: rechnungsDatum,
      faellig_am: faelligAm || null,
      leistungszeitraum: leistungszeitraum.trim() || null,
      kunden_nummer: kundenNummer.trim() || null,
      kunde_name: kundeName.trim(),
      kunde_adresse: kundeAdresse.trim() || null,
      kunde_ust_id: kundeUstId.trim() || null,
      netto_betrag: Number(sumFormNetto.toFixed(2)),
      steuer_satz: Number(steuerSatz),
      steuer_betrag: sumFormTax,
      brutto_betrag: sumFormBrutto,
      zahlbetrag: sumFormPayable,
      waehrung: 'EUR',
      positionen: lineItems,
      zahlungs_status: sumFormPayable === 0 && docCategory === 'rechnung' ? 'bezahlt' : 'offen',
      bezahlt_am: sumFormPayable === 0 && docCategory === 'rechnung' ? new Date().toISOString() : null,
      notizen: docNotizen.trim() || null,
      dauerauftrag_referenz: kundenNummer.trim() || null,
      gobd_locked_at: docCategory === 'rechnung' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };

    try {
      const { data, error } = await supabase
        .from('sonar_billing_documents')
        .insert([payload])
        .select('id')
        .single();
      if (error) throw error;

      await logAudit(
        'billing',
        `create_${docCategory}`,
        data?.id || null,
        `${docCategory === 'angebot' ? 'Angebot' : 'Rechnung'} ${payload.rechnungs_nummer} (${formatEur(
          payload.brutto_betrag
        )} €) erstellt`
      );
      setShowDocForm(false);
      setFeedbackMsg(
        `${docCategory === 'angebot' ? 'Angebot' : 'Rechnung'} ${payload.rechnungs_nummer} erfolgreich gespeichert.`
      );
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Beleg konnte nicht gespeichert werden.'));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkDocPaidAndBook = async (doc: SonarBillingDocument) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    const paidIso = new Date().toISOString();

    try {
      const { error: updErr } = await supabase
        .from('sonar_billing_documents')
        .update({
          zahlungs_status: 'bezahlt',
          bezahlt_am: paidIso,
          actor_id: actorId,
          actor_email: actorEmail || null,
          updated_at: paidIso,
        })
        .eq('id', doc.id);
      if (updErr) throw updErr;

      const alreadyBooked = txs.some((t) => t.reference_code === doc.rechnungs_nummer);
      const bookAmount = Number(doc.zahlbetrag) > 0 ? Number(doc.zahlbetrag) : Number(doc.brutto_betrag);

      if (!alreadyBooked && bookAmount > 0) {
        const autoCat =
          doc.source_organ === 'foerdercockpit' ? 'Förderberatung' : 'Individual-Setup & Beratung';
        const { error: txErr } = await supabase.from('transactions').insert([
          {
            workspace_id: wsId,
            actor_id: actorId,
            actor_email: actorEmail || null,
            direction: 'income',
            status: 'paid',
            review_status: 'approved',
            amount: bookAmount,
            currency: doc.waehrung || 'EUR',
            category: autoCat,
            booking_date: paidIso.slice(0, 10),
            reference_code: doc.rechnungs_nummer,
            source_organ: doc.source_organ || 'managercockpit',
            document_url: doc.dokument_url || null,
            description: `Zahlungseingang Rechnung ${doc.rechnungs_nummer} – ${doc.kunde_name}`,
          },
        ]);
        if (txErr) throw txErr;
      }

      await logAudit(
        'billing',
        'mark_invoice_paid',
        doc.id,
        `Rechnung ${doc.rechnungs_nummer} (${doc.kunde_name}) als bezahlt verbucht`
      );
      setFeedbackMsg(
        `Rechnung ${doc.rechnungs_nummer} als bezahlt markiert und im Cashflow-Journal verbucht.`
      );
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Zahlungsverbuchung fehlgeschlagen.'));
    }
  };

  const handleConvertOfferToInvoice = async (offer: SonarBillingDocument) => {
    const newInvNr = computeNextDocNumber('rechnung', docs);
    try {
      const { data, error } = await supabase
        .from('sonar_billing_documents')
        .insert([
          {
            workspace_id: wsId,
            actor_id: actorId,
            actor_email: actorEmail || null,
            source_organ: 'managercockpit',
            doc_category: 'rechnung',
            rechnungs_typ: 'standard',
            rechnungs_art: 'standard',
            rechnungs_nummer: newInvNr,
            rechnungs_datum: new Date().toISOString().slice(0, 10),
            faellig_am: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
            leistungszeitraum: offer.leistungszeitraum,
            kunden_nummer: offer.kunden_nummer,
            kunde_name: offer.kunde_name,
            kunde_adresse: offer.kunde_adresse,
            kunde_ust_id: offer.kunde_ust_id,
            netto_betrag: offer.netto_betrag,
            steuer_satz: offer.steuer_satz,
            steuer_betrag: offer.steuer_betrag,
            brutto_betrag: offer.brutto_betrag,
            zahlbetrag: offer.brutto_betrag,
            waehrung: offer.waehrung || 'EUR',
            positionen: offer.positionen || [],
            zahlungs_status: 'offen',
            notizen: `Erstellt aus Angebot ${offer.rechnungs_nummer}`,
            gobd_locked_at: new Date().toISOString(),
          },
        ])
        .select('id')
        .single();
      if (error) throw error;

      await logAudit(
        'billing',
        'convert_offer_to_invoice',
        data?.id || null,
        `Angebot ${offer.rechnungs_nummer} in Rechnung ${newInvNr} umgewandelt`
      );
      setFeedbackMsg(`Angebot ${offer.rechnungs_nummer} wurde als Rechnung ${newInvNr} angelegt.`);
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Umwandlung in Rechnung fehlgeschlagen.'));
    }
  };

  const handleDownloadZugferdXml = (doc: SonarBillingDocument) => {
    const xml = buildZugferdEn16931Xml(doc, activeWorkspace?.name || 'SONAR HQ', billingProfile);
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ZUGFeRD_${doc.rechnungs_nummer}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleOpenPrintView = (doc: SonarBillingDocument) => {
    const win = window.open('', '_blank', 'noopener,noreferrer,width=860,height=980');
    if (!win) return;
    const rowsHtml = (Array.isArray(doc.positionen) ? doc.positionen : [])
      .map(
        (it, i) => `<tr>
          <td style="padding:8px;border-bottom:1px solid #D6DCE5;">${i + 1}</td>
          <td style="padding:8px;border-bottom:1px solid #D6DCE5;"><strong>${escapeXml(
            it.bezeichnung
          )}</strong><br/><small style="color:#475569">${escapeXml(it.details)}</small></td>
          <td style="padding:8px;border-bottom:1px solid #D6DCE5;text-align:right;">${it.menge}</td>
          <td style="padding:8px;border-bottom:1px solid #D6DCE5;text-align:right;">${formatEur(
            Number(it.einzelpreis)
          )} €</td>
          <td style="padding:8px;border-bottom:1px solid #D6DCE5;text-align:right;">${formatEur(
            Number(it.menge) * Number(it.einzelpreis)
          )} €</td>
        </tr>`
      )
      .join('');

    const epcPayload = buildEpcGiroCodePayload(doc, billingProfile);
    const bankBoxHtml =
      billingProfile?.bank_iban || doc.dauerauftrag_referenz
        ? `<div style="margin-top:20px;padding:12px 14px;border:1px solid #D6DCE5;border-radius:8px;background:#EBF4FC;font-size:12.5px;">
            <strong>Überweisung / Dauerauftrag (ohne Stripe):</strong><br/>
            Empfänger: <strong>${escapeXml(billingProfile?.bank_account_holder || billingProfile?.seller_name || activeWorkspace?.name || 'SONAR HQ')}</strong>
            ${billingProfile?.bank_iban ? ` · IBAN: <code>${escapeXml(billingProfile.bank_iban)}</code>` : ''}
            ${billingProfile?.bank_bic ? ` · BIC: <code>${escapeXml(billingProfile.bank_bic)}</code>` : ''}<br/>
            Verwendungszweck / Dauerauftrags-Referenz: <strong>${escapeXml(doc.dauerauftrag_referenz || doc.rechnungs_nummer)}</strong>
            ${epcPayload ? `<details style="margin-top:6px;"><summary style="cursor:pointer;color:#0F3D6E;">EPC-GiroCode-Daten anzeigen</summary><pre style="margin:4px 0 0 0;font-size:11px;background:#FDFCF9;padding:6px;border-radius:4px;">${escapeXml(epcPayload)}</pre></details>` : ''}
          </div>`
        : '';

    const titleLabel = doc.doc_category === 'angebot' ? 'ANGEBOT' : 'RECHNUNG';
    win.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"/><title>${escapeXml(
      doc.rechnungs_nummer
    )}</title></head><body style="font-family:system-ui,sans-serif;padding:40px;color:#121722;background:#FDFCF9;max-width:780px;margin:0 auto;">
      <div style="display:flex;justify-content:space-between;border-bottom:2px solid #0F3D6E;padding-bottom:16px;margin-bottom:24px;">
        <div><h1 style="margin:0;font-size:22px;color:#0F3D6E;">${titleLabel} ${escapeXml(
          doc.rechnungs_nummer
        )}</h1><div style="font-size:12px;color:#475569;margin-top:4px;">${escapeXml(
          billingProfile?.seller_name || activeWorkspace?.name || 'SONAR HQ'
        )}</div></div>
        <div style="text-align:right;font-size:13px;">Datum: <strong>${new Date(
          doc.rechnungs_datum
        ).toLocaleDateString('de-DE')}</strong>${
          doc.faellig_am
            ? `<br/>Fällig bis: <strong>${new Date(doc.faellig_am).toLocaleDateString('de-DE')}</strong>`
            : ''
        }</div>
      </div>
      <div style="white-space:pre-line;font-size:14px;margin-bottom:28px;background:#F4F3EE;padding:14px;border-radius:8px;border:1px solid #D6DCE5;"><strong>Empfänger:</strong>
${escapeXml(
        doc.kunde_adresse || doc.kunde_name
      )}${doc.kunde_ust_id ? `
USt-IdNr.: ${escapeXml(doc.kunde_ust_id)}` : ''}</div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:24px;">
        <thead><tr style="background:#EBF4FC;color:#0F3D6E;text-align:left;"><th style="padding:8px;">Pos.</th><th style="padding:8px;">Leistung</th><th style="padding:8px;text-align:right;">Menge</th><th style="padding:8px;text-align:right;">Einzel</th><th style="padding:8px;text-align:right;">Gesamt</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="margin-left:auto;max-width:280px;font-size:14px;">
        <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Netto:</span><span>${formatEur(
          Number(doc.netto_betrag)
        )} €</span></div>
        <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>USt. (${
          doc.steuer_satz
        }%):</span><span>${formatEur(Number(doc.steuer_betrag))} €</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:2px solid #0F3D6E;font-weight:800;font-size:16px;"><span>Zahlbetrag:</span><span>${formatEur(
          Number(doc.zahlbetrag)
        )} €</span></div>
      </div>
      ${bankBoxHtml}
      ${doc.notizen ? `<p style="margin-top:20px;font-size:12px;color:#475569;">${escapeXml(doc.notizen)}</p>` : ''}
      <script>window.focus();</script>
    </body></html>`);
    win.document.close();
  };

  // --- CASHFLOW-BUCHUNGEN (TRANSACTIONS) ---
  const resetTxForm = () => {
    setEditingTxId(null);
    setTxDirection('income');
    setTxAmount('');
    setTxCategory(TX_CATEGORIES[0]);
    setTxStatus('paid');
    setTxDate(new Date().toISOString().slice(0, 10));
    setTxRefCode('');
    setTxOrgan('managercockpit');
    setTxDocUrl('');
    setTxDesc('');
    setShowTxForm(false);
  };

  const openEditTx = (tx: ManagementTransaction) => {
    setEditingTxId(tx.id);
    setTxDirection(tx.direction || 'income');
    setTxAmount(String(tx.amount ?? ''));
    setTxCategory(tx.category || TX_CATEGORIES[0]);
    setTxStatus(tx.status || 'paid');
    setTxDate(tx.booking_date ? String(tx.booking_date).slice(0, 10) : new Date().toISOString().slice(0, 10));
    setTxRefCode(tx.reference_code || '');
    setTxOrgan(tx.source_organ || 'managercockpit');
    setTxDocUrl(tx.document_url || '');
    setTxDesc(tx.description || '');
    setShowTxForm(true);
    setSubTab('ledger');
  };

  const handleSaveTx = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.abs(Number(String(txAmount).replace(',', '.')));
    if (!numericAmount || Number.isNaN(numericAmount) || saving) return;
    setSaving(true);
    setErrorMsg(null);

    const payload = {
      workspace_id: wsId,
      actor_id: actorId,
      actor_email: actorEmail || null,
      direction: txDirection,
      status: txStatus,
      review_status: 'approved',
      amount: Number(numericAmount.toFixed(2)),
      currency: 'EUR',
      category: txCategory,
      booking_date: txDate,
      reference_code: txRefCode.trim() || null,
      source_organ: txOrgan,
      document_url: txDocUrl.trim() || null,
      description: txDesc.trim() || null,
    };

    try {
      if (editingTxId) {
        const { error } = await supabase.from('transactions').update(payload).eq('id', editingTxId);
        if (error) throw error;
        await logAudit(
          'finance',
          'update_tx',
          editingTxId,
          `Buchung aktualisiert: ${formatEur(payload.amount)} € (${payload.category})`
        );
      } else {
        const { data, error } = await supabase.from('transactions').insert([payload]).select('id').single();
        if (error) throw error;
        await logAudit(
          'finance',
          'create_tx',
          data?.id || null,
          `${payload.direction === 'income' ? 'Einnahme' : 'Ausgabe'} gebucht: ${formatEur(
            payload.amount
          )} € (${payload.category})`
        );
      }
      resetTxForm();
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Buchung konnte nicht gespeichert werden.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTxStatus = async (tx: ManagementTransaction) => {
    const nextStatus = tx.status === 'paid' ? 'open' : 'paid';
    const { error } = await supabase
      .from('transactions')
      .update({ status: nextStatus, actor_id: actorId, actor_email: actorEmail || null })
      .eq('id', tx.id);
    if (!error) {
      await logAudit(
        'finance',
        'status_tx',
        tx.id,
        `Buchung "${tx.description || tx.category}" auf ${nextStatus} gesetzt`
      );
      await loadFinanceData();
      onDataChanged?.();
    }
  };

  const handleExportCsv = () => {
    const header = 'Datum;Typ;Pruefstatus;Zahlungsstatus;Betrag_EUR;Kategorie;Referenz;Quelle;Beschreibung\n';
    const body = txs
      .map((t) =>
        [
          t.booking_date,
          t.direction === 'income' ? 'Einnahme' : 'Ausgabe',
          t.review_status || 'approved',
          t.status,
          String(Number(t.amount || 0).toFixed(2)).replace('.', ','),
          `"${String(t.category || '').replace(/"/g, '""')}"`,
          `"${String(t.reference_code || '').replace(/"/g, '""')}"`,
          t.source_organ || 'managercockpit',
          `"${String(t.description || '').replace(/"/g, '""')}"`,
        ].join(';')
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + body], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SONAR_Buchungsjournal_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // --- DEDUPLIZIERTE LIVE-KENNZAHLEN (STRIKT OHNE ABGELEHNTE / OFFENE PRÜFBELEGE!) ---
  const pendingReviewCount = useMemo(
    () => txs.filter((t) => t.review_status === 'pending_review').length,
    [txs]
  );

  const bookedRefCodes = new Set(
    txs.filter((t) => t.review_status !== 'rejected').map((t) => t.reference_code).filter(Boolean)
  );
  const paidIncomeTxSum = txs
    .filter((t) => t.direction === 'income' && t.status === 'paid' && t.review_status !== 'rejected')
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const unmirroredPaidDocsSum = docs
    .filter(
      (d) =>
        d.doc_category === 'rechnung' &&
        String(d.zahlungs_status).toLowerCase() === 'bezahlt' &&
        !bookedRefCodes.has(d.rechnungs_nummer)
    )
    .reduce((s, d) => s + Number(d.brutto_betrag || 0), 0);

  const totalPaidRevenue = paidIncomeTxSum + unmirroredPaidDocsSum;

  const openReceivablesDocs = docs
    .filter((d) => d.doc_category === 'rechnung' && String(d.zahlungs_status).toLowerCase() === 'offen')
    .reduce((s, d) => s + Number(d.zahlbetrag || d.brutto_betrag || 0), 0);
  const openIncomeTxSum = txs
    .filter(
      (t) =>
        t.direction === 'income' &&
        t.status === 'open' &&
        t.review_status !== 'pending_review' &&
        t.review_status !== 'rejected' &&
        !t.reference_code
    )
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalOpenReceivables = openReceivablesDocs + openIncomeTxSum;

  const foerderVolume = docs
    .filter((d) => d.source_organ === 'foerdercockpit' && d.doc_category === 'rechnung')
    .reduce((s, d) => s + Number(d.brutto_betrag || 0), 0);

  // Nur freigegebene/reguläre Ausgaben fließen ins Cashflow-Saldo (offene Prüfbelege & abgelehnte Belege sind getrennt!)
  const totalExpenses = txs
    .filter(
      (t) =>
        t.direction === 'expense' &&
        t.status !== 'cancelled' &&
        t.review_status !== 'pending_review' &&
        t.review_status !== 'rejected'
    )
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  const filteredDocs = docs.filter((d) => {
    if (docCatFilter !== 'all' && d.doc_category !== docCatFilter) return false;
    if (docPayFilter !== 'all' && String(d.zahlungs_status).toLowerCase() !== docPayFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (
        !`${d.rechnungs_nummer} ${d.kunde_name} ${d.kunden_nummer || ''} ${d.dauerauftrag_referenz || ''}`
          .toLowerCase()
          .includes(q)
      )
        return false;
    }
    return true;
  });

  const filteredTxs = txs.filter((t) => {
    if (txReviewFilter !== 'all') {
      const rStat = t.review_status || 'approved';
      if (rStat !== txReviewFilter) return false;
    }
    if (txDirFilter !== 'all' && t.direction !== txDirFilter) return false;
    if (txStatusFilter !== 'all' && t.status !== txStatusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!`${t.category} ${t.description || ''} ${t.reference_code || ''}`.toLowerCase().includes(q))
        return false;
    }
    return true;
  });

  return (
    <div className="fade-in fb-wrap">
      <style>{finStyles}</style>

      <div className="fb-between">
        <div>
          <h2 style={{ margin: 0, color: 'var(--mgmt-blue, #0F3D6E)', fontSize: '1.5rem', fontWeight: 700 }}>
            SONAR Buchhaltung, Angebote &amp; ZUGFeRD-Rechnungen
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)' }}>
            Workspace: {activeWorkspace?.name || 'SONAR HQ'} · Dauerauftrag / Überweisung (0 Stripe) · Prüfbeleg-Freigabe
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="fb-btn" onClick={loadFinanceData}>
            Aktualisieren
          </button>
          <button
            type="button"
            className="fb-btn"
            onClick={() => setShowProfilePanel((prev) => !prev)}
          >
            Bank &amp; Absender
          </button>
          <button type="button" className="fb-btn" onClick={() => openNewDocModal('angebot')}>
            + Angebot
          </button>
          <button type="button" className="fb-btn fb-btn-pri" onClick={() => openNewDocModal('rechnung')}>
            + Rechnung (ZUGFeRD)
          </button>
          <button
            type="button"
            className="fb-btn"
            onClick={() => {
              resetTxForm();
              setShowTxForm(true);
              setSubTab('ledger');
            }}
          >
            + Ein-/Ausgabe buchen
          </button>
        </div>
      </div>

      {/* STUFE 6.1c: EINKLAPPBARES RECHNUNGSSTELLER- & BANKPROFIL (OHNE STRIPE) */}
      {showProfilePanel && (
        <form onSubmit={handleSaveBillingProfile} className="fb-panel" style={{ marginTop: '1.1rem' }}>
          <div className="fb-between">
            <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)', fontSize: '0.94rem' }}>
              Rechnungssteller &amp; Dauerauftrags-Bankverbindung (ZUGFeRD EN16931 / EPC-GiroCode – 0 Zahlungsdaten Dritter)
            </strong>
            <button type="button" className="fb-chip" onClick={() => setShowProfilePanel(false)}>
              Schließen
            </button>
          </div>
          <div className="fb-grid">
            <div>
              <label className="fb-lbl">Rechnungssteller / Firma *</label>
              <input
                type="text"
                required
                className="fb-in"
                value={profileForm.seller_name}
                onChange={(e) => setProfileForm((p) => ({ ...p, seller_name: e.target.value }))}
              />
            </div>
            <div>
              <label className="fb-lbl">USt-IdNr.</label>
              <input
                type="text"
                className="fb-in"
                value={profileForm.seller_ust_id}
                onChange={(e) => setProfileForm((p) => ({ ...p, seller_ust_id: e.target.value }))}
                placeholder="DE..."
              />
            </div>
            <div>
              <label className="fb-lbl">Kontoinhaber</label>
              <input
                type="text"
                className="fb-in"
                value={profileForm.bank_account_holder}
                onChange={(e) => setProfileForm((p) => ({ ...p, bank_account_holder: e.target.value }))}
              />
            </div>
            <div>
              <label className="fb-lbl">IBAN (für Rechnung &amp; EPC-GiroCode)</label>
              <input
                type="text"
                className="fb-in"
                value={profileForm.bank_iban}
                onChange={(e) => setProfileForm((p) => ({ ...p, bank_iban: e.target.value }))}
                placeholder="DE..."
              />
            </div>
            <div>
              <label className="fb-lbl">BIC</label>
              <input
                type="text"
                className="fb-in"
                value={profileForm.bank_bic}
                onChange={(e) => setProfileForm((p) => ({ ...p, bank_bic: e.target.value }))}
              />
            </div>
            <div>
              <label className="fb-lbl">Zahlungsziel (Tage)</label>
              <input
                type="number"
                min={1}
                max={90}
                className="fb-in"
                value={profileForm.default_payment_days}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, default_payment_days: Number(e.target.value) }))
                }
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" disabled={saving} className="fb-btn fb-btn-pri">
              {saving ? 'Speichert...' : 'Bank- & Rechnungsprofil speichern'}
            </button>
          </div>
        </form>
      )}

      {/* Live-KPI-Kacheln */}
      <div className="fb-kpis" style={{ marginTop: '1.2rem' }}>
        <div className="fb-kpi">
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Bezahlter Umsatz (Ist)
          </div>
          <div style={{ fontSize: '1.42rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.22rem' }}>
            {formatEur(totalPaidRevenue)} €
          </div>
        </div>
        <div className={`fb-kpi ${totalOpenReceivables > 0 ? 'fb-kpi-alert' : ''}`}>
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Offene Forderungen
          </div>
          <div style={{ fontSize: '1.42rem', fontWeight: 800, color: totalOpenReceivables > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-text, #121722)', marginTop: '0.22rem' }}>
            {formatEur(totalOpenReceivables)} €
          </div>
        </div>
        <div className={`fb-kpi ${pendingReviewCount > 0 ? 'fb-kpi-alert' : ''}`}>
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Offene Prüfbelege (Mail)
          </div>
          <div
            style={{
              fontSize: '1.42rem',
              fontWeight: 800,
              color: pendingReviewCount > 0 ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-muted, #475569)',
              marginTop: '0.22rem',
            }}
          >
            {pendingReviewCount}
          </div>
        </div>
        <div className="fb-kpi">
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Ausgaben / Netto-Ergebnis
          </div>
          <div style={{ fontSize: '1.12rem', fontWeight: 800, color: 'var(--mgmt-orange, #C2410C)', marginTop: '0.25rem' }}>
            -{formatEur(totalExpenses)} €{' '}
            <span style={{ color: 'var(--mgmt-muted, #475569)', fontSize: '0.8rem', fontWeight: 600 }}>
              (Saldo: {formatEur(totalPaidRevenue - totalExpenses)} € · Förder: {formatEur(foerderVolume)} €)
            </span>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="fb-tabs">
        <button
          type="button"
          className={`fb-tab ${subTab === 'billing' ? 'fb-tab-active' : ''}`}
          onClick={() => setSubTab('billing')}
        >
          Angebote &amp; Ausgangsrechnungen ({docs.length})
        </button>
        <button
          type="button"
          className={`fb-tab ${subTab === 'ledger' ? 'fb-tab-active' : ''}`}
          onClick={() => setSubTab('ledger')}
        >
          Cashflow &amp; Prüfbelege ({txs.length}
          {pendingReviewCount > 0 ? ` · ${pendingReviewCount} offen` : ''})
        </button>
        <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center', marginLeft: 'auto', flexWrap: 'wrap' }}>
          {isHqWorkspace && (
            <>
              <input
                type="month"
                value={billingPeriod}
                onChange={(e) => setBillingPeriod(e.target.value)}
                aria-label="Abrechnungsmonat"
                className="fb-in"
                style={{ width: 'auto', padding: '0.4rem 0.65rem', fontSize: '0.8rem' }}
              />
              <button
                type="button"
                disabled={runningMonthlyBilling}
                className="fb-chip"
                onClick={() => handleRunMonthlyBilling(true)}
                title="Prüft fällige SaaS-Tarife & Zusatzpakete für den gewählten Monat ohne Buchung"
              >
                Vorschau
              </button>
              <button
                type="button"
                disabled={runningMonthlyBilling}
                className="fb-chip fb-chip-pri"
                onClick={() => handleRunMonthlyBilling(false)}
                title="Erzeugt monatliche ZUGFeRD-Rechnungen (Tarife + 3er-Zusatzpakete) mit Dauerauftrags-Referenz ohne Stripe"
              >
                {runningMonthlyBilling ? 'Erzeugt...' : 'Monatslauf (ZUGFeRD)'}
              </button>
            </>
          )}
          <button
            type="button"
            className="fb-chip"
            onClick={() => setShowCsvModal((prev) => !prev)}
            title="Kontoauszugs-CSV einfügen & Dauerauftrags-Zahlungen automatisch abgleichen"
          >
            Bank-CSV-Abgleich
          </button>
          {txs.length > 0 && (
            <button
              type="button"
              className="fb-chip"
              onClick={handleExportCsv}
              title="Buchungsjournal als CSV für Steuerberater / EÜR exportieren"
            >
              CSV-Export (Steuer)
            </button>
          )}
        </div>
      </div>

      {/* STUFE 6.1c: CSV-BANKABGLEICH FÜR DAUERAUFTRÄGE & ÜBERWEISUNGEN */}
      {showCsvModal && (
        <div className="fb-panel">
          <div className="fb-between">
            <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)', fontSize: '0.94rem' }}>
              Bank-CSV-Abgleich für Daueraufträge &amp; Überweisungen (0 Stripe / 0 Zahlungsdaten)
            </strong>
            <button type="button" className="fb-chip" onClick={() => setShowCsvModal(false)}>
              Schließen
            </button>
          </div>
          <textarea
            rows={4}
            className="fb-in"
            value={csvRawText}
            onChange={(e) => setCsvRawText(e.target.value)}
            placeholder="CSV-Zeilen einfügen (z. B. Datum;Betrag;Verwendungszweck – matcht automatisch auf SONAR-KD-... oder Rechnungsnummer)..."
          />
          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button type="button" className="fb-btn" onClick={handleAnalyzeBankCsv}>
              Zeilen abgleichen
            </button>
            {csvCandidates.some((c) => c.matchedDoc) && (
              <button
                type="button"
                disabled={reconcilingCsv}
                className="fb-btn fb-btn-pri"
                onClick={handleApplyBankCsv}
              >
                {reconcilingCsv
                  ? 'Bucht...'
                  : `${csvCandidates.filter((c) => c.matchedDoc).length} Treffer als bezahlt buchen`}
              </button>
            )}
          </div>
          {csvCandidates.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {csvCandidates.map((c) => (
                <div
                  key={c.rowKey}
                  className="fb-between"
                  style={{
                    padding: '0.52rem 0.78rem',
                    borderRadius: '8px',
                    background: 'var(--mgmt-surface, #FDFCF9)',
                    border: '1px solid var(--mgmt-border, #D6DCE5)',
                    fontSize: '0.8rem',
                  }}
                >
                  <span>
                    <strong>{c.bookingDate}</strong> · <strong>{formatEur(c.amount)} €</strong> ·{' '}
                    <span style={{ color: 'var(--mgmt-muted, #475569)' }}>{c.purposeText.slice(0, 90)}</span>
                  </span>
                  <span style={{ color: c.matchedDoc ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-muted, #475569)', fontWeight: 700 }}>
                    {c.matchedDoc
                      ? `-> ${c.matchedDoc.rechnungs_nummer} (${
                          c.matchType === 'exact_ref' ? 'Ref-Treffer' : 'Betrag-Treffer'
                        })`
                      : 'Kein offener Beleg'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {feedbackMsg && (
        <div
          style={{
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            background: 'var(--mgmt-blue-soft, #EBF4FC)',
            border: '1px solid var(--mgmt-blue, #0F3D6E)',
            color: 'var(--mgmt-blue, #0F3D6E)',
            fontSize: '0.86rem',
            fontWeight: 600,
          }}
        >
          {feedbackMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          style={{
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            background: 'var(--mgmt-orange-soft, #FFF7ED)',
            border: '1px solid var(--mgmt-orange, #C2410C)',
            color: 'var(--mgmt-orange, #C2410C)',
            fontSize: '0.86rem',
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* FORMULAR: NEUES ANGEBOT / NEUE RECHNUNG */}
      {showDocForm && subTab === 'billing' && (
        <form onSubmit={handleSaveBillingDoc} className="fb-panel">
          <div className="fb-between">
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
              {docCategory === 'angebot' ? 'Neues B2B-Angebot erstellen' : 'Neue Ausgangsrechnung erstellen'}
            </h3>
            <button type="button" className="fb-chip" onClick={() => setShowDocForm(false)}>
              Schließen
            </button>
          </div>

          <div className="fb-grid">
            <div>
              <label className="fb-lbl">Beleg-Kategorie</label>
              <select
                className="fb-in"
                value={docCategory}
                onChange={(e) => {
                  const nextCat = e.target.value as 'rechnung' | 'angebot';
                  setDocCategory(nextCat);
                  setRechnungsNummer(computeNextDocNumber(nextCat, docs));
                }}
              >
                <option value="rechnung">Rechnung (RE)</option>
                <option value="angebot">Angebot (AN)</option>
              </select>
            </div>
            <div>
              <label className="fb-lbl">Abrechnungs-Art</label>
              <select
                className="fb-in"
                value={rechnungsArt}
                onChange={(e) =>
                  setRechnungsArt(e.target.value as 'standard' | 'erstrechnung' | 'schlussrechnung')
                }
              >
                <option value="standard">Standard-Abrechnung</option>
                <option value="erstrechnung">1. Abschlagsrechnung (Vorkasse)</option>
                <option value="schlussrechnung">Schlussrechnung (0,00 € Rest)</option>
              </select>
            </div>
            <div>
              <label className="fb-lbl">Beleg-Nummer *</label>
              <input
                type="text"
                required
                className="fb-in"
                value={rechnungsNummer}
                onChange={(e) => setRechnungsNummer(e.target.value)}
              />
            </div>
            <div>
              <label className="fb-lbl">Belegdatum *</label>
              <input
                type="date"
                required
                className="fb-in"
                value={rechnungsDatum}
                onChange={(e) => setRechnungsDatum(e.target.value)}
              />
            </div>
            <div>
              <label className="fb-lbl">Fällig / Gültig bis</label>
              <input type="date" className="fb-in" value={faelligAm} onChange={(e) => setFaelligAm(e.target.value)} />
            </div>
            <div>
              <label className="fb-lbl">USt.-Satz (%)</label>
              <select className="fb-in" value={steuerSatz} onChange={(e) => setSteuerSatz(Number(e.target.value))}>
                <option value={19}>19 % Regelsteuersatz</option>
                <option value={7}>7 % Ermäßigt</option>
                <option value={0}>0 % Steuerfrei / Reverse Charge</option>
              </select>
            </div>
            <div>
              <label className="fb-lbl">Kunde / Firma *</label>
              <input
                type="text"
                required
                className="fb-in"
                value={kundeName}
                onChange={(e) => setKundeName(e.target.value)}
                placeholder="Firmenname GmbH"
              />
            </div>
            <div>
              <label className="fb-lbl">Kunden- / Dauerauftrags-Ref.</label>
              <input
                type="text"
                className="fb-in"
                value={kundenNummer}
                onChange={(e) => setKundenNummer(e.target.value)}
                placeholder="z.B. SONAR-KD-1001"
              />
            </div>
            <div>
              <label className="fb-lbl">Kunden USt-IdNr. (optional)</label>
              <input
                type="text"
                className="fb-in"
                value={kundeUstId}
                onChange={(e) => setKundeUstId(e.target.value)}
                placeholder="DE..."
              />
            </div>
            <div>
              <label className="fb-lbl">Leistungszeitraum</label>
              <input
                type="text"
                className="fb-in"
                value={leistungszeitraum}
                onChange={(e) => setLeistungszeitraum(e.target.value)}
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="fb-lbl">Rechnungsanschrift (mehrzeilig)</label>
              <textarea
                rows={2}
                className="fb-in"
                value={kundeAdresse}
                onChange={(e) => setKundeAdresse(e.target.value)}
                placeholder={'Muster GmbH\nMusterstraße 1\n01067 Dresden'}
              />
            </div>
          </div>

          {/* Positionen */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <strong style={{ fontSize: '0.84rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>Leistungspositionen</strong>
            {lineItems.map((item, idx) => (
              <div
                key={item.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '2fr 2fr 90px 130px auto',
                  gap: '0.55rem',
                  alignItems: 'center',
                }}
              >
                <input
                  type="text"
                  required
                  className="fb-in"
                  placeholder={`Pos. ${idx + 1} Bezeichnung`}
                  value={item.bezeichnung}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((p) => (p.id === item.id ? { ...p, bezeichnung: e.target.value } : p))
                    )
                  }
                />
                <input
                  type="text"
                  className="fb-in"
                  placeholder="Zusatzdetails (optional)"
                  value={item.details}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((p) => (p.id === item.id ? { ...p, details: e.target.value } : p))
                    )
                  }
                />
                <input
                  type="number"
                  min={1}
                  className="fb-in"
                  value={item.menge}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((p) => (p.id === item.id ? { ...p, menge: Number(e.target.value) } : p))
                    )
                  }
                />
                <input
                  type="number"
                  step="0.01"
                  className="fb-in"
                  placeholder="Netto €"
                  value={item.einzelpreis}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((p) => (p.id === item.id ? { ...p, einzelpreis: Number(e.target.value) } : p))
                    )
                  }
                />
                {lineItems.length > 1 && (
                  <button
                    type="button"
                    className="fb-chip fb-chip-alert"
                    onClick={() => setLineItems((prev) => prev.filter((p) => p.id !== item.id))}
                  >
                    Entfernen
                  </button>
                )}
              </div>
            ))}
            <div>
              <button
                type="button"
                className="fb-chip"
                onClick={() =>
                  setLineItems((prev) => [
                    ...prev,
                    { id: String(Date.now()), bezeichnung: '', details: '', menge: 1, einzelpreis: 0 },
                  ])
                }
              >
                + Position hinzufügen
              </button>
            </div>
          </div>

          <div className="fb-between" style={{ paddingTop: '0.6rem', borderTop: '1px solid var(--mgmt-border, #D6DCE5)' }}>
            <div style={{ fontSize: '0.9rem', color: 'var(--mgmt-text, #121722)' }}>
              Netto: <strong>{formatEur(sumFormNetto)} €</strong> · USt.:{' '}
              <strong>{formatEur(sumFormTax)} €</strong> · Brutto:{' '}
              <strong style={{ color: 'var(--mgmt-blue, #0F3D6E)' }}>{formatEur(sumFormBrutto)} €</strong>
            </div>
            <button type="submit" disabled={saving} className="fb-btn fb-btn-pri">
              {saving ? 'Speichert...' : `${docCategory === 'angebot' ? 'Angebot' : 'Rechnung'} jetzt speichern`}
            </button>
          </div>
        </form>
      )}

      {/* FORMULAR: CASHFLOW EIN-/AUSGABE */}
      {showTxForm && subTab === 'ledger' && (
        <form onSubmit={handleSaveTx} className="fb-panel">
          <div className="fb-between">
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
              {editingTxId ? 'Buchung bearbeiten' : 'Neue Einnahme / Ausgabe erfassen'}
            </h3>
            <button type="button" className="fb-chip" onClick={resetTxForm}>
              Schließen
            </button>
          </div>
          <div className="fb-grid">
            <div>
              <label className="fb-lbl">Richtung</label>
              <select
                className="fb-in"
                value={txDirection}
                onChange={(e) => setTxDirection(e.target.value as 'income' | 'expense')}
              >
                <option value="income">Einnahme (Zufluss)</option>
                <option value="expense">Ausgabe (Abfluss / Kosten)</option>
              </select>
            </div>
            <div>
              <label className="fb-lbl">Betrag Brutto (EUR) *</label>
              <input
                type="number"
                step="0.01"
                required
                className="fb-in"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="z.B. 297.50"
              />
            </div>
            <div>
              <label className="fb-lbl">Kategorie</label>
              <select className="fb-in" value={txCategory} onChange={(e) => setTxCategory(e.target.value)}>
                {TX_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="fb-lbl">Zahlungsstatus</label>
              <select
                className="fb-in"
                value={txStatus}
                onChange={(e) =>
                  setTxStatus(e.target.value as 'open' | 'paid' | 'pending_invoice' | 'cancelled')
                }
              >
                <option value="paid">Bezahlt / Gebucht</option>
                <option value="open">Offener Posten</option>
                <option value="pending_invoice">Noch abzurechnen</option>
                <option value="cancelled">Storniert</option>
              </select>
            </div>
            <div>
              <label className="fb-lbl">Buchungsdatum</label>
              <input type="date" className="fb-in" value={txDate} onChange={(e) => setTxDate(e.target.value)} />
            </div>
            <div>
              <label className="fb-lbl">Beleg- / Rechnungs-Referenz</label>
              <input
                type="text"
                className="fb-in"
                value={txRefCode}
                onChange={(e) => setTxRefCode(e.target.value)}
                placeholder="z.B. RE202612-001"
              />
            </div>
            <div>
              <label className="fb-lbl">Herkunfts-Organ</label>
              <select className="fb-in" value={txOrgan} onChange={(e) => setTxOrgan(e.target.value)}>
                {Object.entries(ORGAN_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="fb-lbl">Beleg-Link / PDF-URL (optional)</label>
              <input
                type="url"
                className="fb-in"
                value={txDocUrl}
                onChange={(e) => setTxDocUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="fb-lbl">Buchungstext / Beschreibung</label>
              <input
                type="text"
                className="fb-in"
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
                placeholder="Verwendungszweck, Lieferant oder Mandant..."
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="fb-btn" onClick={resetTxForm}>
              Abbrechen
            </button>
            <button type="submit" disabled={saving} className="fb-btn fb-btn-pri">
              {saving ? 'Speichert...' : 'Buchung speichern'}
            </button>
          </div>
        </form>
      )}

      {/* FILTER-LEISTE */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '0.75rem',
          marginBottom: '1.15rem',
        }}
      >
        <input
          type="search"
          className="fb-in"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Nummer, Kunde, Ref., Kategorie oder Text suchen..."
        />
        {subTab === 'billing' ? (
          <>
            <select className="fb-in" value={docCatFilter} onChange={(e) => setDocCatFilter(e.target.value)}>
              <option value="all">Alle Belegarten</option>
              <option value="rechnung">Nur Rechnungen</option>
              <option value="angebot">Nur Angebote</option>
            </select>
            <select className="fb-in" value={docPayFilter} onChange={(e) => setDocPayFilter(e.target.value)}>
              <option value="all">Alle Zahlungsstatus</option>
              <option value="offen">Nur Offen</option>
              <option value="bezahlt">Nur Bezahlt</option>
            </select>
          </>
        ) : (
          <>
            <select
              className="fb-in"
              value={txReviewFilter}
              onChange={(e) =>
                setTxReviewFilter(e.target.value as 'all' | 'pending_review' | 'approved' | 'rejected')
              }
            >
              <option value="all">Alle Prüfbelege &amp; Buchungen</option>
              <option value="pending_review">Offene Prüfbelege (Mail)</option>
              <option value="approved">In Buchhaltung übernommen</option>
              <option value="rejected">Abgelehnt / Strittig</option>
            </select>
            <select className="fb-in" value={txDirFilter} onChange={(e) => setTxDirFilter(e.target.value)}>
              <option value="all">Einnahmen &amp; Ausgaben</option>
              <option value="income">Nur Einnahmen</option>
              <option value="expense">Nur Ausgaben</option>
            </select>
            <select className="fb-in" value={txStatusFilter} onChange={(e) => setTxStatusFilter(e.target.value)}>
              <option value="all">Alle Zahlungsstatus</option>
              <option value="paid">Nur Bezahlt</option>
              <option value="open">Nur Offen</option>
              <option value="pending_invoice">Noch abzurechnen</option>
            </select>
          </>
        )}
      </div>

      {/* LISTE 1: BELEGE (SONAR_BILLING_DOCUMENTS) */}
      {loading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--mgmt-muted, #475569)' }}>
          Lade Finanz- und Rechnungsdaten...
        </div>
      ) : subTab === 'billing' ? (
        filteredDocs.length === 0 ? (
          <div
            style={{
              padding: '2.5rem',
              textAlign: 'center',
              color: 'var(--mgmt-muted, #475569)',
              background: 'var(--mgmt-bg, #F4F3EE)',
              border: '1px solid var(--mgmt-border, #D6DCE5)',
              borderRadius: '12px',
            }}
          >
            Noch keine Angebote oder Ausgangsrechnungen in dieser Ansicht vorhanden.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {filteredDocs.map((doc) => {
              const isPaid = String(doc.zahlungs_status).toLowerCase() === 'bezahlt';
              const isOffer = doc.doc_category === 'angebot';
              const hasUsageStatement = !isOffer && Boolean(doc.customer_user_id || doc.billing_period_key);
              const isStatementBusy = statementBusyDocId === doc.id;
              return (
                <div
                  key={doc.id}
                  className="fb-row"
                  style={{
                    borderLeft: `4px solid ${
                      isOffer || isPaid ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)'
                    }`,
                  }}
                >
                  <div className="fb-between">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span
                        className="fb-badge"
                        style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                      >
                        {doc.rechnungs_nummer}
                      </span>
                      <span
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          color: isOffer || isPaid ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)',
                        }}
                      >
                        {isOffer ? 'Angebot' : isPaid ? 'Bezahlt' : 'Offen'}
                      </span>
                      {doc.dauerauftrag_referenz && (
                        <span
                          className="fb-badge"
                          style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.72rem' }}
                          title="Feste Dauerauftrags-Referenz für Überweisung ohne Stripe"
                        >
                          Dauerauftrag-Ref: {doc.dauerauftrag_referenz}
                        </span>
                      )}
                      {doc.gobd_locked_at && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--mgmt-muted, #475569)', fontWeight: 600 }} title="GoBD-festgeschrieben">
                          GoBD
                        </span>
                      )}
                      <span style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted, #475569)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                        {ORGAN_LABELS[doc.source_organ] || doc.source_organ} ·{' '}
                        {new Date(doc.rechnungs_datum).toLocaleDateString('de-DE')}
                      </span>
                    </div>

                    <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--mgmt-text, #121722)' }}>
                      {formatEur(Number(doc.brutto_betrag))} €{' '}
                      <span style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted, #475569)', fontWeight: 500 }}>
                        ({formatEur(Number(doc.netto_betrag))} € netto)
                      </span>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--mgmt-text, #121722)' }}>
                    {doc.kunde_name}
                    {doc.kunden_nummer && (
                      <span
                        style={{
                          marginLeft: '0.5rem',
                          fontSize: '0.78rem',
                          color: 'var(--mgmt-muted, #475569)',
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        }}
                      >
                        [{doc.kunden_nummer}]
                      </span>
                    )}
                  </div>

                  <div className="fb-between" style={{ paddingTop: '0.4rem', borderTop: '1px solid var(--mgmt-border, #D6DCE5)' }}>
                    <span style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)' }}>
                      {doc.faellig_am ? `Fällig: ${new Date(doc.faellig_am).toLocaleDateString('de-DE')} · ` : ''}
                      Actor: {doc.actor_email || 'System'}
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {doc.dokument_url && (
                        <a
                          href={doc.dokument_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="fb-chip"
                        >
                          Original-PDF
                        </a>
                      )}
                      <button type="button" className="fb-chip" onClick={() => handleOpenPrintView(doc)}>
                        Belegansicht
                      </button>
                      {!isOffer && (
                        <button
                          type="button"
                          className="fb-chip"
                          onClick={() => handleDownloadZugferdXml(doc)}
                        >
                          ZUGFeRD-XML
                        </button>
                      )}
                      {hasUsageStatement && (
                        <>
                          <button
                            type="button"
                            disabled={isStatementBusy}
                            className="fb-chip"
                            onClick={() => handleExportUsageStatement(doc, 'print')}
                            title="Optionale Einzelnachweis-Beilage (KI-Nutzung & Zusatzpakete) als druckfertige PDF-Anlage öffnen"
                          >
                            {isStatementBusy ? 'Lädt...' : 'Einzelnachweis (PDF)'}
                          </button>
                          <button
                            type="button"
                            disabled={isStatementBusy}
                            className="fb-chip"
                            onClick={() => handleExportUsageStatement(doc, 'csv')}
                            title="Einzelnachweis-Beilage als 1-Klick-CSV exportieren"
                          >
                            Nachweis-CSV
                          </button>
                        </>
                      )}
                      {isOffer ? (
                        <button
                          type="button"
                          className="fb-chip fb-chip-pri"
                          onClick={() => handleConvertOfferToInvoice(doc)}
                        >
                          In Rechnung wandeln
                        </button>
                      ) : (
                        !isPaid && (
                          <button
                            type="button"
                            className="fb-chip fb-chip-pri"
                            onClick={() => handleMarkDocPaidAndBook(doc)}
                          >
                            Als bezahlt buchen
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : /* LISTE 2: CASHFLOW-BUCHUNGEN & PRÜFBELEGE (TRANSACTIONS) */
      filteredTxs.length === 0 ? (
        <div
          style={{
            padding: '2.5rem',
            textAlign: 'center',
            color: 'var(--mgmt-muted, #475569)',
            background: 'var(--mgmt-bg, #F4F3EE)',
            border: '1px solid var(--mgmt-border, #D6DCE5)',
            borderRadius: '12px',
          }}
        >
          Noch keine Cashflow-Buchungen oder Prüfbelege in dieser Filteransicht vorhanden.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {filteredTxs.map((tx) => {
            const isIncome = tx.direction !== 'expense';
            const isPendingReview = tx.review_status === 'pending_review';
            const isRejected = tx.review_status === 'rejected';
            const isBusy = reviewBusyId === tx.id;
            const isEditingReview = editingReviewId === tx.id;

            const borderCol = isPendingReview
              ? 'var(--mgmt-orange, #C2410C)'
              : isRejected
                ? 'var(--mgmt-border, #D6DCE5)'
                : isIncome
                  ? 'var(--mgmt-blue, #0F3D6E)'
                  : 'var(--mgmt-orange, #C2410C)';

            return (
              <div
                key={tx.id}
                className="fb-row"
                style={{
                  borderLeft: `4px solid ${borderCol}`,
                  opacity: isRejected ? 0.72 : 1,
                }}
              >
                <div className="fb-between">
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className={`fb-badge ${isPendingReview || !isIncome ? 'fb-badge-alert' : ''}`}>
                      {tx.category}
                    </span>

                    {isPendingReview ? (
                      <span style={{ fontSize: '0.78rem', color: 'var(--mgmt-orange, #C2410C)', fontWeight: 700 }}>
                        Prüfbeleg aus Posteingang (Freigabe offen)
                      </span>
                    ) : isRejected ? (
                      <span style={{ fontSize: '0.78rem', color: 'var(--mgmt-orange, #C2410C)', fontWeight: 700 }}>
                        Abgelehnt / Strittig (nicht gebucht)
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: '0.78rem',
                          color: tx.status === 'paid' ? 'var(--mgmt-blue, #0F3D6E)' : 'var(--mgmt-orange, #C2410C)',
                          fontWeight: 700,
                        }}
                      >
                        {tx.status === 'paid' ? 'Bezahlt' : tx.status === 'open' ? 'Offen' : tx.status}
                      </span>
                    )}

                    <span style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted, #475569)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                      {tx.booking_date ? new Date(tx.booking_date).toLocaleDateString('de-DE') : ''}
                      {tx.reference_code ? ` · Ref: ${tx.reference_code}` : ''}
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: '1.06rem',
                      fontWeight: 800,
                      color: isRejected
                        ? 'var(--mgmt-muted, #475569)'
                        : isIncome
                          ? 'var(--mgmt-blue, #0F3D6E)'
                          : 'var(--mgmt-orange, #C2410C)',
                    }}
                  >
                    {isIncome ? '+' : '-'}
                    {formatEur(Number(tx.amount))} €
                  </div>
                </div>

                {tx.description && (
                  <div style={{ fontSize: '0.88rem', color: 'var(--mgmt-text, #121722)' }}>{tx.description}</div>
                )}
                {isRejected && tx.rejection_reason && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-orange, #C2410C)' }}>
                    Grund / Vermerk: {tx.rejection_reason}
                  </div>
                )}

                {/* STUFE 4.1b: INLINE-PRÜFMASKE FÜR PRÜFBELEGE AUS DEM POSTEINGANG */}
                {isPendingReview && isEditingReview && (
                  <div
                    style={{
                      padding: '0.9rem',
                      borderRadius: '10px',
                      background: 'var(--mgmt-surface, #FDFCF9)',
                      border: '1px solid var(--mgmt-orange, #C2410C)',
                      display: 'grid',
                      gap: '0.65rem',
                    }}
                  >
                    <div className="fb-grid">
                      <div>
                        <label className="fb-lbl">Geprüfter Betrag (EUR)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="fb-in"
                          value={reviewAmountDraft}
                          onChange={(e) => setReviewAmountDraft(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="fb-lbl">Buchungs-Kategorie</label>
                        <select
                          className="fb-in"
                          value={reviewCategoryDraft}
                          onChange={(e) => setReviewCategoryDraft(e.target.value)}
                        >
                          {TX_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="fb-lbl">Grund bei Ablehnung / Strittig</label>
                        <input
                          type="text"
                          className="fb-in"
                          value={reviewReasonDraft}
                          onChange={(e) => setReviewReasonDraft(e.target.value)}
                          placeholder="z. B. Unberechtigte Forderung / Kein Auftrag"
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <button type="button" className="fb-chip" onClick={() => setEditingReviewId(null)}>
                        Abbrechen
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="fb-chip fb-chip-alert"
                        onClick={() =>
                          handleRejectReviewBeleg(
                            tx,
                            reviewReasonDraft || 'Strittige Forderung',
                            tx.source_organ === 'sonar_cockpit'
                          )
                        }
                      >
                        Strittig &amp; ggf. in Cockpit öffnen
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="fb-btn fb-btn-pri"
                        onClick={() =>
                          handleApproveReviewBeleg(
                            tx,
                            parseEuroNumber(reviewAmountDraft),
                            reviewCategoryDraft
                          )
                        }
                      >
                        Geprüft übernehmen
                      </button>
                    </div>
                  </div>
                )}

                <div className="fb-between" style={{ paddingTop: '0.38rem', borderTop: '1px solid var(--mgmt-border, #D6DCE5)' }}>
                  <span style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)' }}>
                    Quelle: {ORGAN_LABELS[tx.source_organ || 'managercockpit'] || tx.source_organ} · Actor:{' '}
                    {tx.actor_email || 'System'}
                  </span>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {tx.document_url && (
                      <a
                        href={tx.document_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fb-chip"
                      >
                        Beleg
                      </a>
                    )}

                    {isPendingReview ? (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          className="fb-chip fb-chip-pri"
                          onClick={() => handleApproveReviewBeleg(tx)}
                        >
                          In Buchhaltung übernehmen
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          className="fb-chip"
                          onClick={() =>
                            isEditingReview ? setEditingReviewId(null) : openReviewEditor(tx)
                          }
                        >
                          Betrag/Kategorie
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          className="fb-chip fb-chip-alert"
                          onClick={() => handleRejectReviewBeleg(tx, 'Strittig / Abgelehnt', false)}
                        >
                          Ablehnen / Strittig
                        </button>
                      </>
                    ) : (
                      <>
                        {!isRejected && (
                          <button type="button" className="fb-chip" onClick={() => handleToggleTxStatus(tx)}>
                            {tx.status === 'paid' ? 'Auf Offen' : 'Bezahlt'}
                          </button>
                        )}
                        <button type="button" className="fb-chip" onClick={() => openEditTx(tx)}>
                          Bearbeiten
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
