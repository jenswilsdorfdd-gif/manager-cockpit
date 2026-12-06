import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';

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
  booking_date: string;
  reference_code: string | null;
  source_organ: string | null;
  document_url: string | null;
  created_at: string | null;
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
  epicstay: 'EpicStay',
  radar: 'SONAR Radar',
};

const finStyles = `
  .fb-wrap { padding: 2rem; background: #111827; border-radius: 16px; min-height: 74vh; color: #f9fafb; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.5); border-top: 4px solid #6366f1; }
  .fb-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.85rem; }
  .fb-tabs { display: flex; gap: 0.55rem; flex-wrap: wrap; margin: 1.25rem 0; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 0.85rem; }
  .fb-tab { padding: 0.55rem 1.05rem; border-radius: 8px; font-weight: 700; font-size: 0.85rem; cursor: pointer; background: rgba(31,41,55,0.65); color: #cbd5e1; border: 1px solid rgba(255,255,255,0.1); }
  .fb-tab-active { background: #4f46e5; color: #ffffff; border-color: #818cf8; }
  .fb-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 0.85rem; margin-bottom: 1.3rem; }
  .fb-kpi { padding: 0.95rem 1.1rem; border-radius: 12px; background: rgba(31,41,55,0.6); border: 1px solid rgba(255,255,255,0.08); }
  .fb-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.8rem; }
  .fb-in { width: 100%; padding: 0.6rem 0.8rem; border-radius: 8px; background: #0b0f19; color: #f9fafb; border: 1px solid rgba(255,255,255,0.16); font-size: 0.86rem; box-sizing: border-box; }
  .fb-lbl { display: block; font-size: 0.75rem; color: #cbd5e1; margin-bottom: 0.25rem; font-weight: 600; }
  .fb-btn { padding: 0.55rem 0.95rem; border-radius: 8px; font-weight: 600; font-size: 0.84rem; cursor: pointer; border: 1px solid rgba(255,255,255,0.14); background: #1f2937; color: #e5e7eb; }
  .fb-btn-pri { background: #4f46e5; color: #fff; border: none; font-weight: 700; }
  .fb-chip { padding: 0.32rem 0.65rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer; background: #111827; color: #e2e8f0; border: 1px solid rgba(255,255,255,0.14); text-decoration: none; display: inline-flex; align-items: center; gap: 0.3rem; }
  .fb-row { padding: 1.05rem 1.2rem; border-radius: 12px; background: #1f2937; border: 1px solid rgba(255,255,255,0.07); display: flex; flex-direction: column; gap: 0.55rem; }
  .fb-in:focus-visible, .fb-btn:focus-visible, .fb-chip:focus-visible, .fb-tab:focus-visible { outline: 2px solid #00E5FF !important; outline-offset: 2px !important; }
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

function buildZugferdEn16931Xml(doc: SonarBillingDocument, sellerName: string): string {
  const issueYmd = isoToCompactYmd(doc.rechnungs_datum);
  const dueYmd = isoToCompactYmd(doc.faellig_am || doc.rechnungs_datum);
  const items = Array.isArray(doc.positionen) && doc.positionen.length > 0
    ? doc.positionen
    : [{ id: '1', bezeichnung: doc.rechnungs_nummer, details: '', menge: 1, einzelpreis: Number(doc.netto_betrag) }];

  const addrLines = String(doc.kunde_adresse || '').split('\n');
  const buyerStreet = addrLines[1] || addrLines[0] || '';
  const buyerCityRow = addrLines[2] || '';
  const buyerZip = buyerCityRow.replace(/[^0-9]/g, '').trim();
  const buyerCity = buyerCityRow.replace(/[0-9]/g, '').trim();
  const taxRate = Number(doc.steuer_satz ?? 19);
  const taxCat = taxRate > 0 ? 'S' : 'Z';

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
      <ram:SellerTradeParty><ram:Name>${escapeXml(sellerName)}</ram:Name></ram:SellerTradeParty>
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
      <ram:PaymentReference>${escapeXml(doc.rechnungs_nummer)}</ram:PaymentReference>
      <ram:InvoiceCurrencyCode>${escapeXml(doc.waehrung || 'EUR')}</ram:InvoiceCurrencyCode>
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

export default function FinanceAndBillingCenter({ onDataChanged }: { onDataChanged?: () => void }) {
  const { activeWorkspaceId, activeWorkspace, actorId, actorEmail, actorName } = useManagement();
  const wsId = activeWorkspaceId || HQ_WORKSPACE_ID;

  const [subTab, setSubTab] = useState<'billing' | 'ledger'>('billing');
  const [docs, setDocs] = useState<SonarBillingDocument[]>([]);
  const [txs, setTxs] = useState<ManagementTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Filter Belege & Cashflow
  const [docCatFilter, setDocCatFilter] = useState('all');
  const [docPayFilter, setDocPayFilter] = useState('all');
  const [txDirFilter, setTxDirFilter] = useState('all');
  const [txStatusFilter, setTxStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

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
      const [docsRes, txRes] = await Promise.all([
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
      ]);

      if (docsRes.error) throw docsRes.error;
      if (txRes.error) throw txRes.error;

      setDocs((docsRes.data as SonarBillingDocument[]) || []);
      setTxs((txRes.data as ManagementTransaction[]) || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Finanz- und Rechnungsdaten konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, [wsId]);

  useEffect(() => {
    loadFinanceData();
  }, [loadFinanceData]);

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
    setFaelligAm(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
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
        `✓ ${docCategory === 'angebot' ? 'Angebot' : 'Rechnung'} ${payload.rechnungs_nummer} erfolgreich gespeichert.`
      );
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Beleg konnte nicht gespeichert werden.');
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

      // Duplikatsicher ins Cashflow-Journal spiegeln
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
        `✓ Rechnung ${doc.rechnungs_nummer} als bezahlt markiert und im Cashflow-Journal verbucht.`
      );
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Zahlungsverbuchung fehlgeschlagen.');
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
      setFeedbackMsg(`✓ Angebot ${offer.rechnungs_nummer} wurde als Rechnung ${newInvNr} angelegt.`);
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Umwandlung in Rechnung fehlgeschlagen.');
    }
  };

  const handleDownloadZugferdXml = (doc: SonarBillingDocument) => {
    const xml = buildZugferdEn16931Xml(doc, activeWorkspace?.name || 'SONAR HQ');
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
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${i + 1}</td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;"><strong>${escapeXml(
            it.bezeichnung
          )}</strong><br/><small style="color:#4b5563">${escapeXml(it.details)}</small></td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">${it.menge}</td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">${formatEur(
            Number(it.einzelpreis)
          )} €</td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">${formatEur(
            Number(it.menge) * Number(it.einzelpreis)
          )} €</td>
        </tr>`
      )
      .join('');

    const titleLabel = doc.doc_category === 'angebot' ? 'ANGEBOT' : 'RECHNUNG';
    win.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"/><title>${escapeXml(
      doc.rechnungs_nummer
    )}</title></head><body style="font-family:system-ui,sans-serif;padding:40px;color:#111827;max-width:780px;margin:0 auto;">
      <div style="display:flex;justify-content:space-between;border-bottom:2px solid #1e293b;padding-bottom:16px;margin-bottom:24px;">
        <div><h1 style="margin:0;font-size:22px;color:#1e293b;">${titleLabel} ${escapeXml(
          doc.rechnungs_nummer
        )}</h1><div style="font-size:12px;color:#64748b;margin-top:4px;">${escapeXml(
          activeWorkspace?.name || 'SONAR HQ'
        )}</div></div>
        <div style="text-align:right;font-size:13px;">Datum: <strong>${new Date(
          doc.rechnungs_datum
        ).toLocaleDateString('de-DE')}</strong>${
          doc.faellig_am
            ? `<br/>Fällig bis: <strong>${new Date(doc.faellig_am).toLocaleDateString('de-DE')}</strong>`
            : ''
        }</div>
      </div>
      <div style="white-space:pre-line;font-size:14px;margin-bottom:28px;background:#f8fafc;padding:14px;border-radius:8px;"><strong>Empfänger:</strong>
