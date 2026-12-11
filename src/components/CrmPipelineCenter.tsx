// src/components/CrmPipelineCenter.tsx
// Produkt-CRM, Sales-Pipeline & Förder-Brücke im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';

const PATIENT_ZERO_FOERDER_TENANT_ID = '00000000-0000-0000-0000-000000000201';

export interface PipelineStage {
  id: string;
  workspace_id: string;
  stage_key: string;
  label: string;
  color_hex: string;
  position: number;
  is_won: boolean;
  is_lost: boolean;
}

export interface CrmLead {
  id: string;
  workspace_id: string;
  actor_id: string | null;
  actor_email: string | null;
  assigned_to_email: string | null;
  source_organ: string;
  source_ref_id: string | null;
  product_interest: string;
  stage_key: string;
  company_name: string;
  contact_first_name: string | null;
  contact_last_name: string | null;
  email: string | null;
  phone: string | null;
  strasse: string | null;
  plz: string | null;
  ort: string | null;
  estimated_value_eur: number;
  partner_ref: string | null;
  next_followup_date: string | null;
  notes: string | null;
  foerder_firma_id: string | null;
  handed_off_to_foerder_at: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

interface InboundFeedItem {
  uid: string;
  source_organ: 'sonar_hub' | 'cockpit' | 'foerdercockpit' | 'support_ticket';
  source_ref_id: string;
  badge: string;
  isAlert: boolean;
  company_name: string;
  contact_first_name: string;
  contact_last_name: string;
  email: string;
  phone: string;
  strasse: string;
  plz: string;
  ort: string;
  product_interest: string;
  estimated_value_eur: number;
  partner_ref: string;
  notes: string;
  created_at: string;
  existing_foerder_firma_id?: string | null;
}

interface FoerderTenantOption {
  id: string;
  kanzlei_name: string;
}

const PRODUCT_LABELS: Record<string, string> = {
  cockpit_saas: 'SONAR Cockpit (SaaS)',
  cockpit_individual: 'Cockpit Individual-Setup + BAFA',
  foerderberatung: 'BAFA- / Förderberatung',
  foerder_saas: 'Fördercockpit (Berater-SaaS)',
  managercockpit_saas: 'Managercockpit (SaaS)',
  epicstay: 'EpicStay Kooperation',
  radar: 'SONAR Radar',
  sonstiges: 'Sonstiges / Support',
};

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Manuell erfasst',
  sonar_hub: 'sonar-hub.de Anfrage',
  cockpit: 'SONAR Cockpit / Onboarding',
  foerdercockpit: 'foerder.sonar-hub.de',
  epicstay: 'EpicStay',
  radar: 'SONAR Radar',
  support_ticket: 'Support- / Slot-Ticket',
};

const crmStyles = `
  .crm-wrap { padding: 1.75rem; background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); border-top: 4px solid var(--mgmt-blue, #0F3D6E); border-radius: 14px; min-height: 74vh; color: var(--mgmt-text, #121722); box-shadow: var(--mgmt-shadow, 0 2px 10px rgba(18,23,34,0.06)); }
  .crm-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.8rem; }
  .crm-tabs { display: flex; gap: 0.5rem; flex-wrap: wrap; margin: 1.2rem 0; border-bottom: 1px solid var(--mgmt-border, #D6DCE5); padding-bottom: 0.85rem; }
  .crm-tab { padding: 0.52rem 1rem; border-radius: 8px; font-weight: 700; font-size: 0.84rem; cursor: pointer; background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-muted, #475569); border: 1px solid var(--mgmt-border, #D6DCE5); transition: all 0.16s ease; }
  .crm-tab:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .crm-tab-active { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); }
  .crm-tab-active:hover { background: #0B2E54; color: #FDFCF9; border-color: #0B2E54; }
  .crm-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 0.8rem; margin-bottom: 1.2rem; }
  .crm-kpi { padding: 0.9rem 1.05rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); }
  .crm-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(205px, 1fr)); gap: 0.8rem; }
  .crm-in { width: 100%; padding: 0.58rem 0.8rem; border-radius: 8px; background: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); font-size: 0.86rem; box-sizing: border-box; }
  .crm-lbl { display: block; font-size: 0.75rem; color: var(--mgmt-muted, #475569); margin-bottom: 0.25rem; font-weight: 600; }
  .crm-btn { padding: 0.52rem 0.92rem; border-radius: 8px; font-weight: 600; font-size: 0.84rem; cursor: pointer; border: 1px solid var(--mgmt-border, #D6DCE5); background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); transition: all 0.16s ease; }
  .crm-btn:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .crm-btn-pri { background: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .crm-btn-pri:hover { background: #0B2E54; border-color: #0B2E54; color: #FDFCF9; }
  .crm-chip { padding: 0.3rem 0.62rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer; background: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); transition: all 0.14s ease; }
  .crm-chip:hover { background: var(--mgmt-blue-soft, #EBF4FC); border-color: var(--mgmt-blue, #0F3D6E); color: var(--mgmt-blue, #0F3D6E); }
  .crm-chip-pri { background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border-color: var(--mgmt-blue, #0F3D6E); font-weight: 700; }
  .crm-chip-alert { color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.4); }
  .crm-chip-alert:hover { background: var(--mgmt-orange-soft, #FFF7ED); border-color: var(--mgmt-orange, #C2410C); color: var(--mgmt-orange, #C2410C); }
  .crm-panel { margin-bottom: 1.4rem; padding: 1.25rem; border-radius: 12px; background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); border-top: 3px solid var(--mgmt-blue, #0F3D6E); display: grid; gap: 0.9rem; }
  .crm-board { display: grid; grid-template-columns: repeat(auto-fit, minmax(255px, 1fr)); gap: 0.9rem; align-items: start; }
  .crm-col { background: var(--mgmt-bg, #F4F3EE); border: 1px solid var(--mgmt-border, #D6DCE5); border-top: 3px solid var(--mgmt-blue, #0F3D6E); border-radius: 12px; padding: 0.85rem; display: flex; flex-direction: column; gap: 0.7rem; min-height: 220px; }
  .crm-col-lost { border-top-color: var(--mgmt-orange, #C2410C); }
  .crm-card { background: var(--mgmt-surface, #FDFCF9); border: 1px solid var(--mgmt-border, #D6DCE5); border-radius: 10px; padding: 0.85rem; display: flex; flex-direction: column; gap: 0.48rem; box-shadow: var(--mgmt-shadow, 0 2px 10px rgba(18,23,34,0.06)); }
  .crm-badge { font-size: 0.72rem; padding: 0.14rem 0.5rem; border-radius: 6px; background: var(--mgmt-blue-soft, #EBF4FC); color: var(--mgmt-blue, #0F3D6E); border: 1px solid var(--mgmt-border, #D6DCE5); font-weight: 700; }
  .crm-badge-alert { background: var(--mgmt-orange-soft, #FFF7ED); color: var(--mgmt-orange, #C2410C); border-color: rgba(194,65,12,0.4); }
  .crm-in:focus-visible, .crm-btn:focus-visible, .crm-chip:focus-visible, .crm-tab:focus-visible { outline: 2px solid var(--mgmt-focus, #0F3D6E) !important; outline-offset: 2px !important; }
`;

