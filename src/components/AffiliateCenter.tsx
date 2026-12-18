// src/components/AffiliateCenter.tsx
// SONAR Stufe 4.7 – Affiliate- & Empfehler-Zentrale (Flügel A, mandantenfähig)
// Partner-Stammdaten, ?ref=-Tracking-Links, Kundenzuordnungen, Provisions-Ledger & ZUGFeRD-389-Gutschriften

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';
import {
  type AffiliateCreditNoteRecord,
  downloadAffiliateCreditNoteXml,
  downloadAffiliateCreditNotesCsv,
  getCommissionTypeLabel,
  openAffiliateCreditNotePrintView,
} from '../lib/affiliateCreditNoteExport';

interface AffiliatePartner {
  id: string;
  workspace_id: string;
  partner_type: 'customer' | 'external_referrer';
  linked_user_id?: string | null;
  ref_code: string;
  display_name: string;
  contact_name?: string | null;
  email: string;
  phone?: string | null;
  address_line?: string | null;
  postal_code?: string | null;
  city?: string | null;
  country_code?: string;
  iban?: string | null;
  bic?: string | null;
  account_holder?: string | null;
  tax_id?: string | null;
  is_small_business_19_ustg: boolean;
  tax_rate_pct: number;
  setup_commission_pct: number;
  recurring_commission_pct: number;
  min_payout_eur: number;
  payout_mode: 'credit_note_389' | 'partner_invoice';
  status: 'active' | 'paused' | 'blocked';
  notes?: string | null;
  payout_data_complete?: boolean;
  attributed_count?: number;
  active_customer_count?: number;
  pending_eur?: number;
  eligible_eur?: number;
  credited_eur?: number;
  paid_out_eur?: number;
}

interface AffiliateAttribution {
  id: string;
  partner_id: string;
  partner_name?: string;
  ref_code: string;
  source_organ: string;
  customer_company_name?: string | null;
  customer_email?: string | null;
  status: 'attributed' | 'active_customer' | 'rejected_self_referral' | 'revoked';
  attributed_at: string;
  notes?: string | null;
}

interface AffiliateCommission {
  id: string;
  partner_id: string;
  partner_name?: string;
  partner_ref_code?: string;
  source_invoice_number?: string | null;
  customer_name?: string | null;
  commission_type: 'setup' | 'monthly_recurring' | 'addon' | 'bafa_referral' | 'manual_bonus';
  net_base_eur: number;
  rate_pct: number;
  commission_net_eur: number;
  status: 'pending' | 'eligible' | 'credited' | 'paid_out' | 'cancelled';
  eligible_at?: string | null;
  credit_note_number?: string | null;
  paid_out_at?: string | null;
  notes?: string | null;
  created_at: string;
}

interface UnknownRefItem {
  ref_code: string;
  lead_count: number;
  last_seen_at: string;
}

interface AffiliateSnapshot {
  partners: AffiliatePartner[];
  attributions: AffiliateAttribution[];
  commissions: AffiliateCommission[];
  credit_notes: AffiliateCreditNoteRecord[];
  unknown_refs: UnknownRefItem[];
}

interface PartnerFormState {
  id: string | null;
  partner_type: 'customer' | 'external_referrer';
  ref_code: string;
  display_name: string;
  contact_name: string;
  email: string;
  phone: string;
  address_line: string;
  postal_code: string;
  city: string;
  iban: string;
  bic: string;
  account_holder: string;
  tax_id: string;
  is_small_business_19_ustg: boolean;
  setup_commission_pct: string;
  recurring_commission_pct: string;
  min_payout_eur: string;
  status: 'active' | 'paused' | 'blocked';
  notes: string;
}

type SubTab = 'partners' | 'attributions' | 'commissions' | 'credit_notes';

const EMPTY_PARTNER_FORM: PartnerFormState = {
  id: null,
  partner_type: 'external_referrer',
  ref_code: '',
  display_name: '',
  contact_name: '',
  email: '',
  phone: '',
  address_line: '',
  postal_code: '',
  city: '',
  iban: '',
  bic: '',
  account_holder: '',
  tax_id: '',
  is_small_business_19_ustg: false,
  setup_commission_pct: '5',
  recurring_commission_pct: '10',
  min_payout_eur: '50',
  status: 'active',
  notes: '',
};

const fmtEur = (n: number | undefined | null) =>
  Number(n || 0).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtDate = (iso?: string | null) => {
  if (!iso) return '–';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toLocaleDateString('de-DE');
};

const currentMonthKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const STATUS_LABELS: Record<string, string> = {
  active: 'Aktiv',
  paused: 'Pausiert',
  blocked: 'Gesperrt',
  attributed: 'Lead zugeordnet',
  active_customer: 'Aktiver Kunde',
  rejected_self_referral: 'Self-Referral gesperrt',
  revoked: 'Widerrufen',
  pending: 'Wartet auf Zahlung',
  eligible: 'Auszahlungsreif',
  credited: 'Gutschrift erstellt',
  paid_out: 'Ausgezahlt',
  issued: 'Offen zur Überweisung',
  paid: 'Ausgezahlt',
  cancelled: 'Storniert',
};