${escapeXml(
        doc.kunde_adresse || doc.kunde_name
      )}${doc.kunde_ust_id ? `
USt-IdNr.: ${escapeXml(doc.kunde_ust_id)}` : ''}</div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:24px;">
        <thead><tr style="background:#f1f5f9;text-align:left;"><th style="padding:8px;">Pos.</th><th style="padding:8px;">Leistung</th><th style="padding:8px;text-align:right;">Menge</th><th style="padding:8px;text-align:right;">Einzel</th><th style="padding:8px;text-align:right;">Gesamt</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="margin-left:auto;max-width:280px;font-size:14px;">
        <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Netto:</span><span>${formatEur(
          Number(doc.netto_betrag)
        )} €</span></div>
        <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>USt. (${
          doc.steuer_satz
        }%):</span><span>${formatEur(Number(doc.steuer_betrag))} €</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:2px solid #111827;font-weight:800;font-size:16px;"><span>Zahlbetrag:</span><span>${formatEur(
          Number(doc.zahlbetrag)
        )} €</span></div>
      </div>
      ${doc.notizen ? `<p style="margin-top:24px;font-size:12px;color:#475569;">${escapeXml(doc.notizen)}</p>` : ''}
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
        await logAudit('finance', 'update_tx', editingTxId, `Buchung aktualisiert: ${formatEur(payload.amount)} € (${payload.category})`);
      } else {
        const { data, error } = await supabase.from('transactions').insert([payload]).select('id').single();
        if (error) throw error;
        await logAudit('finance', 'create_tx', data?.id || null, `${payload.direction === 'income' ? 'Einnahme' : 'Ausgabe'} gebucht: ${formatEur(payload.amount)} € (${payload.category})`);
      }
      resetTxForm();
      await loadFinanceData();
      onDataChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Buchung konnte nicht gespeichert werden.');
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
      await logAudit('finance', 'status_tx', tx.id, `Buchung "${tx.description || tx.category}" auf ${nextStatus} gesetzt`);
      await loadFinanceData();
      onDataChanged?.();
    }
  };

  const handleExportCsv = () => {
    const header = 'Datum;Typ;Status;Betrag_EUR;Kategorie;Referenz;Quelle;Beschreibung\n';
    const body = txs
      .map((t) =>
        [
          t.booking_date,
          t.direction === 'income' ? 'Einnahme' : 'Ausgabe',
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

  // --- DEDUPLIZIERTE LIVE-KENNZAHLEN ---
  const bookedRefCodes = new Set(txs.map((t) => t.reference_code).filter(Boolean));
  const paidIncomeTxSum = txs
    .filter((t) => t.direction === 'income' && t.status === 'paid')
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
    .filter((t) => t.direction === 'income' && t.status === 'open' && !t.reference_code)
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalOpenReceivables = openReceivablesDocs + openIncomeTxSum;

  const foerderVolume = docs
    .filter((d) => d.source_organ === 'foerdercockpit' && d.doc_category === 'rechnung')
    .reduce((s, d) => s + Number(d.brutto_betrag || 0), 0);

  const totalExpenses = txs
    .filter((t) => t.direction === 'expense' && t.status !== 'cancelled')
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  const filteredDocs = docs.filter((d) => {
    if (docCatFilter !== 'all' && d.doc_category !== docCatFilter) return false;
    if (docPayFilter !== 'all' && String(d.zahlungs_status).toLowerCase() !== docPayFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!`${d.rechnungs_nummer} ${d.kunde_name} ${d.kunden_nummer || ''}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const filteredTxs = txs.filter((t) => {
    if (txDirFilter !== 'all' && t.direction !== txDirFilter) return false;
    if (txStatusFilter !== 'all' && t.status !== txStatusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!`${t.category} ${t.description || ''} ${t.reference_code || ''}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="fade-in fb-wrap">
      <style>{finStyles}</style>

      <div className="fb-between">
        <div>
          <h2 style={{ margin: 0, color: '#818cf8', fontSize: '1.7rem' }}>
            💰 SONAR Buchhaltung, Angebote &amp; ZUGFeRD-Rechnungen
          </h2>
          <span style={{ fontSize: '0.8rem', color: '#9ca3af', fontFamily: 'monospace' }}>
            Workspace: {activeWorkspace?.name || 'SONAR HQ'} • Eigene Beleg- &amp; Cashflow-Zentrale (ohne Lexoffice)
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button type="button" className="fb-btn" onClick={loadFinanceData}>
            ↻ Aktualisieren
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
            style={{ borderColor: '#34d399', color: '#6ee7b7' }}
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

      {/* Live-KPI-Kacheln */}
      <div className="fb-kpis" style={{ marginTop: '1.25rem' }}>
        <div className="fb-kpi">
          <div style={{ fontSize: '0.74rem', color: '#9ca3af', textTransform: 'uppercase' }}>
            Bezahlter Umsatz (Ist)
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#4ade80', marginTop: '0.2rem' }}>
            {formatEur(totalPaidRevenue)} €
          </div>
        </div>
        <div className="fb-kpi">
          <div style={{ fontSize: '0.74rem', color: '#9ca3af', textTransform: 'uppercase' }}>
            Offene Forderungen
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#fbbf24', marginTop: '0.2rem' }}>
            {formatEur(totalOpenReceivables)} €
          </div>
        </div>
        <div className="fb-kpi">
          <div style={{ fontSize: '0.74rem', color: '#9ca3af', textTransform: 'uppercase' }}>
            Fördercockpit-Rechnungen
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#38bdf8', marginTop: '0.2rem' }}>
            {formatEur(foerderVolume)} €
          </div>
        </div>
        <div className="fb-kpi">
          <div style={{ fontSize: '0.74rem', color: '#9ca3af', textTransform: 'uppercase' }}>
            Ausgaben / Netto-Ergebnis
          </div>
          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f43f5e', marginTop: '0.25rem' }}>
            -{formatEur(totalExpenses)} €{' '}
            <span style={{ color: '#cbd5e1', fontSize: '0.82rem' }}>
              (Saldo: {formatEur(totalPaidRevenue - totalExpenses)} €)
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
          📄 Angebote &amp; Ausgangsrechnungen ({docs.length})
        </button>
        <button
          type="button"
          className={`fb-tab ${subTab === 'ledger' ? 'fb-tab-active' : ''}`}
          onClick={() => setSubTab('ledger')}
        >
          💶 Cashflow- &amp; Buchungsjournal ({txs.length})
        </button>
        {txs.length > 0 && (
          <button type="button" className="fb-btn" style={{ marginLeft: 'auto' }} onClick={handleExportCsv}>
            ⬇ CSV-Export (Steuer)
          </button>
        )}
      </div>

      {feedbackMsg && (
        <div
          style={{
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            background: 'rgba(16,185,129,0.16)',
            border: '1px solid rgba(16,185,129,0.4)',
            color: '#6ee7b7',
            fontSize: '0.86rem',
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
            background: 'rgba(239,68,68,0.18)',
            border: '1px solid rgba(239,68,68,0.45)',
            color: '#fca5a5',
            fontSize: '0.86rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* FORMULAR: NEUES ANGEBOT / NEUE RECHNUNG */}
      {showDocForm && subTab === 'billing' && (
        <form
          onSubmit={handleSaveBillingDoc}
          style={{
            marginBottom: '1.5rem',
            padding: '1.35rem',
            borderRadius: '12px',
            background: '#1f2937',
            border: '1px solid rgba(129,140,248,0.5)',
            display: 'grid',
            gap: '0.95rem',
          }}
        >
          <div className="fb-between">
            <h3 style={{ margin: 0, fontSize: '1.08rem', color: '#a5b4fc' }}>
              {docCategory === 'angebot' ? 'Neues B2B-Angebot erstellen' : 'Neue Ausgangsrechnung erstellen'}
            </h3>
            <button type="button" className="fb-chip" onClick={() => setShowDocForm(false)}>
              ✕ Schließen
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
                onChange={(e) => setRechnungsArt(e.target.value as 'standard' | 'erstrechnung' | 'schlussrechnung')}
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
              <label className="fb-lbl">Kundennummer</label>
              <input
                type="text"
                className="fb-in"
                value={kundenNummer}
                onChange={(e) => setKundenNummer(e.target.value)}
                placeholder="z.B. AB-00015"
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
            <strong style={{ fontSize: '0.84rem', color: '#c7d2fe' }}>Leistungspositionen</strong>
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
                    className="fb-chip"
                    style={{ color: '#fca5a5' }}
                    onClick={() => setLineItems((prev) => prev.filter((p) => p.id !== item.id))}
                  >
                    ✕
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

          <div className="fb-between" style={{ paddingTop: '0.6rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ fontSize: '0.9rem', color: '#e2e8f0' }}>
              Netto: <strong>{formatEur(sumFormNetto)} €</strong> • USt.:{' '}
              <strong>{formatEur(sumFormTax)} €</strong> • Brutto:{' '}
              <strong style={{ color: '#818cf8' }}>{formatEur(sumFormBrutto)} €</strong>
            </div>
            <button type="submit" disabled={saving} className="fb-btn fb-btn-pri">
              {saving ? 'Speichert...' : `${docCategory === 'angebot' ? 'Angebot' : 'Rechnung'} jetzt speichern`}
            </button>
          </div>
        </form>
      )}

      {/* FORMULAR: CASHFLOW EIN-/AUSGABE */}
      {showTxForm && subTab === 'ledger' && (
        <form
          onSubmit={handleSaveTx}
          style={{
            marginBottom: '1.5rem',
            padding: '1.35rem',
            borderRadius: '12px',
            background: '#1f2937',
            border: '1px solid rgba(52,211,153,0.45)',
            display: 'grid',
            gap: '0.9rem',
          }}
        >
          <div className="fb-between">
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#6ee7b7' }}>
              {editingTxId ? 'Buchung bearbeiten' : 'Neue Einnahme / Ausgabe erfassen'}
            </h3>
            <button type="button" className="fb-chip" onClick={resetTxForm}>
              ✕ Schließen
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
                <option value="income">➕ Einnahme (Zufluss)</option>
                <option value="expense">➖ Ausgabe (Abfluss / Kosten)</option>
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
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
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
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.75rem',
          marginBottom: '1.15rem',
        }}
      >
        <input
          type="search"
          className="fb-in"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="🔍 Nummer, Kunde, Kategorie oder Text suchen..."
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
            <select className="fb-in" value={txDirFilter} onChange={(e) => setTxDirFilter(e.target.value)}>
              <option value="all">Einnahmen &amp; Ausgaben</option>
              <option value="income">Nur Einnahmen</option>
              <option value="expense">Nur Ausgaben</option>
            </select>
            <select className="fb-in" value={txStatusFilter} onChange={(e) => setTxStatusFilter(e.target.value)}>
              <option value="all">Alle Status</option>
              <option value="paid">Nur Bezahlt</option>
              <option value="open">Nur Offen</option>
              <option value="pending_invoice">Noch abzurechnen</option>
            </select>
          </>
        )}
      </div>

      {/* LISTE 1: BELEGE (SONAR_BILLING_DOCUMENTS) */}
      {loading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: '#9ca3af' }}>
          Lade Finanz- und Rechnungsdaten...
        </div>
      ) : subTab === 'billing' ? (
        filteredDocs.length === 0 ? (
          <div style={{ padding: '2.5rem', textAlign: 'center', color: '#9ca3af', background: 'rgba(31,41,55,0.4)', borderRadius: '12px' }}>
            Noch keine Angebote oder Ausgangsrechnungen in dieser Ansicht vorhanden.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {filteredDocs.map((doc) => {
              const isPaid = String(doc.zahlungs_status).toLowerCase() === 'bezahlt';
              const isOffer = doc.doc_category === 'angebot';
              return (
                <div
                  key={doc.id}
                  className="fb-row"
                  style={{ borderLeft: `4px solid ${isOffer ? '#38bdf8' : isPaid ? '#4ade80' : '#fbbf24'}` }}
                >
                  <div className="fb-between">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          padding: '0.18rem 0.55rem',
                          borderRadius: '6px',
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          background: isOffer ? 'rgba(56,189,248,0.18)' : 'rgba(129,140,248,0.2)',
                          color: isOffer ? '#7dd3fc' : '#c7d2fe',
                          fontFamily: 'monospace',
                        }}
                      >
                        {doc.rechnungs_nummer}
                      </span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: isPaid ? '#4ade80' : '#fbbf24' }}>
                        ● {isOffer ? 'Angebot' : isPaid ? 'Bezahlt' : 'Offen'}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#9ca3af', fontFamily: 'monospace' }}>
                        {ORGAN_LABELS[doc.source_organ] || doc.source_organ} •{' '}
                        {new Date(doc.rechnungs_datum).toLocaleDateString('de-DE')}
                      </span>
                    </div>

                    <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#ffffff' }}>
                      {formatEur(Number(doc.brutto_betrag))} €{' '}
                      <span style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 500 }}>
                        ({formatEur(Number(doc.netto_betrag))} € netto)
                      </span>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.94rem', fontWeight: 700 }}>
                    {doc.kunde_name}
                    {doc.kunden_nummer && (
                      <span style={{ marginLeft: '0.5rem', fontSize: '0.78rem', color: '#9ca3af', fontFamily: 'monospace' }}>
                        [{doc.kunden_nummer}]
                      </span>
                    )}
                  </div>

                  <div className="fb-between" style={{ paddingTop: '0.4rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <span style={{ fontSize: '0.73rem', color: '#6b7280' }}>
                      {doc.faellig_am ? `Fällig: ${new Date(doc.faellig_am).toLocaleDateString('de-DE')} • ` : ''}
                      Actor: {doc.actor_email || 'System'}
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {doc.dokument_url && (
                        <a href={doc.dokument_url} target="_blank" rel="noopener noreferrer" className="fb-chip" style={{ color: '#7dd3fc' }}>
                          📎 Original-PDF
                        </a>
                      )}
                      <button type="button" className="fb-chip" onClick={() => handleOpenPrintView(doc)}>
                        🖨 Belegansicht
                      </button>
                      {!isOffer && (
                        <button type="button" className="fb-chip" style={{ color: '#c7d2fe' }} onClick={() => handleDownloadZugferdXml(doc)}>
                          ⬇ ZUGFeRD-XML
                        </button>
                      )}
                      {isOffer ? (
                        <button
                          type="button"
                          className="fb-chip"
                          style={{ color: '#6ee7b7', borderColor: 'rgba(16,185,129,0.4)' }}
                          onClick={() => handleConvertOfferToInvoice(doc)}
                        >
                          → In Rechnung wandeln
                        </button>
                      ) : (
                        !isPaid && (
                          <button
                            type="button"
                            className="fb-chip"
                            style={{ color: '#86efac', borderColor: 'rgba(34,197,94,0.45)', fontWeight: 700 }}
                            onClick={() => handleMarkDocPaidAndBook(doc)}
                          >
                            ✓ Als bezahlt buchen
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
      ) : /* LISTE 2: CASHFLOW-BUCHUNGEN (TRANSACTIONS) */
      filteredTxs.length === 0 ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: '#9ca3af', background: 'rgba(31,41,55,0.4)', borderRadius: '12px' }}>
          Noch keine Cashflow-Buchungen in dieser Filteransicht vorhanden.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {filteredTxs.map((tx) => {
            const isIncome = tx.direction !== 'expense';
            return (
              <div
                key={tx.id}
                className="fb-row"
                style={{ borderLeft: `4px solid ${isIncome ? '#10b981' : '#f43f5e'}` }}
              >
                <div className="fb-between">
                  <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        padding: '0.18rem 0.55rem',
                        borderRadius: '6px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        background: isIncome ? 'rgba(16,185,129,0.18)' : 'rgba(244,63,94,0.18)',
                        color: isIncome ? '#6ee7b7' : '#fda4af',
                      }}
                    >
                      {tx.category}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: tx.status === 'paid' ? '#4ade80' : '#fbbf24', fontWeight: 700 }}>
                      ● {tx.status === 'paid' ? 'Bezahlt' : tx.status === 'open' ? 'Offen' : tx.status}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: '#9ca3af', fontFamily: 'monospace' }}>
                      {tx.booking_date ? new Date(tx.booking_date).toLocaleDateString('de-DE') : ''}
                      {tx.reference_code ? ` • Ref: ${tx.reference_code}` : ''}
                    </span>
                  </div>
                  <div style={{ fontSize: '1.08rem', fontWeight: 800, color: isIncome ? '#4ade80' : '#fda4af' }}>
                    {isIncome ? '+' : '-'}
                    {formatEur(Number(tx.amount))} €
                  </div>
                </div>

                {tx.description && <div style={{ fontSize: '0.88rem', color: '#e2e8f0' }}>{tx.description}</div>}

                <div className="fb-between" style={{ paddingTop: '0.38rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                  <span style={{ fontSize: '0.73rem', color: '#6b7280' }}>
                    Quelle: {ORGAN_LABELS[tx.source_organ || 'managercockpit'] || tx.source_organ} • Actor:{' '}
                    {tx.actor_email || 'System'}
                  </span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    {tx.document_url && (
                      <a href={tx.document_url} target="_blank" rel="noopener noreferrer" className="fb-chip" style={{ color: '#7dd3fc' }}>
                        📎 Beleg
                      </a>
                    )}
                    <button type="button" className="fb-chip" onClick={() => handleToggleTxStatus(tx)}>
                      {tx.status === 'paid' ? '↺ Auf Offen' : '✓ Bezahlt'}
                    </button>
                    <button type="button" className="fb-chip" onClick={() => openEditTx(tx)}>
                      ✎ Bearbeiten
                    </button>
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