function splitContactName(raw: string | null | undefined): { first: string; last: string } {
  const clean = String(raw || '').trim();
  if (!clean) return { first: '', last: '' };
  const parts = clean.split(/\s+/);
  return { first: parts[0] || '', last: parts.slice(1).join(' ') };
}

function getErrMsg(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || fallback)
    : fallback;
}

export default function CrmPipelineCenter({ onDataChanged }: { onDataChanged?: () => void }) {
  const { activeWorkspaceId, activeWorkspace, isHqWorkspace, actorId, actorEmail, actorName } =
    useManagement();
  const wsId = activeWorkspaceId || HQ_WORKSPACE_ID;

  const [subTab, setSubTab] = useState<'pipeline' | 'inbound' | 'stages'>('pipeline');
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [inboundItems, setInboundItems] = useState<InboundFeedItem[]>([]);
  const [foerderTenants, setFoerderTenants] = useState<FoerderTenantOption[]>([]);
  const [targetFoerderTenantId, setTargetFoerderTenantId] = useState<string>(
    PATIENT_ZERO_FOERDER_TENANT_ID
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workingLeadId, setWorkingLeadId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  // Lead-Formular
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [strasse, setStrasse] = useState('');
  const [plz, setPlz] = useState('');
  const [ort, setOrt] = useState('');
  const [productInterest, setProductInterest] = useState('cockpit_saas');
  const [stageKey, setStageKey] = useState('anfrage');
  const [estimatedValue, setEstimatedValue] = useState('0');
  const [partnerRef, setPartnerRef] = useState('');
  const [followupDate, setFollowupDate] = useState('');
  const [assignedEmail, setAssignedEmail] = useState('');
  const [notes, setNotes] = useState('');

  // Neue Pipeline-Stufe
  const [newStageLabel, setNewStageLabel] = useState('');
  const [newStageColor, setNewStageColor] = useState('#0F3D6E');
  const [newStageIsWon, setNewStageIsWon] = useState(false);

  const logAudit = useCallback(
    async (action: string, entityId: string | null, summary: string) => {
      try {
        await supabase.from('management_audit_log').insert([
          {
            workspace_id: wsId,
            actor_id: actorId,
            actor_email: actorEmail || null,
            actor_name: actorName || null,
            domain: 'crm',
            action,
            entity_type: 'crm_lead',
            entity_id: entityId,
            summary,
          },
        ]);
      } catch {
        /* Audit blockiert keine Nutzeraktion */
      }
    },
    [wsId, actorId, actorEmail, actorName]
  );

  const loadCrmAndInbound = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [stagesRes, leadsRes] = await Promise.all([
        supabase
          .from('management_pipeline_stages')
          .select('*')
          .eq('workspace_id', wsId)
          .order('position', { ascending: true }),
        supabase
          .from('management_crm_leads')
          .select('*')
          .eq('workspace_id', wsId)
          .eq('is_archived', false)
          .order('updated_at', { ascending: false }),
      ]);

      if (stagesRes.error) throw stagesRes.error;
      if (leadsRes.error) throw leadsRes.error;

      setStages((stagesRes.data as PipelineStage[]) || []);
      setLeads((leadsRes.data as CrmLead[]) || []);

      // Im HQ-Workspace zusätzlich alle Live-Eingänge aus Hub, Cockpit, Tickets & Fördercockpit bündeln
      if (isHqWorkspace) {
        const [demoRes, onbRes, ticketRes, foerderRes, tenantsRes] = await Promise.allSettled([
          supabase
            .from('demo_access_requests')
            .select('id, email, name, firma, status, telefon, webseite, created_at')
            .order('created_at', { ascending: false })
            .limit(40),
          supabase
            .from('customer_onboarding')
            .select(
              'id, account_email, request_type, lead_status, callback_requested, callback_contact_name, callback_phone, callback_preferred_slot, callback_note, selected_package, partner_ref_code, company_name, contact_person, billing_street, billing_zip, billing_city, phone, saas_tier, created_at'
            )
            .order('created_at', { ascending: false })
            .limit(40),
          supabase
            .from('support_tickets')
            .select('id, user_email, user_name, user_firma, ticket_type, subject, status, created_at')
            .neq('status', 'closed')
            .order('created_at', { ascending: false })
            .limit(40),
          supabase
            .from('firmen')
            .select(
              'id, firmenname, vorname, nachname, email, telefon, gewerbe_strasse, gewerbe_plz, gewerbe_ort, budget, projektbeschreibung, mandantennummer, partner_ref, created_at'
            )
            .order('created_at', { ascending: false })
            .limit(40),
          supabase
            .from('foerder_berater_tenants')
            .select('id, kanzlei_name')
            .order('created_at', { ascending: true }),
        ]);

        if (tenantsRes.status === 'fulfilled' && tenantsRes.value.data) {
          setFoerderTenants(tenantsRes.value.data as FoerderTenantOption[]);
        }

        const feed: InboundFeedItem[] = [];

        if (demoRes.status === 'fulfilled' && Array.isArray(demoRes.value.data)) {
          for (const d of demoRes.value.data) {
            const nm = splitContactName(d.name);
            feed.push({
              uid: `demo:${d.id}`,
              source_organ: 'sonar_hub',
              source_ref_id: `demo:${d.id}`,
              badge: `B2B-/Demo-Anfrage (${d.status})`,
              isAlert: false,
              company_name: d.firma || d.name || d.email,
              contact_first_name: nm.first,
              contact_last_name: nm.last,
              email: d.email || '',
              phone: d.telefon || '',
              strasse: '',
              plz: '',
              ort: '',
              product_interest: 'cockpit_saas',
              estimated_value_eur: 250,
              partner_ref: '',
              notes: d.webseite ? `Webseite: ${d.webseite}` : 'Anfrage über sonar-hub.de',
              created_at: d.created_at,
            });
          }
        }

        if (onbRes.status === 'fulfilled' && Array.isArray(onbRes.value.data)) {
          for (const o of onbRes.value.data) {
            const nm = splitContactName(o.callback_contact_name || o.contact_person);
            const tierVal =
              o.saas_tier === 'gold' ? 750 : o.saas_tier === 'silber' ? 450 : 250;
            feed.push({
              uid: `onb:${o.id}`,
              source_organ: 'cockpit',
              source_ref_id: `onb:${o.id}`,
              badge: o.callback_requested
                ? `Rückrufwunsch (${o.saas_tier?.toUpperCase() || o.selected_package})`
                : `Cockpit-Onboarding (${o.lead_status})`,
              isAlert: Boolean(o.callback_requested),
              company_name: o.company_name || o.contact_person || o.account_email,
              contact_first_name: nm.first,
              contact_last_name: nm.last,
              email: o.account_email || '',
              phone: o.callback_phone || o.phone || '',
              strasse: o.billing_street || '',
              plz: o.billing_zip || '',
              ort: o.billing_city || '',
              product_interest:
                o.request_type === 'individual_setup' ? 'cockpit_individual' : 'cockpit_saas',
              estimated_value_eur: tierVal,
              partner_ref: o.partner_ref_code || '',
              notes: [
                o.callback_preferred_slot ? `Wunschzeit: ${o.callback_preferred_slot}` : '',
                o.callback_note || '',
              ]
                .filter(Boolean)
                .join(' | '),
              created_at: o.created_at,
            });
          }
        }

        if (ticketRes.status === 'fulfilled' && Array.isArray(ticketRes.value.data)) {
          for (const t of ticketRes.value.data) {
            const nm = splitContactName(t.user_name);
            feed.push({
              uid: `ticket:${t.id}`,
              source_organ: 'support_ticket',
              source_ref_id: `ticket:${t.id}`,
              badge: `Ticket: ${t.ticket_type}`,
              isAlert: true,
              company_name: t.user_firma || t.user_name || t.user_email,
              contact_first_name: nm.first,
              contact_last_name: nm.last,
              email: t.user_email || '',
              phone: '',
              strasse: '',
              plz: '',
              ort: '',
              product_interest: 'sonstiges',
              estimated_value_eur: 0,
              partner_ref: '',
              notes: `Betreff: ${t.subject}`,
              created_at: t.created_at,
            });
          }
        }

        if (foerderRes.status === 'fulfilled' && Array.isArray(foerderRes.value.data)) {
          for (const f of foerderRes.value.data) {
            feed.push({
              uid: `foerder:${f.id}`,
              source_organ: 'foerdercockpit',
              source_ref_id: `foerder:${f.id}`,
              badge: `Förder-Lead (${f.mandantennummer || 'Neu'})`,
              isAlert: false,
              company_name:
                f.firmenname || [f.vorname, f.nachname].filter(Boolean).join(' ') || f.email || 'Mandant',
              contact_first_name: f.vorname && f.vorname !== '-' ? f.vorname : '',
              contact_last_name: f.nachname && f.nachname !== '-' ? f.nachname : '',
              email: f.email || '',
              phone: f.telefon || '',
              strasse: f.gewerbe_strasse && f.gewerbe_strasse !== '-' ? f.gewerbe_strasse : '',
              plz: f.gewerbe_plz && f.gewerbe_plz !== '-' ? f.gewerbe_plz : '',
              ort: f.gewerbe_ort && f.gewerbe_ort !== '-' ? f.gewerbe_ort : '',
              product_interest: 'foerderberatung',
              estimated_value_eur: Number(f.budget || 3500),
              partner_ref: f.partner_ref || '',
              notes: f.projektbeschreibung || 'Eingang über Fördercockpit',
              created_at: f.created_at,
              existing_foerder_firma_id: f.id,
            });
          }
        }

        feed.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setInboundItems(feed);
      } else {
        setInboundItems([]);
      }
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'CRM-Daten konnten nicht geladen werden.'));
    } finally {
      setLoading(false);
    }
  }, [wsId, isHqWorkspace]);

  useEffect(() => {
    loadCrmAndInbound();
  }, [loadCrmAndInbound]);

  const resetLeadForm = () => {
    setEditingLeadId(null);
    setCompanyName('');
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setStrasse('');
    setPlz('');
    setOrt('');
    setProductInterest(isHqWorkspace ? 'cockpit_saas' : 'foerderberatung');
    setStageKey(stages[0]?.stage_key || 'anfrage');
    setEstimatedValue('0');
    setPartnerRef(activeWorkspace?.partner_ref_code || '');
    setFollowupDate('');
    setAssignedEmail(actorEmail || '');
    setNotes('');
    setShowLeadForm(false);
  };

  const openEditLead = (l: CrmLead) => {
    setEditingLeadId(l.id);
    setCompanyName(l.company_name);
    setFirstName(l.contact_first_name || '');
    setLastName(l.contact_last_name || '');
    setEmail(l.email || '');
    setPhone(l.phone || '');
    setStrasse(l.strasse || '');
    setPlz(l.plz || '');
    setOrt(l.ort || '');
    setProductInterest(l.product_interest || 'cockpit_saas');
    setStageKey(l.stage_key || stages[0]?.stage_key || 'anfrage');
    setEstimatedValue(String(l.estimated_value_eur ?? 0));
    setPartnerRef(l.partner_ref || '');
    setFollowupDate(l.next_followup_date || '');
    setAssignedEmail(l.assigned_to_email || '');
    setNotes(l.notes || '');
    setShowLeadForm(true);
    setSubTab('pipeline');
  };

  const handleSaveLead = async (e: FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || saving) return;
    setSaving(true);
    setErrorMsg(null);

    const payload = {
      workspace_id: wsId,
      actor_id: actorId,
      actor_email: actorEmail || null,
      assigned_to_email: assignedEmail.trim() || null,
      product_interest: productInterest,
      stage_key: stageKey || stages[0]?.stage_key || 'anfrage',
      company_name: companyName.trim(),
      contact_first_name: firstName.trim() || null,
      contact_last_name: lastName.trim() || null,
      email: email.trim().toLowerCase() || null,
      phone: phone.trim() || null,
      strasse: strasse.trim() || null,
      plz: plz.trim() || null,
      ort: ort.trim() || null,
      estimated_value_eur: Number(estimatedValue) || 0,
      partner_ref: partnerRef.trim() || activeWorkspace?.partner_ref_code || null,
      next_followup_date: followupDate || null,
      notes: notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    try {
      if (editingLeadId) {
        const { error } = await supabase
          .from('management_crm_leads')
          .update(payload)
          .eq('id', editingLeadId);
        if (error) throw error;
        await logAudit('update_lead', editingLeadId, `Lead aktualisiert: "${payload.company_name}"`);
      } else {
        const { data, error } = await supabase
          .from('management_crm_leads')
          .insert([{ ...payload, source_organ: isHqWorkspace ? 'manual' : 'epicstay' }])
          .select('id')
          .single();
        if (error) throw error;
        await logAudit('create_lead', data?.id || null, `Neuer Lead angelegt: "${payload.company_name}"`);
      }
      resetLeadForm();
      await loadCrmAndInbound();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Lead konnte nicht gespeichert werden.'));
    } finally {
      setSaving(false);
    }
  };

  const handleMoveStage = async (lead: CrmLead, nextStageKey: string) => {
    const { error } = await supabase
      .from('management_crm_leads')
      .update({
        stage_key: nextStageKey,
        actor_id: actorId,
        actor_email: actorEmail || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', lead.id);

    if (!error) {
      const stageLabel = stages.find((s) => s.stage_key === nextStageKey)?.label || nextStageKey;
      await logAudit('move_stage', lead.id, `"${lead.company_name}" -> Stufe "${stageLabel}"`);
      await loadCrmAndInbound();
      onDataChanged?.();
    }
  };

  const handleHandoffToFoerder = async (lead: CrmLead) => {
    if (!lead.email) {
      setErrorMsg(
        `Für die Übergabe von "${lead.company_name}" ans Fördercockpit bitte zuerst eine E-Mail-Adresse hinterlegen.`
      );
      openEditLead(lead);
      return;
    }

    setWorkingLeadId(lead.id);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const { data, error } = await supabase.rpc('handoff_crm_lead_to_foerdercockpit', {
        p_lead_id: lead.id,
        p_target_berater_tenant_id: isHqWorkspace
          ? targetFoerderTenantId
          : PATIENT_ZERO_FOERDER_TENANT_ID,
      });
      if (error) throw error;

      setFeedbackMsg(
        data?.already_existed
          ? `"${lead.company_name}" war bereits im Fördercockpit vorhanden und wurde sauber verknüpft.`
          : `"${lead.company_name}" wurde erfolgreich als Mandant ins SONAR Fördercockpit übergeben.`
      );
      await loadCrmAndInbound();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Übergabe ans Fördercockpit fehlgeschlagen.'));
    } finally {
      setWorkingLeadId(null);
    }
  };

  const handleCreateTaskFromLead = async (lead: CrmLead) => {
    setWorkingLeadId(lead.id);
    try {
      const dueIso = lead.next_followup_date
        ? new Date(`${lead.next_followup_date}T10:00:00`).toISOString()
        : new Date(Date.now() + 86400000).toISOString();

      const { error } = await supabase.from('tasks').insert([
        {
          workspace_id: wsId,
          title: `CRM-Follow-up: ${lead.company_name}`,
          description: [
            lead.phone ? `Tel: ${lead.phone}` : '',
            lead.email ? `Mail: ${lead.email}` : '',
            lead.notes || '',
          ]
            .filter(Boolean)
            .join(' | '),
          priority: 'high',
          status: 'open',
          assigned_to: actorId,
          due_date: dueIso,
          source_organ: 'managercockpit',
          source_ref_id: lead.id,
          actor_id: actorId,
          actor_email: actorEmail || null,
        },
      ]);
      if (error) throw error;
      setFeedbackMsg(`Wiedervorlage-Aufgabe für "${lead.company_name}" wurde unter Aufgaben angelegt.`);
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Aufgabe konnte nicht erstellt werden.'));
    } finally {
      setWorkingLeadId(null);
    }
  };

  const handleArchiveLead = async (lead: CrmLead) => {
    if (!window.confirm(`Lead "${lead.company_name}" aus der aktiven Pipeline archivieren?`)) return;
    const { error } = await supabase
      .from('management_crm_leads')
      .update({ is_archived: true, actor_id: actorId, actor_email: actorEmail || null })
      .eq('id', lead.id);
    if (!error) {
      await logAudit('archive_lead', lead.id, `Lead archiviert: "${lead.company_name}"`);
      await loadCrmAndInbound();
      onDataChanged?.();
    }
  };

  const handleImportInbound = async (item: InboundFeedItem) => {
    setWorkingLeadId(item.uid);
    setErrorMsg(null);
    try {
      const defaultStage =
        item.source_organ === 'cockpit' && stages.some((s) => s.stage_key === 'demo_aktiv')
          ? 'demo_aktiv'
          : stages[0]?.stage_key || 'anfrage';

      const { error } = await supabase.from('management_crm_leads').insert([
        {
          workspace_id: wsId,
          actor_id: actorId,
          actor_email: actorEmail || null,
          assigned_to_email: actorEmail || null,
          source_organ: item.source_organ,
          source_ref_id: item.source_ref_id,
          product_interest: item.product_interest,
          stage_key: defaultStage,
          company_name: item.company_name,
          contact_first_name: item.contact_first_name || null,
          contact_last_name: item.contact_last_name || null,
          email: item.email.trim().toLowerCase() || null,
          phone: item.phone || null,
          strasse: item.strasse || null,
          plz: item.plz || null,
          ort: item.ort || null,
          estimated_value_eur: item.estimated_value_eur,
          partner_ref: item.partner_ref || null,
          notes: item.notes || null,
          foerder_firma_id: item.existing_foerder_firma_id || null,
          handed_off_to_foerder_at: item.existing_foerder_firma_id ? item.created_at : null,
        },
      ]);
      if (error) throw error;
      await logAudit('import_inbound', item.source_ref_id, `Organ-Eingang übernommen: "${item.company_name}"`);
      setFeedbackMsg(`"${item.company_name}" in die Sales-Pipeline übernommen.`);
      await loadCrmAndInbound();
      onDataChanged?.();
    } catch (err: unknown) {
      setErrorMsg(getErrMsg(err, 'Übernahme fehlgeschlagen.'));
    } finally {
      setWorkingLeadId(null);
    }
  };

  // --- PIPELINE-STUFEN FREI UMBENENNEN / NEU ANLEGEN ---
  const handleRenameStage = async (stage: PipelineStage, newLabel: string) => {
    const clean = newLabel.trim();
    if (!clean || clean === stage.label) return;
    const { error } = await supabase
      .from('management_pipeline_stages')
      .update({ label: clean })
      .eq('id', stage.id);
    if (!error) {
      await logAudit('rename_stage', stage.id, `Pipeline-Stufe umbenannt in "${clean}"`);
      await loadCrmAndInbound();
    }
  };

  const handleAddStage = async (e: FormEvent) => {
    e.preventDefault();
    const clean = newStageLabel.trim();
    if (!clean) return;
    const key =
      clean
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32) || `stage_${Date.now()}`;

    const nextPos = stages.length > 0 ? Math.max(...stages.map((s) => s.position)) + 1 : 1;
    const { error } = await supabase.from('management_pipeline_stages').insert([
      {
        workspace_id: wsId,
        stage_key: `${key}_${nextPos}`,
        label: clean,
        color_hex: newStageColor,
        position: nextPos,
        is_won: newStageIsWon,
        is_lost: false,
      },
    ]);
    if (!error) {
      setNewStageLabel('');
      setNewStageIsWon(false);
      await loadCrmAndInbound();
    } else {
      setErrorMsg(error.message);
    }
  };

  const importedRefSet = new Set(
    leads.map((l) => l.source_ref_id).filter((v): v is string => Boolean(v))
  );
  const unimportedInboundCount = inboundItems.filter((i) => !importedRefSet.has(i.source_ref_id)).length;

  const filteredLeads = leads.filter((l) => {
    if (productFilter !== 'all' && l.product_interest !== productFilter) return false;
    if (sourceFilter !== 'all' && l.source_organ !== sourceFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${l.company_name} ${l.contact_first_name || ''} ${l.contact_last_name || ''} ${l.email || ''} ${l.partner_ref || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalPipelineEur = filteredLeads.reduce((acc, l) => acc + Number(l.estimated_value_eur || 0), 0);
  const handedOffCount = filteredLeads.filter((l) => Boolean(l.foerder_firma_id)).length;

  return (
    <div className="fade-in crm-wrap">
      <style>{crmStyles}</style>

      <div className="crm-between">
        <div>
          <h2 style={{ margin: 0, color: 'var(--mgmt-blue, #0F3D6E)', fontSize: '1.5rem', fontWeight: 700 }}>
            Produkt-CRM, Sales-Pipeline &amp; Förder-Brücke
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)' }}>
            Workspace: {activeWorkspace?.name || 'SONAR HQ'} · 1-Klick-Mandantenübergabe ans Fördercockpit
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button type="button" className="crm-btn" onClick={loadCrmAndInbound}>
            Aktualisieren
          </button>
          <button
            type="button"
            className="crm-btn crm-btn-pri"
            onClick={() => {
              if (showLeadForm) resetLeadForm();
              else {
                resetLeadForm();
                setShowLeadForm(true);
                setSubTab('pipeline');
              }
            }}
          >
            {showLeadForm ? 'Schließen' : '+ Neuer Kunde / Lead'}
          </button>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="crm-tabs">
        <button
          type="button"
          className={`crm-tab ${subTab === 'pipeline' ? 'crm-tab-active' : ''}`}
          onClick={() => setSubTab('pipeline')}
        >
          Sales-Pipeline ({leads.length})
        </button>
        {isHqWorkspace && (
          <button
            type="button"
            className={`crm-tab ${subTab === 'inbound' ? 'crm-tab-active' : ''}`}
            onClick={() => setSubTab('inbound')}
          >
            Organ-Eingangs-Radar ({unimportedInboundCount} neu / {inboundItems.length} gesamt)
          </button>
        )}
        <button
          type="button"
          className={`crm-tab ${subTab === 'stages' ? 'crm-tab-active' : ''}`}
          onClick={() => setSubTab('stages')}
        >
          Pipeline-Stufen anpassen ({stages.length})
        </button>
      </div>

      {/* KPIs */}
      <div className="crm-kpis">
        <div className="crm-kpi">
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Aktive Leads
          </div>
          <div style={{ fontSize: '1.48rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.2rem' }}>
            {filteredLeads.length}
          </div>
        </div>
        <div className="crm-kpi">
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Pipeline-Volumen
          </div>
          <div style={{ fontSize: '1.48rem', fontWeight: 800, color: 'var(--mgmt-blue, #0F3D6E)', marginTop: '0.2rem' }}>
            {totalPipelineEur.toLocaleString('de-DE', { minimumFractionDigits: 0 })} €
          </div>
        </div>
        <div className="crm-kpi">
          <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Ans Fördercockpit übergeben
          </div>
          <div style={{ fontSize: '1.48rem', fontWeight: 800, color: 'var(--mgmt-text, #121722)', marginTop: '0.2rem' }}>
            {handedOffCount}
          </div>
        </div>
        {isHqWorkspace && (
          <div className="crm-kpi">
            <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-muted, #475569)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
              Ziel-Kanzlei Förder-Übergabe
            </div>
            <select
              className="crm-in"
              style={{ marginTop: '0.35rem', padding: '0.38rem 0.6rem', fontSize: '0.78rem' }}
              value={targetFoerderTenantId}
              onChange={(e) => setTargetFoerderTenantId(e.target.value)}
            >
              <option value={PATIENT_ZERO_FOERDER_TENANT_ID}>
                Patient 0: Nicolas Luca Afritsch
              </option>
              {foerderTenants
                .filter((t) => t.id !== PATIENT_ZERO_FOERDER_TENANT_ID)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    Kanzlei: {t.kanzlei_name}
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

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

      {/* Lead-Formular */}
      {showLeadForm && subTab === 'pipeline' && (
        <form onSubmit={handleSaveLead} className="crm-panel">
          <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--mgmt-blue, #0F3D6E)' }}>
            {editingLeadId ? 'Kunde / Lead bearbeiten' : 'Neuen Kunden / Lead erfassen'}
          </h3>
          <div className="crm-grid">
            <div>
              <label className="crm-lbl">Firma / Unternehmensname *</label>
              <input
                type="text"
                required
                className="crm-in"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="z.B. Musterbau GmbH"
              />
            </div>
            <div>
              <label className="crm-lbl">Ansprechpartner Vorname</label>
              <input type="text" className="crm-in" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className="crm-lbl">Ansprechpartner Nachname</label>
              <input type="text" className="crm-in" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <div>
              <label className="crm-lbl">E-Mail (Pflicht für Förder-Übergabe)</label>
              <input
                type="email"
                className="crm-in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="gf@unternehmen.de"
              />
            </div>
            <div>
              <label className="crm-lbl">Telefon</label>
              <input type="text" className="crm-in" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label className="crm-lbl">Produkt / Interesse</label>
              <select className="crm-in" value={productInterest} onChange={(e) => setProductInterest(e.target.value)}>
                {Object.entries(PRODUCT_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="crm-lbl">Pipeline-Stufe</label>
              <select className="crm-in" value={stageKey} onChange={(e) => setStageKey(e.target.value)}>
                {stages.map((s) => (
                  <option key={s.id} value={s.stage_key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="crm-lbl">Potenzial / Auftragswert (€ netto)</label>
              <input
                type="number"
                step="0.01"
                className="crm-in"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
              />
            </div>
            <div>
              <label className="crm-lbl">Straße &amp; Hausnr.</label>
              <input type="text" className="crm-in" value={strasse} onChange={(e) => setStrasse(e.target.value)} />
            </div>
            <div>
              <label className="crm-lbl">PLZ</label>
              <input type="text" className="crm-in" value={plz} onChange={(e) => setPlz(e.target.value)} />
            </div>
            <div>
              <label className="crm-lbl">Ort</label>
              <input type="text" className="crm-in" value={ort} onChange={(e) => setOrt(e.target.value)} />
            </div>
            <div>
              <label className="crm-lbl">Nächstes Follow-up</label>
              <input type="date" className="crm-in" value={followupDate} onChange={(e) => setFollowupDate(e.target.value)} />
            </div>
            <div>
              <label className="crm-lbl">Partner-Ref (?ref=...)</label>
              <input type="text" className="crm-in" value={partnerRef} onChange={(e) => setPartnerRef(e.target.value)} />
            </div>
            <div>
              <label className="crm-lbl">Betreuer (E-Mail)</label>
              <input
                type="text"
                className="crm-in"
                value={assignedEmail}
                onChange={(e) => setAssignedEmail(e.target.value)}
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="crm-lbl">Projektbeschreibung / Gesprächsnotizen</label>
              <textarea
                rows={3}
                className="crm-in"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Vorhaben, BAFA-Hebel, gewünschte Pakete oder Gesprächsergebnis..."
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="crm-btn" onClick={resetLeadForm}>
              Abbrechen
            </button>
            <button type="submit" disabled={saving} className="crm-btn crm-btn-pri">
              {saving ? 'Speichert...' : editingLeadId ? 'Änderungen speichern' : 'Lead speichern'}
            </button>
          </div>
        </form>
      )}

      {/* ANSICHT 1: KANBAN SALES-PIPELINE */}
      {subTab === 'pipeline' && (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '0.7rem',
              marginBottom: '1.15rem',
            }}
          >
            <input
              type="search"
              className="crm-in"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Firma, Kontakt, E-Mail oder Partner-Ref suchen..."
            />
            <select className="crm-in" value={productFilter} onChange={(e) => setProductFilter(e.target.value)}>
              <option value="all">Alle Produkte / Spuren</option>
              {Object.entries(PRODUCT_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
            <select className="crm-in" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
              <option value="all">Alle Herkunftskanäle</option>
              {Object.entries(SOURCE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--mgmt-muted, #475569)' }}>
              Lade Sales-Pipeline...
            </div>
          ) : (
            <div className="crm-board">
              {stages.map((st) => {
                const colLeads = filteredLeads.filter((l) => l.stage_key === st.stage_key);
                return (
                  <div key={st.id} className={`crm-col ${st.is_lost ? 'crm-col-lost' : ''}`}>
                    <div className="crm-between">
                      <strong
                        style={{
                          fontSize: '0.9rem',
                          color: st.is_lost ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)',
                        }}
                      >
                        {st.label}
                      </strong>
                      <span className={`crm-badge ${st.is_lost ? 'crm-badge-alert' : ''}`}>
                        {colLeads.length}
                      </span>
                    </div>

                    {colLeads.length === 0 ? (
                      <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted, #475569)', padding: '1rem 0', textAlign: 'center' }}>
                        Keine Leads in dieser Stufe
                      </div>
                    ) : (
                      colLeads.map((lead) => {
                        const busy = workingLeadId === lead.id;
                        return (
                          <div key={lead.id} className="crm-card">
                            <div className="crm-between">
                              <span className="crm-badge">
                                {PRODUCT_LABELS[lead.product_interest] || lead.product_interest}
                              </span>
                              {Number(lead.estimated_value_eur) > 0 && (
                                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--mgmt-blue, #0F3D6E)' }}>
                                  {Number(lead.estimated_value_eur).toLocaleString('de-DE')} €
                                </span>
                              )}
                            </div>

                            <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--mgmt-text, #121722)' }}>
                              {lead.company_name}
                            </div>

                            {(lead.contact_first_name || lead.contact_last_name || lead.email) && (
                              <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted, #475569)' }}>
                                {[lead.contact_first_name, lead.contact_last_name].filter(Boolean).join(' ')}
                                {lead.email ? ` · ${lead.email}` : ''}
                              </div>
                            )}

                            {lead.phone && (
                              <div style={{ fontSize: '0.76rem', color: 'var(--mgmt-muted, #475569)' }}>
                                Tel: {lead.phone}
                              </div>
                            )}

                            {lead.partner_ref && (
                              <div style={{ fontSize: '0.73rem', color: 'var(--mgmt-blue, #0F3D6E)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontWeight: 600 }}>
                                Ref: {lead.partner_ref}
                              </div>
                            )}

                            {lead.notes && (
                              <div style={{ fontSize: '0.76rem', color: 'var(--mgmt-muted, #475569)', whiteSpace: 'pre-wrap' }}>
                                {lead.notes}
                              </div>
                            )}

                            {lead.foerder_firma_id ? (
                              <div
                                style={{
                                  fontSize: '0.74rem',
                                  padding: '0.28rem 0.55rem',
                                  borderRadius: '6px',
                                  background: 'var(--mgmt-blue-soft, #EBF4FC)',
                                  border: '1px solid var(--mgmt-blue, #0F3D6E)',
                                  color: 'var(--mgmt-blue, #0F3D6E)',
                                  fontWeight: 700,
                                }}
                              >
                                Im Fördercockpit aktiv
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                className="crm-chip crm-chip-pri"
                                style={{ textAlign: 'center' }}
                                onClick={() => handleHandoffToFoerder(lead)}
                              >
                                {busy ? 'Übergebe...' : '1-Klick ans Fördercockpit'}
                              </button>
                            )}

                            <select
                              aria-label="Pipeline-Stufe wechseln"
                              className="crm-in"
                              style={{ padding: '0.32rem 0.5rem', fontSize: '0.76rem' }}
                              value={lead.stage_key}
                              onChange={(e) => handleMoveStage(lead, e.target.value)}
                            >
                              {stages.map((opt) => (
                                <option key={opt.id} value={opt.stage_key}>
                                  Stufe: {opt.label}
                                </option>
                              ))}
                            </select>

                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
                              <button
                                type="button"
                                className="crm-chip"
                                onClick={() => handleCreateTaskFromLead(lead)}
                              >
                                + Aufgabe
                              </button>
                              <button type="button" className="crm-chip" onClick={() => openEditLead(lead)}>
                                Bearbeiten
                              </button>
                              <button
                                type="button"
                                className="crm-chip crm-chip-alert"
                                onClick={() => handleArchiveLead(lead)}
                              >
                                Archiv
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ANSICHT 2: ORGAN-EINGANGS-RADAR (HQ) */}
      {subTab === 'inbound' && isHqWorkspace && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--mgmt-muted, #475569)' }}>
            Alle Live-Eingänge aus <strong style={{ color: 'var(--mgmt-text, #121722)' }}>sonar-hub.de</strong>,{' '}
            <strong style={{ color: 'var(--mgmt-text, #121722)' }}>SONAR Cockpit</strong> (Onboarding &amp;
            Rückrufwünsche), <strong style={{ color: 'var(--mgmt-text, #121722)' }}>Support-Tickets</strong> und{' '}
            <strong style={{ color: 'var(--mgmt-text, #121722)' }}>foerder.sonar-hub.de</strong> gebündelt an einem Ort:
          </p>
          {inboundItems.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--mgmt-muted, #475569)', background: 'var(--mgmt-bg, #F4F3EE)', border: '1px solid var(--mgmt-border, #D6DCE5)', borderRadius: '12px' }}>
              Aktuell keine Organ-Eingänge vorhanden.
            </div>
          ) : (
            inboundItems.map((item) => {
              const alreadyInCrm = importedRefSet.has(item.source_ref_id);
              return (
                <div
                  key={item.uid}
                  style={{
                    padding: '1rem 1.2rem',
                    borderRadius: '12px',
                    background: 'var(--mgmt-bg, #F4F3EE)',
                    border: '1px solid var(--mgmt-border, #D6DCE5)',
                    borderLeft: `4px solid ${item.isAlert ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.85rem',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
                    <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className={`crm-badge ${item.isAlert ? 'crm-badge-alert' : ''}`}>
                        {item.badge}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--mgmt-muted, #475569)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                        {new Date(item.created_at).toLocaleString('de-DE')}
                      </span>
                      {item.partner_ref && (
                        <span style={{ fontSize: '0.73rem', color: 'var(--mgmt-blue, #0F3D6E)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontWeight: 600 }}>
                          Ref: {item.partner_ref}
                        </span>
                      )}
                    </div>
                    <strong style={{ fontSize: '1rem', color: 'var(--mgmt-text, #121722)' }}>{item.company_name}</strong>
                    <div style={{ fontSize: '0.82rem', color: 'var(--mgmt-muted, #475569)' }}>
                      {[item.contact_first_name, item.contact_last_name].filter(Boolean).join(' ')}
                      {item.email ? ` · ${item.email}` : ''}
                      {item.phone ? ` · Tel: ${item.phone}` : ''}
                    </div>
                    {item.notes && (
                      <div style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)' }}>{item.notes}</div>
                    )}
                  </div>

                  <div>
                    {alreadyInCrm ? (
                      <span className="crm-badge" style={{ padding: '0.4rem 0.78rem', fontSize: '0.8rem' }}>
                        In Pipeline
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={workingLeadId === item.uid}
                        className="crm-btn crm-btn-pri"
                        onClick={() => handleImportInbound(item)}
                      >
                        {workingLeadId === item.uid ? 'Übernimmt...' : '+ In Sales-Pipeline übernehmen'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ANSICHT 3: FREI BENENNBARE PIPELINE-STUFEN */}
      {subTab === 'stages' && (
        <div style={{ display: 'grid', gap: '1.2rem', maxWidth: '720px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {stages.map((st) => (
              <div
                key={st.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  background: 'var(--mgmt-bg, #F4F3EE)',
                  border: '1px solid var(--mgmt-border, #D6DCE5)',
                  borderLeft: `4px solid ${st.is_lost ? 'var(--mgmt-orange, #C2410C)' : 'var(--mgmt-blue, #0F3D6E)'}`,
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                }}
              >
                <span style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)', width: '28px', fontWeight: 700 }}>
                  #{st.position}
                </span>
                <input
                  type="text"
                  defaultValue={st.label}
                  className="crm-in"
                  style={{ background: 'var(--mgmt-surface, #FDFCF9)' }}
                  onBlur={(e) => handleRenameStage(st, e.target.value)}
                  aria-label={`Stufenname ${st.label}`}
                />
                <span style={{ fontSize: '0.74rem', color: 'var(--mgmt-muted, #475569)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                  ({st.stage_key})
                </span>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddStage}
            className="crm-panel"
            style={{
              display: 'flex',
              gap: '0.75rem',
              flexWrap: 'wrap',
              alignItems: 'end',
              marginBottom: 0,
            }}
          >
            <div style={{ flex: 1, minWidth: '200px' }}>
              <label className="crm-lbl">Weitere Pipeline-Stufe hinzufügen</label>
              <input
                type="text"
                required
                className="crm-in"
                style={{ background: 'var(--mgmt-surface, #FDFCF9)' }}
                value={newStageLabel}
                onChange={(e) => setNewStageLabel(e.target.value)}
                placeholder="z.B. Nachfassen Q1 / Warteliste"
              />
            </div>
            <div>
              <label className="crm-lbl">Akzentfarbe</label>
              <input
                type="color"
                value={newStageColor}
                onChange={(e) => setNewStageColor(e.target.value)}
                style={{
                  height: '38px',
                  width: '56px',
                  background: 'var(--mgmt-surface, #FDFCF9)',
                  border: '1px solid var(--mgmt-border, #D6DCE5)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                }}
              />
            </div>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.82rem',
                color: 'var(--mgmt-muted, #475569)',
                paddingBottom: '0.45rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={newStageIsWon}
                onChange={(e) => setNewStageIsWon(e.target.checked)}
              />
              Abschluss-Stufe
            </label>
            <button type="submit" className="crm-btn crm-btn-pri">
              + Stufe anlegen
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