export default function AffiliateCenter({
  onDataChanged,
}: {
  onDataChanged?: () => void;
}) {
  const { activeWorkspaceId } = useManagement();
  const wsId = activeWorkspaceId || HQ_WORKSPACE_ID;

  const [subTab, setSubTab] = useState<SubTab>('partners');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<AffiliateSnapshot>({
    partners: [],
    attributions: [],
    commissions: [],
    credit_notes: [],
    unknown_refs: [],
  });

  // Formular: Partner anlegen / bearbeiten
  const [showPartnerForm, setShowPartnerForm] = useState(false);
  const [partnerForm, setPartnerForm] = useState<PartnerFormState>(EMPTY_PARTNER_FORM);

  // Formular: Manuelle Kundenzuordnung
  const [attrPartnerId, setAttrPartnerId] = useState('');
  const [attrCompany, setAttrCompany] = useState('');
  const [attrEmail, setAttrEmail] = useState('');
  const [attrOrgan, setAttrOrgan] = useState('manual');
  const [attrNotes, setAttrNotes] = useState('');

  // Formular: Manuelle Provision
  const [commPartnerId, setCommPartnerId] = useState('');
  const [commType, setCommType] = useState<'setup' | 'monthly_recurring' | 'bafa_referral' | 'manual_bonus'>('setup');
  const [commCustomer, setCommCustomer] = useState('');
  const [commInvoiceNo, setCommInvoiceNo] = useState('');
  const [commNetBase, setCommNetBase] = useState('');
  const [commRateOverride, setCommRateOverride] = useState('');
  const [commMarkEligible, setCommMarkEligible] = useState(true);
  const [commNotes, setCommNotes] = useState('');
  const [commFilterStatus, setCommFilterStatus] = useState<string>('all');

  // Gutschriftslauf (ZUGFeRD 389)
  const [periodLabel, setPeriodLabel] = useState<string>(currentMonthKey());
  const [ignoreThreshold, setIgnoreThreshold] = useState(false);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase.rpc('hq_get_affiliate_snapshot', {
      p_workspace_id: wsId,
    });
    if (error) {
      setErrorMsg(`Affiliate-Daten konnten nicht geladen werden: ${error.message}`);
    } else if (data) {
      const parsed = data as Partial<AffiliateSnapshot>;
      setSnapshot({
        partners: Array.isArray(parsed.partners) ? parsed.partners : [],
        attributions: Array.isArray(parsed.attributions) ? parsed.attributions : [],
        commissions: Array.isArray(parsed.commissions) ? parsed.commissions : [],
        credit_notes: Array.isArray(parsed.credit_notes) ? parsed.credit_notes : [],
        unknown_refs: Array.isArray(parsed.unknown_refs) ? parsed.unknown_refs : [],
      });
    }
    setLoading(false);
  }, [wsId]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      setInfoMsg(`Link zum Kopieren: ${text}`);
    }
  };

  const openNewPartnerForm = (prefillRef = '') => {
    setPartnerForm({
      ...EMPTY_PARTNER_FORM,
      ref_code: prefillRef,
    });
    setShowPartnerForm(true);
    setSubTab('partners');
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const openEditPartnerForm = (p: AffiliatePartner) => {
    setPartnerForm({
      id: p.id,
      partner_type: p.partner_type,
      ref_code: p.ref_code,
      display_name: p.display_name,
      contact_name: p.contact_name || '',
      email: p.email,
      phone: p.phone || '',
      address_line: p.address_line || '',
      postal_code: p.postal_code || '',
      city: p.city || '',
      iban: p.iban || '',
      bic: p.bic || '',
      account_holder: p.account_holder || '',
      tax_id: p.tax_id || '',
      is_small_business_19_ustg: Boolean(p.is_small_business_19_ustg),
      setup_commission_pct: String(p.setup_commission_pct ?? 5),
      recurring_commission_pct: String(p.recurring_commission_pct ?? 10),
      min_payout_eur: String(p.min_payout_eur ?? 50),
      status: p.status,
      notes: p.notes || '',
    });
    setShowPartnerForm(true);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleSavePartner = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    const { error } = await supabase.rpc('hq_upsert_affiliate_partner', {
      p_workspace_id: wsId,
      p_partner_id: partnerForm.id,
      p_partner_type: partnerForm.partner_type,
      p_ref_code: partnerForm.ref_code,
      p_display_name: partnerForm.display_name,
      p_contact_name: partnerForm.contact_name || null,
      p_email: partnerForm.email,
      p_phone: partnerForm.phone || null,
      p_address_line: partnerForm.address_line || null,
      p_postal_code: partnerForm.postal_code || null,
      p_city: partnerForm.city || null,
      p_iban: partnerForm.iban || null,
      p_bic: partnerForm.bic || null,
      p_account_holder: partnerForm.account_holder || null,
      p_tax_id: partnerForm.tax_id || null,
      p_is_small_business_19_ustg: partnerForm.is_small_business_19_ustg,
      p_setup_commission_pct: Number(partnerForm.setup_commission_pct || 5),
      p_recurring_commission_pct: Number(partnerForm.recurring_commission_pct || 10),
      p_min_payout_eur: Number(partnerForm.min_payout_eur || 50),
      p_payout_mode: 'credit_note_389',
      p_status: partnerForm.status,
      p_notes: partnerForm.notes || null,
      p_linked_user_id: null,
    });

    if (error) {
      setErrorMsg(`Partner konnte nicht gespeichert werden: ${error.message}`);
    } else {
      setShowPartnerForm(false);
      setPartnerForm(EMPTY_PARTNER_FORM);
      setInfoMsg('Affiliate-Partner erfolgreich gespeichert.');
      await loadSnapshot();
      onDataChanged?.();
    }
    setBusy(false);
  };

  const handleLinkAttribution = async (e: FormEvent) => {
    e.preventDefault();
    if (!attrPartnerId || !attrCompany.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    const { error } = await supabase.rpc('hq_link_affiliate_attribution', {
      p_workspace_id: wsId,
      p_partner_id: attrPartnerId,
      p_customer_company_name: attrCompany.trim(),
      p_customer_email: attrEmail.trim() || null,
      p_source_organ: attrOrgan,
      p_notes: attrNotes.trim() || null,
    });

    if (error) {
      setErrorMsg(`Zuordnung fehlgeschlagen: ${error.message}`);
    } else {
      setAttrCompany('');
      setAttrEmail('');
      setAttrNotes('');
      setInfoMsg('Kundenzuordnung gespeichert. Künftige bezahlte Rechnungen lösen automatisch Provisionen aus.');
      await loadSnapshot();
      onDataChanged?.();
    }
    setBusy(false);
  };

  const handleCreateManualCommission = async (e: FormEvent) => {
    e.preventDefault();
    const baseNum = Number(commNetBase.replace(',', '.'));
    if (!commPartnerId || !commCustomer.trim() || !Number.isFinite(baseNum) || baseNum <= 0) {
      setErrorMsg('Bitte Partner, Kunde und einen gültigen Netto-Betrag größer 0 angeben.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    const parsedRate =
      commRateOverride.trim() !== '' ? Number(commRateOverride.replace(',', '.')) : null;

    const { error } = await supabase.rpc('hq_create_manual_affiliate_commission', {
      p_workspace_id: wsId,
      p_partner_id: commPartnerId,
      p_commission_type: commType,
      p_customer_name: commCustomer.trim(),
      p_net_base_eur: baseNum,
      p_rate_pct: parsedRate !== null && Number.isFinite(parsedRate) ? parsedRate : null,
      p_source_invoice_number: commInvoiceNo.trim() || null,
      p_mark_eligible: commMarkEligible,
      p_notes: commNotes.trim() || null,
    });

    if (error) {
      setErrorMsg(`Provision konnte nicht gebucht werden: ${error.message}`);
    } else {
      setCommCustomer('');
      setCommInvoiceNo('');
      setCommNetBase('');
      setCommRateOverride('');
      setCommNotes('');
      setInfoMsg('Provisionsposten erfolgreich im Ledger erfasst.');
      await loadSnapshot();
      onDataChanged?.();
    }
    setBusy(false);
  };

  const handleGenerateCreditNotes = async (singlePartnerId?: string) => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    const { data, error } = await supabase.rpc('hq_generate_affiliate_credit_notes', {
      p_workspace_id: wsId,
      p_partner_id: singlePartnerId || null,
      p_period_label: periodLabel.trim() || currentMonthKey(),
      p_ignore_threshold: ignoreThreshold,
    });

    if (error) {
      setErrorMsg(`Gutschriftslauf fehlgeschlagen: ${error.message}`);
    } else if (data) {
      const res = data as {
        created_count?: number;
        skipped_missing_tax_or_iban?: Array<{ display_name: string; eligible_sum: number }>;
        skipped_below_threshold?: Array<{
          display_name: string;
          eligible_sum: number;
          min_payout_eur: number;
        }>;
      };
      const parts: string[] = [];
      parts.push(`${res.created_count || 0} ZUGFeRD-389-Gutschrift(en) erzeugt.`);
      if (res.skipped_missing_tax_or_iban && res.skipped_missing_tax_or_iban.length > 0) {
        const names = res.skipped_missing_tax_or_iban
          .map((s) => `${s.display_name} (${fmtEur(s.eligible_sum)} €)`)
          .join(', ');
        parts.push(`Gesperrt wegen fehlender Steuer-ID/IBAN: ${names}.`);
      }
      if (res.skipped_below_threshold && res.skipped_below_threshold.length > 0) {
        const names = res.skipped_below_threshold
          .map((s) => `${s.display_name} (${fmtEur(s.eligible_sum)} € < ${fmtEur(s.min_payout_eur)} €)`)
          .join(', ');
        parts.push(`Unter Auszahlungsschwelle geparkt: ${names}.`);
      }
      setInfoMsg(parts.join(' '));
      await loadSnapshot();
      onDataChanged?.();
    }
    setBusy(false);
  };

  const handleMarkCreditNotePaid = async (cnId: string, cnNumber: string) => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    const { error } = await supabase.rpc('hq_mark_affiliate_credit_note_paid', {
      p_workspace_id: wsId,
      p_credit_note_id: cnId,
    });

    if (error) {
      setErrorMsg(`Statuswechsel für ${cnNumber} fehlgeschlagen: ${error.message}`);
    } else {
      setInfoMsg(`Gutschrift ${cnNumber} als ausgezahlt markiert.`);
      await loadSnapshot();
      onDataChanged?.();
    }
    setBusy(false);
  };

  // KPI-Summen
  const activePartnersCount = snapshot.partners.filter((p) => p.status === 'active').length;
  const totalPendingEur = snapshot.partners.reduce((s, p) => s + Number(p.pending_eur || 0), 0);
  const totalEligibleEur = snapshot.partners.reduce((s, p) => s + Number(p.eligible_eur || 0), 0);
  const totalPaidOutEur = snapshot.credit_notes
    .filter((cn) => cn.status === 'paid')
    .reduce((s, cn) => s + Number(cn.net_amount_eur || 0), 0);
  const openCreditNotesCount = snapshot.credit_notes.filter((cn) => cn.status === 'issued').length;

  const filteredCommissions =
    commFilterStatus === 'all'
      ? snapshot.commissions
      : snapshot.commissions.filter((c) => c.status === commFilterStatus);

  const cardStyle = {
    background: 'var(--mgmt-surface)',
    border: '1px solid var(--mgmt-border)',
    borderRadius: '12px',
    padding: '1.1rem 1.25rem',
    boxShadow: 'var(--mgmt-shadow)',
  };

  const inputStyle = {
    width: '100%',
    padding: '0.52rem 0.7rem',
    borderRadius: '8px',
    border: '1px solid var(--mgmt-border)',
    background: 'var(--mgmt-bg)',
    color: 'var(--mgmt-text)',
    fontSize: '0.86rem',
    boxSizing: 'border-box' as const,
  };

  const labelStyle = {
    display: 'block',
    fontSize: '0.76rem',
    fontWeight: 700,
    color: 'var(--mgmt-muted)',
    marginBottom: '0.28rem',
  };

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Kopfzeile */}
      <div
        style={{
          ...cardStyle,
          borderTop: '3px solid var(--mgmt-blue)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              color: 'var(--mgmt-blue)',
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
            }}
          >
            Flügel A · Empfehler- &amp; Affiliate-Programm (ZUGFeRD 389)
          </div>
          <h2 style={{ margin: '0.25rem 0 0 0', fontSize: '1.3rem', color: 'var(--mgmt-text)' }}>
            Affiliate-Partner, ?ref=-Tracking &amp; Gutschriften
          </h2>
          <div style={{ fontSize: '0.83rem', color: 'var(--mgmt-muted)', marginTop: '0.25rem' }}>
            Standard: 5 % Setup · 10 % laufend (dauerhaft auf Netto-Zahlungseingang) · Auszahlungsschwelle 50,00 € · Gutschrift § 14 Abs. 2 S. 2 UStG
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="mgmt-btn"
            onClick={loadSnapshot}
            disabled={loading || busy}
          >
            {loading ? 'Lade...' : 'Aktualisieren'}
          </button>
          <button
            type="button"
            className="mgmt-btn mgmt-btn-primary"
            onClick={() => openNewPartnerForm('')}
          >
            + Neuer Partner
          </button>
        </div>
      </div>

      {/* KPI-Leiste */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '0.9rem',
        }}
      >
        <div style={cardStyle}>
          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>Aktive Empfehler</div>
          <div style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--mgmt-blue)', marginTop: '0.2rem' }}>
            {activePartnersCount}{' '}
            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--mgmt-muted)' }}>
              / {snapshot.partners.length} gesamt
            </span>
          </div>
        </div>
        <div style={{ ...cardStyle, borderTop: totalEligibleEur >= 50 ? '3px solid var(--mgmt-orange)' : undefined }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>Auszahlungsreif (Netto)</div>
          <div
            style={{
              fontSize: '1.55rem',
              fontWeight: 800,
              color: totalEligibleEur > 0 ? 'var(--mgmt-orange)' : 'var(--mgmt-text)',
              marginTop: '0.2rem',
            }}
          >
            {fmtEur(totalEligibleEur)} €
          </div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>Wartet auf Kundenzahlung</div>
          <div style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--mgmt-text)', marginTop: '0.2rem' }}>
            {fmtEur(totalPendingEur)} €
          </div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>Ausgezahlt (Netto) · Offene GS</div>
          <div style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--mgmt-blue)', marginTop: '0.2rem' }}>
            {fmtEur(totalPaidOutEur)} €{' '}
            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--mgmt-muted)' }}>
              ({openCreditNotesCount} offen)
            </span>
          </div>
        </div>
      </div>

      {/* Hinweis auf unbekannte ?ref=-Codes aus CRM-Leads */}
      {snapshot.unknown_refs.length > 0 && (
        <div
          style={{
            ...cardStyle,
            background: 'var(--mgmt-orange-soft)',
            borderColor: 'rgba(194, 65, 12, 0.35)',
          }}
        >
          <div style={{ fontWeight: 700, color: 'var(--mgmt-orange)', fontSize: '0.88rem', marginBottom: '0.45rem' }}>
            Unbekannte ?ref=-Codes in CRM-Leads erkannt
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {snapshot.unknown_refs.map((u) => (
              <button
                key={u.ref_code}
                type="button"
                className="mgmt-btn"
                onClick={() => openNewPartnerForm(u.ref_code)}
              >
                ?ref={u.ref_code} ({u.lead_count} Lead{u.lead_count > 1 ? 's' : ''}) → Partner anlegen
              </button>
            ))}
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          style={{
            ...cardStyle,
            background: 'var(--mgmt-orange-soft)',
            borderColor: 'var(--mgmt-orange)',
            color: 'var(--mgmt-orange)',
            fontWeight: 600,
            fontSize: '0.88rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      {infoMsg && (
        <div
          role="status"
          style={{
            ...cardStyle,
            background: 'var(--mgmt-blue-soft)',
            borderColor: 'var(--mgmt-blue)',
            color: 'var(--mgmt-blue)',
            fontWeight: 600,
            fontSize: '0.88rem',
          }}
        >
          {infoMsg}
        </div>
      )}

      {/* Unter-Navigation */}
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`mgmt-nav-btn ${subTab === 'partners' ? 'mgmt-nav-active' : ''}`}
          onClick={() => setSubTab('partners')}
        >
          Partner &amp; Links ({snapshot.partners.length})
        </button>
        <button
          type="button"
          className={`mgmt-nav-btn ${subTab === 'attributions' ? 'mgmt-nav-active' : ''}`}
          onClick={() => setSubTab('attributions')}
        >
          Kundenzuordnungen ({snapshot.attributions.length})
        </button>
        <button
          type="button"
          className={`mgmt-nav-btn ${subTab === 'commissions' ? 'mgmt-nav-active' : ''}`}
          onClick={() => setSubTab('commissions')}
        >
          Provisions-Ledger ({snapshot.commissions.length})
        </button>
        <button
          type="button"
          className={`mgmt-nav-btn ${subTab === 'credit_notes' ? 'mgmt-nav-active' : ''}`}
          onClick={() => setSubTab('credit_notes')}
        >
          ZUGFeRD-Gutschriften 389 ({snapshot.credit_notes.length})
        </button>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: PARTNER & TRACKING-LINKS                                     */}
      {/* =================================================================== */}
      {subTab === 'partners' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {showPartnerForm && (
            <form onSubmit={handleSavePartner} style={{ ...cardStyle, borderTop: '3px solid var(--mgmt-blue)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--mgmt-text)' }}>
                  {partnerForm.id ? 'Affiliate-Partner bearbeiten' : 'Neuen Affiliate-Partner anlegen'}
                </h3>
                <button
                  type="button"
                  className="mgmt-btn"
                  onClick={() => {
                    setShowPartnerForm(false);
                    setPartnerForm(EMPTY_PARTNER_FORM);
                  }}
                >
                  Abbrechen
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.8rem' }}>
                <div>
                  <label style={labelStyle}>Rolle</label>
                  <select
                    style={inputStyle}
                    value={partnerForm.partner_type}
                    onChange={(e) =>
                      setPartnerForm((p) => ({
                        ...p,
                        partner_type: e.target.value as 'customer' | 'external_referrer',
                      }))
                    }
                  >
                    <option value="external_referrer">Reiner Empfehler (extern)</option>
                    <option value="customer">Bestehender SONAR-Kunde</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Ref-Code (?ref=...) *</label>
                  <input
                    style={inputStyle}
                    required
                    placeholder="z. B. msturm oder kanzlei-mueller"
                    value={partnerForm.ref_code}
                    onChange={(e) =>
                      setPartnerForm((p) => ({
                        ...p,
                        ref_code: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''),
                      }))
                    }
                  />
                </div>

                <div>
                  <label style={labelStyle}>Firma / Name *</label>
                  <input
                    style={inputStyle}
                    required
                    placeholder="Name oder Firma"
                    value={partnerForm.display_name}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, display_name: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Ansprechpartner</label>
                  <input
                    style={inputStyle}
                    placeholder="Optional"
                    value={partnerForm.contact_name}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, contact_name: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>E-Mail *</label>
                  <input
                    type="email"
                    style={inputStyle}
                    required
                    value={partnerForm.email}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Telefon</label>
                  <input
                    style={inputStyle}
                    value={partnerForm.phone}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Straße &amp; Hausnummer</label>
                  <input
                    style={inputStyle}
                    value={partnerForm.address_line}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, address_line: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>PLZ</label>
                  <input
                    style={inputStyle}
                    value={partnerForm.postal_code}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, postal_code: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Ort</label>
                  <input
                    style={inputStyle}
                    value={partnerForm.city}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, city: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Steuernummer / USt-IdNr. (Pflicht für 389)</label>
                  <input
                    style={inputStyle}
                    placeholder="DE... oder Steuernummer"
                    value={partnerForm.tax_id}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, tax_id: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>IBAN (Pflicht für Auszahlung)</label>
                  <input
                    style={inputStyle}
                    placeholder="DE..."
                    value={partnerForm.iban}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, iban: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>BIC</label>
                  <input
                    style={inputStyle}
                    value={partnerForm.bic}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, bic: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Kontoinhaber</label>
                  <input
                    style={inputStyle}
                    placeholder="Falls abweichend"
                    value={partnerForm.account_holder}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, account_holder: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Setup-Provision (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    style={inputStyle}
                    value={partnerForm.setup_commission_pct}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, setup_commission_pct: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Laufende Provision (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    style={inputStyle}
                    value={partnerForm.recurring_commission_pct}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, recurring_commission_pct: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Auszahlungsschwelle (€ netto)</label>
                  <input
                    type="number"
                    step="5"
                    min="0"
                    style={inputStyle}
                    value={partnerForm.min_payout_eur}
                    onChange={(e) => setPartnerForm((p) => ({ ...p, min_payout_eur: e.target.value }))}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Status</label>
                  <select
                    style={inputStyle}
                    value={partnerForm.status}
                    onChange={(e) =>
                      setPartnerForm((p) => ({
                        ...p,
                        status: e.target.value as 'active' | 'paused' | 'blocked',
                      }))
                    }
                  >
                    <option value="active">Aktiv</option>
                    <option value="paused">Pausiert</option>
                    <option value="blocked">Gesperrt</option>
                  </select>
                </div>
              </div>

              <div style={{ marginTop: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <input
                  id="aff_small_biz"
                  type="checkbox"
                  checked={partnerForm.is_small_business_19_ustg}
                  onChange={(e) =>
                    setPartnerForm((p) => ({ ...p, is_small_business_19_ustg: e.target.checked }))
                  }
                />
                <label htmlFor="aff_small_biz" style={{ fontSize: '0.85rem', color: 'var(--mgmt-text)' }}>
                  Kleinunternehmer gemäß § 19 UStG (0 % Umsatzsteuer in der Gutschrift)
                </label>
              </div>

              <div style={{ marginTop: '0.8rem' }}>
                <label style={labelStyle}>Interne Notizen</label>
                <input
                  style={inputStyle}
                  placeholder="z. B. Sonderabsprache, Vereinbarung vom ..."
                  value={partnerForm.notes}
                  onChange={(e) => setPartnerForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>

              <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="submit" className="mgmt-btn mgmt-btn-primary" disabled={busy}>
                  {busy ? 'Speichere...' : 'Partner speichern'}
                </button>
              </div>
            </form>
          )}

          {snapshot.partners.length === 0 ? (
            <div style={{ ...cardStyle, textAlign: 'center', color: 'var(--mgmt-muted)', padding: '2rem' }}>
              Noch keine Affiliate-Partner angelegt. Starte oben rechts mit „+ Neuer Partner“.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {snapshot.partners.map((p) => {
                const hubLink = `https://sonar-hub.de/?ref=${p.ref_code}`;
                const foerderLink = `https://foerder.sonar-hub.de/foerderanfrage?ref=${p.ref_code}`;
                const dataComplete = Boolean(p.payout_data_complete);
                return (
                  <div
                    key={p.id}
                    style={{
                      ...cardStyle,
                      borderLeft: `4px solid ${
                        !dataComplete && Number(p.eligible_eur || 0) > 0
                          ? 'var(--mgmt-orange)'
                          : 'var(--mgmt-blue)'
                      }`,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '1.02rem', color: 'var(--mgmt-text)' }}>
                            {p.display_name}
                          </strong>
                          <span className="mgmt-badge">?ref={p.ref_code}</span>
                          <span className={`mgmt-badge ${p.status !== 'active' ? 'mgmt-badge-alert' : ''}`}>
                            {STATUS_LABELS[p.status] || p.status}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>
                            {p.partner_type === 'customer' ? 'SONAR-Kunde' : 'Externer Empfehler'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted)', marginTop: '0.3rem' }}>
                          {p.email}
                          {p.contact_name ? ` · ${p.contact_name}` : ''} · Sätze:{' '}
                          <strong>
                            {p.setup_commission_pct} % Setup / {p.recurring_commission_pct} % laufend
                          </strong>{' '}
                          · Schwelle: {fmtEur(p.min_payout_eur)} € ·{' '}
                          {p.is_small_business_19_ustg ? '§ 19 UStG (0 %)' : 'Regelbesteuerung (19 %)'}
                        </div>
                        {!dataComplete && (
                          <div style={{ fontSize: '0.79rem', color: 'var(--mgmt-orange)', fontWeight: 600, marginTop: '0.28rem' }}>
                            Hinweis: Steuernummer/USt-IdNr. oder IBAN fehlt – Gutschriftserzeugung ist bis zur Ergänzung gesperrt.
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="mgmt-btn"
                          onClick={() => copyText(`hub-${p.id}`, hubLink)}
                        >
                          {copiedKey === `hub-${p.id}` ? 'Hub-Link kopiert' : 'Hub-Link kopieren'}
                        </button>
                        <button
                          type="button"
                          className="mgmt-btn"
                          onClick={() => copyText(`fc-${p.id}`, foerderLink)}
                        >
                          {copiedKey === `fc-${p.id}` ? 'Förder-Link kopiert' : 'Förder-Link kopieren'}
                        </button>
                        <button
                          type="button"
                          className="mgmt-btn"
                          onClick={() => openEditPartnerForm(p)}
                        >
                          Bearbeiten
                        </button>
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: '0.8rem',
                        paddingTop: '0.7rem',
                        borderTop: '1px solid var(--mgmt-border)',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                        gap: '0.6rem',
                        fontSize: '0.82rem',
                      }}
                    >
                      <div>
                        <span style={{ color: 'var(--mgmt-muted)' }}>Leads / Kunden: </span>
                        <strong>
                          {p.attributed_count || 0} / {p.active_customer_count || 0}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--mgmt-muted)' }}>Wartend: </span>
                        <strong>{fmtEur(p.pending_eur)} €</strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--mgmt-muted)' }}>Auszahlungsreif: </span>
                        <strong style={{ color: Number(p.eligible_eur || 0) > 0 ? 'var(--mgmt-orange)' : undefined }}>
                          {fmtEur(p.eligible_eur)} €
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--mgmt-muted)' }}>Ausgezahlt: </span>
                        <strong style={{ color: 'var(--mgmt-blue)' }}>{fmtEur(p.paid_out_eur)} €</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: KUNDENZUORDNUNGEN (?ref= & manuell)                          */}
      {/* =================================================================== */}
      {subTab === 'attributions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <form onSubmit={handleLinkAttribution} style={cardStyle}>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '0.98rem' }}>
              Kunde manuell einem Empfehler zuordnen
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.75rem' }}>
              <div>
                <label style={labelStyle}>Partner *</label>
                <select
                  style={inputStyle}
                  required
                  value={attrPartnerId}
                  onChange={(e) => setAttrPartnerId(e.target.value)}
                >
                  <option value="">Bitte wählen...</option>
                  {snapshot.partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name} (?ref={p.ref_code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Kundenfirma / Name *</label>
                <input
                  style={inputStyle}
                  required
                  placeholder="Exakter Firmenname wie auf Rechnung"
                  value={attrCompany}
                  onChange={(e) => setAttrCompany(e.target.value)}
                />
              </div>
              <div>
                <label style={labelStyle}>Kunden-E-Mail</label>
                <input
                  type="email"
                  style={inputStyle}
                  placeholder="Für Self-Referral-Prüfung"
                  value={attrEmail}
                  onChange={(e) => setAttrEmail(e.target.value)}
                />
              </div>
              <div>
                <label style={labelStyle}>Herkunfts-Organ</label>
                <select
                  style={inputStyle}
                  value={attrOrgan}
                  onChange={(e) => setAttrOrgan(e.target.value)}
                >
                  <option value="manual">Manuell / Persönliche Empfehlung</option>
                  <option value="hub">sonar-hub.de</option>
                  <option value="cockpit">SONAR Cockpit</option>
                  <option value="foerder">SONAR Fördercockpit</option>
                  <option value="managercockpit">SONAR Managercockpit</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Notiz</label>
                <input
                  style={inputStyle}
                  value={attrNotes}
                  onChange={(e) => setAttrNotes(e.target.value)}
                />
              </div>
            </div>
            <div style={{ marginTop: '0.85rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="mgmt-btn mgmt-btn-primary" disabled={busy}>
                Zuordnung speichern
              </button>
            </div>
          </form>

          <div style={{ ...cardStyle, overflowX: 'auto' }}>
            {snapshot.attributions.length === 0 ? (
              <div style={{ color: 'var(--mgmt-muted)', textAlign: 'center', padding: '1.25rem' }}>
                Noch keine ?ref=-Zuordnungen vorhanden. Eingehende CRM-Leads mit ?ref= landen hier automatisch.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--mgmt-border)', textAlign: 'left', color: 'var(--mgmt-muted)' }}>
                    <th style={{ padding: '0.55rem' }}>Datum</th>
                    <th style={{ padding: '0.55rem' }}>Partner</th>
                    <th style={{ padding: '0.55rem' }}>Kunde / Lead</th>
                    <th style={{ padding: '0.55rem' }}>Organ</th>
                    <th style={{ padding: '0.55rem' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.attributions.map((a) => (
                    <tr key={a.id} style={{ borderBottom: '1px solid var(--mgmt-border)' }}>
                      <td style={{ padding: '0.55rem' }}>{fmtDate(a.attributed_at)}</td>
                      <td style={{ padding: '0.55rem' }}>
                        <strong>{a.partner_name}</strong>{' '}
                        <span style={{ color: 'var(--mgmt-muted)' }}>({a.ref_code})</span>
                      </td>
                      <td style={{ padding: '0.55rem' }}>
                        {a.customer_company_name || '–'}
                        {a.customer_email ? (
                          <div style={{ fontSize: '0.76rem', color: 'var(--mgmt-muted)' }}>{a.customer_email}</div>
                        ) : null}
                      </td>
                      <td style={{ padding: '0.55rem' }}>{a.source_organ}</td>
                      <td style={{ padding: '0.55rem' }}>
                        <span
                          className={`mgmt-badge ${
                            a.status === 'rejected_self_referral' || a.status === 'revoked'
                              ? 'mgmt-badge-alert'
                              : ''
                          }`}
                        >
                          {STATUS_LABELS[a.status] || a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: PROVISIONS-LEDGER                                            */}
      {/* =================================================================== */}
      {subTab === 'commissions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <form onSubmit={handleCreateManualCommission} style={cardStyle}>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '0.98rem' }}>
              Einzelprovision manuell erfassen (z. B. BAFA-Abschluss oder Sonderbonus)
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.75rem' }}>
              <div>
                <label style={labelStyle}>Partner *</label>
                <select
                  style={inputStyle}
                  required
                  value={commPartnerId}
                  onChange={(e) => setCommPartnerId(e.target.value)}
                >
                  <option value="">Bitte wählen...</option>
                  {snapshot.partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name} ({p.setup_commission_pct}% / {p.recurring_commission_pct}%)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Art</label>
                <select
                  style={inputStyle}
                  value={commType}
                  onChange={(e) =>
                    setCommType(
                      e.target.value as 'setup' | 'monthly_recurring' | 'bafa_referral' | 'manual_bonus'
                    )
                  }
                >
                  <option value="setup">Setup-Provision (Default 5 %)</option>
                  <option value="monthly_recurring">Laufende Lizenz (Default 10 %)</option>
                  <option value="bafa_referral">BAFA-Empfehlung</option>
                  <option value="manual_bonus">Sonderbonus</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Kunde *</label>
                <input
                  style={inputStyle}
                  required
                  placeholder="Kundenname"
                  value={commCustomer}
                  onChange={(e) => setCommCustomer(e.target.value)}
                />
              </div>
              <div>
                <label style={labelStyle}>Bezugs-Rechnungsnr.</label>
                <input
                  style={inputStyle}
                  placeholder="z. B. RE-2026-0042"
                  value={commInvoiceNo}
                  onChange={(e) => setCommInvoiceNo(e.target.value)}
                />
              </div>
              <div>
                <label style={labelStyle}>Bezahlter Nettobetrag (€) *</label>
                <input
                  style={inputStyle}
                  required
                  placeholder="z. B. 3500"
                  value={commNetBase}
                  onChange={(e) => setCommNetBase(e.target.value)}
                />
              </div>
              <div>
                <label style={labelStyle}>Satz-Überschreibung (%)</label>
                <input
                  style={inputStyle}
                  placeholder="Leer = Partner-Standard"
                  value={commRateOverride}
                  onChange={(e) => setCommRateOverride(e.target.value)}
                />
              </div>
            </div>
            <div
              style={{
                marginTop: '0.8rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem' }}>
                <input
                  type="checkbox"
                  checked={commMarkEligible}
                  onChange={(e) => setCommMarkEligible(e.target.checked)}
                />
                Kundenzahlung bereits eingegangen (sofort auf „Auszahlungsreif“ setzen)
              </label>
              <button type="submit" className="mgmt-btn mgmt-btn-primary" disabled={busy}>
                Provision buchen
              </button>
            </div>
          </form>

          <div style={{ ...cardStyle, overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ fontSize: '0.92rem' }}>Provisions-Posten</strong>
              <select
                aria-label="Nach Status filtern"
                style={{ ...inputStyle, width: 'auto' }}
                value={commFilterStatus}
                onChange={(e) => setCommFilterStatus(e.target.value)}
              >
                <option value="all">Alle Status</option>
                <option value="pending">Wartet auf Zahlung</option>
                <option value="eligible">Auszahlungsreif</option>
                <option value="credited">Gutschrift erstellt</option>
                <option value="paid_out">Ausgezahlt</option>
                <option value="cancelled">Storniert</option>
              </select>
            </div>

            {filteredCommissions.length === 0 ? (
              <div style={{ color: 'var(--mgmt-muted)', textAlign: 'center', padding: '1.25rem' }}>
                Keine Provisionsposten in dieser Ansicht.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--mgmt-border)', textAlign: 'left', color: 'var(--mgmt-muted)' }}>
                    <th style={{ padding: '0.5rem' }}>Datum</th>
                    <th style={{ padding: '0.5rem' }}>Partner</th>
                    <th style={{ padding: '0.5rem' }}>Kunde / Rechnung</th>
                    <th style={{ padding: '0.5rem' }}>Art</th>
                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Basis Netto</th>
                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Satz</th>
                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Provision</th>
                    <th style={{ padding: '0.5rem' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCommissions.map((c) => (
                    <tr key={c.id} style={{ borderBottom: '1px solid var(--mgmt-border)' }}>
                      <td style={{ padding: '0.5rem' }}>{fmtDate(c.created_at)}</td>
                      <td style={{ padding: '0.5rem' }}>
                        <strong>{c.partner_name}</strong>
                      </td>
                      <td style={{ padding: '0.5rem' }}>
                        {c.customer_name || '–'}
                        {c.source_invoice_number ? (
                          <div style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted)' }}>
                            Bezug: {c.source_invoice_number}
                          </div>
                        ) : null}
                      </td>
                      <td style={{ padding: '0.5rem' }}>{getCommissionTypeLabel(c.commission_type)}</td>
                      <td style={{ padding: '0.5rem', textAlign: 'right' }}>{fmtEur(c.net_base_eur)} €</td>
                      <td style={{ padding: '0.5rem', textAlign: 'right' }}>{Number(c.rate_pct).toFixed(1)} %</td>
                      <td style={{ padding: '0.5rem', textAlign: 'right', fontWeight: 700 }}>
                        {fmtEur(c.commission_net_eur)} €
                      </td>
                      <td style={{ padding: '0.5rem' }}>
                        <span
                          className={`mgmt-badge ${
                            c.status === 'eligible' ? 'mgmt-badge-alert' : ''
                          }`}
                        >
                          {STATUS_LABELS[c.status] || c.status}
                          {c.credit_note_number ? ` · ${c.credit_note_number}` : ''}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: ZUGFeRD-389-GUTSCHRIFTEN                                     */}
      {/* =================================================================== */}
      {subTab === 'credit_notes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ ...cardStyle, borderTop: '3px solid var(--mgmt-orange)' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                flexWrap: 'wrap',
                gap: '0.9rem',
              }}
            >
              <div>
                <h3 style={{ margin: '0 0 0.35rem 0', fontSize: '1.02rem' }}>
                  Monatslauf: ZUGFeRD-389-Gutschriften erzeugen
                </h3>
                <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted)' }}>
                  Bündelt alle auszahlungsreifen Provisionen (Status „Auszahlungsreif“) pro Partner in eine GoBD-gesicherte Gutschrift (Nummernkreis GS-YYYY-NNNN). Partner ohne Steuernummer/USt-IdNr. oder IBAN werden automatisch gesperrt.
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <div>
                  <label style={labelStyle}>Abrechnungszeitraum</label>
                  <input
                    style={{ ...inputStyle, width: '130px' }}
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    placeholder="YYYY-MM"
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', marginTop: '1rem' }}>
                  <input
                    type="checkbox"
                    checked={ignoreThreshold}
                    onChange={(e) => setIgnoreThreshold(e.target.checked)}
                  />
                  50-€-Schwelle ignorieren
                </label>
                <button
                  type="button"
                  className="mgmt-btn mgmt-btn-primary"
                  style={{ marginTop: '1rem' }}
                  disabled={busy}
                  onClick={() => handleGenerateCreditNotes()}
                >
                  {busy ? 'Erzeuge...' : 'Fällige Gutschriften erzeugen'}
                </button>
              </div>
            </div>
          </div>

          <div style={{ ...cardStyle, overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>Erstellte Gutschriften ({snapshot.credit_notes.length})</strong>
              {snapshot.credit_notes.length > 0 && (
                <button
                  type="button"
                  className="mgmt-btn"
                  onClick={() => downloadAffiliateCreditNotesCsv(snapshot.credit_notes)}
                >
                  Alle als Steuer-CSV laden
                </button>
              )}
            </div>

            {snapshot.credit_notes.length === 0 ? (
              <div style={{ color: 'var(--mgmt-muted)', textAlign: 'center', padding: '1.5rem' }}>
                Noch keine Gutschriften erzeugt.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--mgmt-border)', textAlign: 'left', color: 'var(--mgmt-muted)' }}>
                    <th style={{ padding: '0.55rem' }}>Nummer</th>
                    <th style={{ padding: '0.55rem' }}>Zeitraum / Datum</th>
                    <th style={{ padding: '0.55rem' }}>Partner</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Netto</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>USt</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Brutto</th>
                    <th style={{ padding: '0.55rem' }}>Status</th>
                    <th style={{ padding: '0.55rem', textAlign: 'right' }}>Aktionen</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.credit_notes.map((cn) => (
                    <tr key={cn.id} style={{ borderBottom: '1px solid var(--mgmt-border)' }}>
                      <td style={{ padding: '0.55rem', fontWeight: 700, fontFamily: 'ui-monospace, monospace' }}>
                        {cn.credit_note_number}
                      </td>
                      <td style={{ padding: '0.55rem' }}>
                        {cn.period_label}
                        <div style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted)' }}>
                          {fmtDate(cn.issue_date)}
                        </div>
                      </td>
                      <td style={{ padding: '0.55rem' }}>
                        <strong>{cn.partner_snapshot?.display_name || cn.partner_name}</strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--mgmt-muted)' }}>
                          IBAN: {cn.partner_snapshot?.iban || '–'}
                        </div>
                      </td>
                      <td style={{ padding: '0.55rem', textAlign: 'right' }}>{fmtEur(cn.net_amount_eur)} €</td>
                      <td style={{ padding: '0.55rem', textAlign: 'right' }}>
                        {fmtEur(cn.tax_amount_eur)} € ({Number(cn.tax_rate_pct).toFixed(0)} %)
                      </td>
                      <td style={{ padding: '0.55rem', textAlign: 'right', fontWeight: 700 }}>
                        {fmtEur(cn.gross_amount_eur)} €
                      </td>
                      <td style={{ padding: '0.55rem' }}>
                        <span className={`mgmt-badge ${cn.status === 'issued' ? 'mgmt-badge-alert' : ''}`}>
                          {STATUS_LABELS[cn.status] || cn.status}
                        </span>
                      </td>
                      <td style={{ padding: '0.55rem', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="mgmt-btn"
                            onClick={() => openAffiliateCreditNotePrintView(cn)}
                          >
                            A4-PDF
                          </button>
                          <button
                            type="button"
                            className="mgmt-btn"
                            onClick={() => downloadAffiliateCreditNoteXml(cn)}
                          >
                            ZUGFeRD XML
                          </button>
                          {cn.status === 'issued' && (
                            <button
                              type="button"
                              className="mgmt-btn mgmt-btn-primary"
                              disabled={busy}
                              onClick={() => handleMarkCreditNotePaid(cn.id, cn.credit_note_number)}
                            >
                              Ausgezahlt
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
