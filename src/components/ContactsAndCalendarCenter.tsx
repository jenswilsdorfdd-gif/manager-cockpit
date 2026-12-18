// src/components/ContactsAndCalendarCenter.tsx
// Stufe 4.6 (Block F Teil 2): Kanonisches Adressbuch, CSV-/vCard-Import,
// 4-stufiger DSGVO/UWG-Geburtstagsgruss-Schutz (24h-Freigabe vs. Vollautomatik)
// sowie Kombi-Kalender inkl. SHA-256 webcal:// Smartphone- & Outlook-Abo.
// Design: SONAR Papier-Weiss / Schiefer-Dark (3-Farben-System, 0 Emojis).

import { useState, useEffect, useCallback, useMemo, type ChangeEvent, type FormEvent, type CSSProperties } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';
import {
  CONTACT_ROLE_LABELS,
  type ContactRole,
  type ParsedImportContact,
  downloadSampleContactsCsv,
  downloadSingleEventIcs,
  formatBirthdayDisplay,
  getEffectiveBirthdayForYear,
  isRoleBlockedForBirthday,
  parseCsvContacts,
  parseFlexibleBirthdate,
  parseVcardText,
  readFileTextSmartEncoding,
} from '../lib/contactImportAndIcs';

interface ContactsAndCalendarCenterProps {
  onDataChanged?: () => void;
}

type SubTab = 'contacts' | 'import' | 'birthdays' | 'calendar';

interface SonarContactRow {
  id: string;
  workspace_id: string | null;
  owner_user_id: string | null;
  mandant_firma: string | null;
  contact_role: ContactRole;
  salutation: string | null;
  title_prefix: string | null;
  first_name: string | null;
  last_name: string | null;
  display_name: string;
  company_name: string | null;
  department: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  fax: string | null;
  website: string | null;
  street: string | null;
  postal_code: string | null;
  city: string | null;
  country: string;
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  birthday_opt_in: boolean;
  birthday_opt_in_basis: string | null;
  birthday_opt_in_at: string | null;
  birthday_opt_in_actor_email: string | null;
  birthday_unsubscribed_at: string | null;
  birthday_last_sent_year: number | null;
  birthday_last_status: string | null;
  birthday_skip_year: number | null;
  birthday_approved_year: number | null;
  notes: string | null;
  import_source: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

interface BirthdaySettingsForm {
  id?: string;
  is_enabled: boolean;
  dispatch_mode: 'preview_24h' | 'auto_send';
  leap_day_rule: 'march_1' | 'feb_28';
  sender_display_name: string;
  reply_to_email: string;
  notify_preview_email: string;
  subject_template: string;
  body_template: string;
}

interface BirthdayLogRow {
  id: string;
  contact_id: string;
  dispatch_year: number;
  event_type: string;
  recipient_email: string | null;
  details: string | null;
  created_at: string;
}

interface CalendarEventRow {
  id: string;
  workspace_id: string | null;
  title: string;
  description: string | null;
  location: string | null;
  event_category: 'termin' | 'frist' | 'wiedervorlage' | 'telefonat' | 'steuer_compliance' | 'intern';
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  contact_id: string | null;
  status: 'planned' | 'completed' | 'cancelled';
}

interface TaskCalendarItem {
  id: string;
  title: string;
  due_date: string;
  priority: string | null;
  status: string | null;
}

interface PublicBookingItem {
  id: string;
  host_key: string;
  slot_start: string;
  slot_end: string;
  customer_name: string;
  customer_company?: string | null;
  interest_product?: string | null;
  status: string;
}

interface FeedTokenStatus {
  has_active_token: boolean;
  token_hint?: string;
  include_birthdays?: boolean;
  include_tasks_and_deadlines?: boolean;
  last_accessed_at?: string | null;
  created_at?: string | null;
}

interface UnifiedCalendarEntry {
  uid: string;
  dateKey: string; // YYYY-MM-DD
  timeLabel: string;
  title: string;
  subtitle: string;
  kind: 'event' | 'birthday' | 'task' | 'booking';
  isAlert: boolean;
  rawEvent?: CalendarEventRow;
}

const DEFAULT_BDAY_SETTINGS: BirthdaySettingsForm = {
  is_enabled: true,
  dispatch_mode: 'preview_24h',
  leap_day_rule: 'march_1',
  sender_display_name: '',
  reply_to_email: '',
  notify_preview_email: '',
  subject_template: 'Herzlichen Glückwunsch zum Geburtstag, {{anrede_name}}',
  body_template:
    'Guten Tag {{anrede_name}},\n\nwir wünschen Ihnen zu Ihrem heutigen Geburtstag alles Gute, viel Gesundheit und weiterhin viel Erfolg für das neue Lebensjahr.\n\nMit freundlichen Grüßen\n{{absender_name}}',
};

const EVENT_CATEGORY_LABELS: Record<CalendarEventRow['event_category'], string> = {
  termin: 'Termin / Besprechung',
  frist: 'Frist / Stichtag',
  wiedervorlage: 'Wiedervorlage',
  telefonat: 'Telefonat / Call',
  steuer_compliance: 'Steuer / Compliance',
  intern: 'Interner Vermerk',
};

const MONTH_NAMES_DE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

const WEEKDAYS_SHORT_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

function toLocalYmd(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getSupabaseFunctionsBaseUrl(): string {
  const rawUrl =
    (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
    'https://loyzfkxkuyypgteskxkm.supabase.co';
  return `${rawUrl.replace(/\/+$/, '')}/functions/v1/sonar-contacts-calendar`;
}

function computeDaysUntilBirthday(
  birthMonth: number,
  birthDay: number,
  leapRule: 'march_1' | 'feb_28'
): { days: number; targetYear: number; effMonth: number; effDay: number; shifted: boolean } {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisYear = todayMidnight.getFullYear();

  const effThis = getEffectiveBirthdayForYear(birthMonth, birthDay, thisYear, leapRule);
  const candidateThis = new Date(thisYear, effThis.month - 1, effThis.day);

  if (candidateThis.getTime() >= todayMidnight.getTime()) {
    const diff = Math.round((candidateThis.getTime() - todayMidnight.getTime()) / 86400000);
    return {
      days: diff,
      targetYear: thisYear,
      effMonth: effThis.month,
      effDay: effThis.day,
      shifted: effThis.shiftedFromLeap,
    };
  }

  const nextYear = thisYear + 1;
  const effNext = getEffectiveBirthdayForYear(birthMonth, birthDay, nextYear, leapRule);
  const candidateNext = new Date(nextYear, effNext.month - 1, effNext.day);
  const diff = Math.round((candidateNext.getTime() - todayMidnight.getTime()) / 86400000);
  return {
    days: diff,
    targetYear: nextYear,
    effMonth: effNext.month,
    effDay: effNext.day,
    shifted: effNext.shiftedFromLeap,
  };
}

export default function ContactsAndCalendarCenter({ onDataChanged }: ContactsAndCalendarCenterProps) {
  const { activeWorkspaceId, activeWorkspace, isHqWorkspace, actorEmail } = useManagement();
  const wsId = activeWorkspaceId || HQ_WORKSPACE_ID;

  const [activeTab, setActiveTab] = useState<SubTab>('contacts');
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);

  // Datenbestaende
  const [contacts, setContacts] = useState<SonarContactRow[]>([]);
  const [bdaySettings, setBdaySettings] = useState<BirthdaySettingsForm>(DEFAULT_BDAY_SETTINGS);
  const [bdayLogs, setBdayLogs] = useState<BirthdayLogRow[]>([]);
  const [calEvents, setCalEvents] = useState<CalendarEventRow[]>([]);
  const [wsTasks, setWsTasks] = useState<TaskCalendarItem[]>([]);
  const [hqBookings, setHqBookings] = useState<PublicBookingItem[]>([]);

  // Filter im Adressbuch
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [onlyOptIn, setOnlyOptIn] = useState<boolean>(false);

  // Kontakt-Editor (Neu / Bearbeiten)
  const [showContactForm, setShowContactForm] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formRole, setFormRole] = useState<ContactRole>('kunde');
  const [formSalutation, setFormSalutation] = useState<string>('');
  const [formTitlePrefix, setFormTitlePrefix] = useState<string>('');
  const [formFirstName, setFormFirstName] = useState<string>('');
  const [formLastName, setFormLastName] = useState<string>('');
  const [formDisplayName, setFormDisplayName] = useState<string>('');
  const [formCompany, setFormCompany] = useState<string>('');
  const [formJobTitle, setFormJobTitle] = useState<string>('');
  const [formEmail, setFormEmail] = useState<string>('');
  const [formPhone, setFormPhone] = useState<string>('');
  const [formMobile, setFormMobile] = useState<string>('');
  const [formStreet, setFormStreet] = useState<string>('');
  const [formPostalCode, setFormPostalCode] = useState<string>('');
  const [formCity, setFormCity] = useState<string>('');
  const [formBirthdayRaw, setFormBirthdayRaw] = useState<string>('');
  const [formNotes, setFormNotes] = useState<string>('');

  // CSV / vCard Import-Status
  const [importDefaultRole, setImportDefaultRole] = useState<ContactRole>('kunde');
  const [importSourceType, setImportSourceType] = useState<'csv' | 'vcard'>('csv');
  const [importFileName, setImportFileName] = useState<string>('');
  const [importPreview, setImportPreview] = useState<ParsedImportContact[]>([]);

  // Kalender-Steuerung
  const [calMonthDate, setCalMonthDate] = useState<Date>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toLocalYmd(new Date()));
  const [showEventModal, setShowEventModal] = useState<boolean>(false);
  const [evTitle, setEvTitle] = useState<string>('');
  const [evCategory, setEvCategory] = useState<CalendarEventRow['event_category']>('termin');
  const [evDate, setEvDate] = useState<string>(() => toLocalYmd(new Date()));
  const [evStartTime, setEvStartTime] = useState<string>('10:00');
  const [evEndTime, setEvEndTime] = useState<string>('11:00');
  const [evAllDay, setEvAllDay] = useState<boolean>(false);
  const [evLocation, setEvLocation] = useState<string>('');
  const [evContactId, setEvContactId] = useState<string>('');
  const [evDescription, setEvDescription] = useState<string>('');

  // Smartphone-/Outlook-Abo (webcal://)
  const [feedStatus, setFeedStatus] = useState<FeedTokenStatus>({ has_active_token: false });
  const [freshRawToken, setFreshRawToken] = useState<string>('');
  const [feedIncludeBirthdays, setFeedIncludeBirthdays] = useState<boolean>(true);
  const [feedIncludeTasks, setFeedIncludeTasks] = useState<boolean>(true);

  const showMsg = (type: 'ok' | 'warn', text: string) => {
    setFeedback({ type, text });
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [contactsRes, settingsRes, logsRes, eventsRes, tasksRes, tokenRes] =
        await Promise.allSettled([
          supabase
            .from('sonar_contacts')
            .select('*')
            .eq('workspace_id', wsId)
            .eq('is_archived', false)
            .order('display_name', { ascending: true }),
          supabase
            .from('sonar_birthday_settings')
            .select('*')
            .eq('workspace_id', wsId)
            .eq('mandant_firma', '__DEFAULT__')
            .maybeSingle(),
          supabase
            .from('sonar_birthday_dispatch_log')
            .select('id, contact_id, dispatch_year, event_type, recipient_email, details, created_at')
            .eq('workspace_id', wsId)
            .order('created_at', { ascending: false })
            .limit(30),
          supabase
            .from('sonar_calendar_events')
            .select('*')
            .eq('workspace_id', wsId)
            .neq('status', 'cancelled')
            .order('starts_at', { ascending: true }),
          supabase
            .from('tasks')
            .select('id, title, due_date, priority, status')
            .eq('workspace_id', wsId)
            .not('due_date', 'is', null),
          supabase.rpc('get_my_calendar_feed_token_status', { p_workspace_id: wsId }),
        ]);

      if (contactsRes.status === 'fulfilled' && contactsRes.value.data) {
        setContacts(contactsRes.value.data as SonarContactRow[]);
      }

      if (settingsRes.status === 'fulfilled' && settingsRes.value.data) {
        const s = settingsRes.value.data as Record<string, unknown>;
        setBdaySettings({
          id: String(s.id || ''),
          is_enabled: s.is_enabled !== false,
          dispatch_mode: s.dispatch_mode === 'auto_send' ? 'auto_send' : 'preview_24h',
          leap_day_rule: s.leap_day_rule === 'feb_28' ? 'feb_28' : 'march_1',
          sender_display_name: String(s.sender_display_name || ''),
          reply_to_email: String(s.reply_to_email || ''),
          notify_preview_email: String(s.notify_preview_email || ''),
          subject_template: String(s.subject_template || DEFAULT_BDAY_SETTINGS.subject_template),
          body_template: String(s.body_template || DEFAULT_BDAY_SETTINGS.body_template),
        });
      } else {
        const cleanWsName = (activeWorkspace?.name || 'SONAR')
          .replace(/\s*\(.*?\)\s*/g, '')
          .trim();
        setBdaySettings({
          ...DEFAULT_BDAY_SETTINGS,
          sender_display_name: cleanWsName,
          reply_to_email: actorEmail || '',
          notify_preview_email: actorEmail || '',
        });
      }

      if (logsRes.status === 'fulfilled' && logsRes.value.data) {
        setBdayLogs(logsRes.value.data as BirthdayLogRow[]);
      }

      if (eventsRes.status === 'fulfilled' && eventsRes.value.data) {
        setCalEvents(eventsRes.value.data as CalendarEventRow[]);
      }

      if (tasksRes.status === 'fulfilled' && tasksRes.value.data) {
        setWsTasks(tasksRes.value.data as TaskCalendarItem[]);
      }

      if (tokenRes.status === 'fulfilled' && tokenRes.value.data) {
        const st = tokenRes.value.data as FeedTokenStatus;
        setFeedStatus(st);
        if (typeof st.include_birthdays === 'boolean') {
          setFeedIncludeBirthdays(st.include_birthdays);
        }
        if (typeof st.include_tasks_and_deadlines === 'boolean') {
          setFeedIncludeTasks(st.include_tasks_and_deadlines);
        }
      }

      if (isHqWorkspace) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (token) {
          const { data: bData } = await supabase.functions.invoke('sonar-public-advisor_index', {
            body: { action: 'hq_list' },
            headers: { Authorization: `Bearer ${token}` },
          });
          if (bData?.bookings && Array.isArray(bData.bookings)) {
            setHqBookings(bData.bookings as PublicBookingItem[]);
          }
        }
      } else {
        setHqBookings([]);
      }
    } finally {
      setLoading(false);
    }
  }, [wsId, activeWorkspace?.name, actorEmail, isHqWorkspace]);

  useEffect(() => {
    setFreshRawToken('');
    loadAll();
  }, [loadAll]);

  // --------------------------------------------------------------------------
  // KONTAKT ANLEGEN / BEARBEITEN / OPT-IN / CRM-SYNC
  // --------------------------------------------------------------------------

  const resetContactForm = () => {
    setEditingId(null);
    setFormRole('kunde');
    setFormSalutation('');
    setFormTitlePrefix('');
    setFormFirstName('');
    setFormLastName('');
    setFormDisplayName('');
    setFormCompany('');
    setFormJobTitle('');
    setFormEmail('');
    setFormPhone('');
    setFormMobile('');
    setFormStreet('');
    setFormPostalCode('');
    setFormCity('');
    setFormBirthdayRaw('');
    setFormNotes('');
  };

  const openNewContact = () => {
    resetContactForm();
    setShowContactForm(true);
  };

  const openEditContact = (c: SonarContactRow) => {
    setEditingId(c.id);
    setFormRole(c.contact_role);
    setFormSalutation(c.salutation || '');
    setFormTitlePrefix(c.title_prefix || '');
    setFormFirstName(c.first_name || '');
    setFormLastName(c.last_name || '');
    setFormDisplayName(c.display_name || '');
    setFormCompany(c.company_name || '');
    setFormJobTitle(c.job_title || '');
    setFormEmail(c.email || '');
    setFormPhone(c.phone || '');
    setFormMobile(c.mobile || '');
    setFormStreet(c.street || '');
    setFormPostalCode(c.postal_code || '');
    setFormCity(c.city || '');
    setFormBirthdayRaw(
      c.birth_day && c.birth_month
        ? formatBirthdayDisplay(c.birth_day, c.birth_month, c.birth_year)
        : ''
    );
    setFormNotes(c.notes || '');
    setShowContactForm(true);
  };

  const handleSaveContact = async (e: FormEvent) => {
    e.preventDefault();
    const builtDisplay =
      formDisplayName.trim() ||
      [formFirstName.trim(), formLastName.trim()].filter(Boolean).join(' ').trim() ||
      formCompany.trim() ||
      formEmail.trim();

    if (!builtDisplay) {
      showMsg('warn', 'Bitte mindestens einen Namen, eine Firma oder eine E-Mail-Adresse eingeben.');
      return;
    }

    const parsedBday = parseFlexibleBirthdate(formBirthdayRaw);
    if (formBirthdayRaw.trim() && (!parsedBday.day || !parsedBday.month)) {
      showMsg(
        'warn',
        'Geburtsdatum konnte nicht erkannt werden. Bitte als TT.MM.JJJJ oder TT.MM. eingeben.'
      );
      return;
    }

    setBusyAction(true);
    try {
      const payload: Record<string, unknown> = {
        workspace_id: wsId,
        contact_role: formRole,
        salutation: formSalutation.trim() || null,
        title_prefix: formTitlePrefix.trim() || null,
        first_name: formFirstName.trim() || null,
        last_name: formLastName.trim() || null,
        display_name: builtDisplay,
        company_name: formCompany.trim() || null,
        job_title: formJobTitle.trim() || null,
        email: formEmail.trim() || null,
        phone: formPhone.trim() || null,
        mobile: formMobile.trim() || null,
        street: formStreet.trim() || null,
        postal_code: formPostalCode.trim() || null,
        city: formCity.trim() || null,
        birth_day: parsedBday.day,
        birth_month: parsedBday.month,
        birth_year: parsedBday.year,
        notes: formNotes.trim() || null,
      };

      // Falls Rolle auf Gegner/Behoerde/Gericht/Inkasso geaendert oder E-Mail/Geburtsdatum entfernt wurde -> Opt-in automatisch deaktivieren
      if (
        isRoleBlockedForBirthday(formRole) ||
        !parsedBday.day ||
        !parsedBday.month ||
        !formEmail.trim()
      ) {
        payload.birthday_opt_in = false;
      }

      if (editingId) {
        const { error } = await supabase
          .from('sonar_contacts')
          .update(payload)
          .eq('id', editingId);
        if (error) throw error;
        showMsg('ok', `Kontakt "${builtDisplay}" wurde aktualisiert.`);
      } else {
        payload.birthday_opt_in = false;
        payload.import_source = 'manual';
        const { error } = await supabase.from('sonar_contacts').insert(payload);
        if (error) throw error;
        showMsg('ok', `Kontakt "${builtDisplay}" wurde im Adressbuch angelegt.`);
      }

      setShowContactForm(false);
      resetContactForm();
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleArchiveContact = async (c: SonarContactRow) => {
    if (!window.confirm(`Kontakt "${c.display_name}" wirklich aus dem aktiven Adressbuch entfernen?`)) {
      return;
    }
    setBusyAction(true);
    try {
      const { error } = await supabase
        .from('sonar_contacts')
        .update({ is_archived: true, birthday_opt_in: false })
        .eq('id', c.id);
      if (error) throw error;
      showMsg('ok', `Kontakt "${c.display_name}" wurde archiviert.`);
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Archivieren fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleBirthdayOptIn = async (c: SonarContactRow) => {
    const nextState = !c.birthday_opt_in;
    setBusyAction(true);
    try {
      const { error } = await supabase.rpc('set_sonar_contact_birthday_opt_in', {
        p_contact_id: c.id,
        p_opt_in: nextState,
        p_basis: c.contact_role === 'kunde' ? 'bestandskunde' : 'geschaeftspartner',
      });
      if (error) throw error;
      showMsg(
        'ok',
        nextState
          ? `Geburtstagsgruß (Opt-in) für "${c.display_name}" aktiviert.`
          : `Geburtstagsgruß für "${c.display_name}" ausgeschaltet.`
      );
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      showMsg(
        'warn',
        err instanceof Error ? err.message : 'Opt-in konnte wegen Sicherheitsprüfung nicht aktiviert werden.'
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleReviewBirthdayYear = async (
    c: SonarContactRow,
    action: 'approve' | 'skip',
    targetYear: number
  ) => {
    setBusyAction(true);
    try {
      const { error } = await supabase.rpc('review_sonar_contact_birthday_year', {
        p_contact_id: c.id,
        p_action: action,
        p_year: targetYear,
      });
      if (error) throw error;
      showMsg(
        'ok',
        action === 'approve'
          ? `Geburtstagsgruß ${targetYear} für "${c.display_name}" freigegeben.`
          : `Geburtstagsgruß ${targetYear} für "${c.display_name}" übersprungen.`
      );
      await loadAll();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Aktion fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSyncCrmLeads = async () => {
    setBusyAction(true);
    try {
      const { data, error } = await supabase.rpc('sync_crm_leads_to_sonar_contacts', {
        p_workspace_id: wsId,
      });
      if (error) throw error;
      const ins = Number(data?.inserted_count || 0);
      const lnk = Number(data?.linked_count || 0);
      showMsg(
        'ok',
        `CRM-Abgleich abgeschlossen: ${ins} neue Kontakte übernommen, ${lnk} bestehende verknüpft (Geburtstagsgruß standardmäßig AUS).`
      );
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'CRM-Übernahme fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  // --------------------------------------------------------------------------
  // CSV / VCARD DATEI-UPLOAD & IMPORT
  // --------------------------------------------------------------------------

  const handleImportFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const rawText = await readFileTextSmartEncoding(file);
      const lowerName = file.name.toLowerCase();
      const isVcard =
        lowerName.endsWith('.vcf') ||
        lowerName.endsWith('.vcard') ||
        /BEGIN:VCARD/i.test(rawText);

      setImportFileName(file.name);

      if (isVcard) {
        setImportSourceType('vcard');
        const parsed = parseVcardText(rawText, importDefaultRole);
        setImportPreview(parsed);
        showMsg(
          parsed.length > 0 ? 'ok' : 'warn',
          parsed.length > 0
            ? `${parsed.length} Kontakte aus vCard "${file.name}" erkannt. Bitte Vorschau prüfen und speichern.`
            : `Keine gültigen Kontakte in "${file.name}" gefunden.`
        );
      } else {
        setImportSourceType('csv');
        const { contacts: parsed } = parseCsvContacts(rawText, importDefaultRole);
        setImportPreview(parsed);
        showMsg(
          parsed.length > 0 ? 'ok' : 'warn',
          parsed.length > 0
            ? `${parsed.length} Kontakte aus CSV "${file.name}" erkannt. Bitte Vorschau prüfen und speichern.`
            : `Keine gültigen Zeilen in "${file.name}" erkannt.`
        );
      }
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Datei konnte nicht gelesen werden.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCommitBulkImport = async () => {
    if (importPreview.length === 0) return;
    setBusyAction(true);
    try {
      const { data, error } = await supabase.rpc('bulk_import_sonar_contacts', {
        p_contacts: importPreview,
        p_workspace_id: wsId,
        p_import_source: importSourceType,
        p_mandant_firma: null,
      });
      if (error) throw error;

      const ins = Number(data?.inserted_count || 0);
      const upd = Number(data?.updated_count || 0);
      const skp = Number(data?.skipped_count || 0);

      showMsg(
        'ok',
        `Import erfolgreich: ${ins} neu angelegt, ${upd} bestehende ergänzt${
          skp > 0 ? `, ${skp} übersprungen` : ''
        } (alle mit Geburtstagsgruß = AUS).`
      );
      setImportPreview([]);
      setImportFileName('');
      setActiveTab('contacts');
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Import fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  // --------------------------------------------------------------------------
  // GEBURTSTAGS-EINSTELLUNGEN & TEST-VERSAND
  // --------------------------------------------------------------------------

  const handleSaveBirthdaySettings = async (e: FormEvent) => {
    e.preventDefault();
    if (bdaySettings.reply_to_email.toLowerCase().endsWith('@in.sonar-hub.de')) {
      showMsg('warn', 'Loop-Schutz: Bitte keine @in.sonar-hub.de-Adresse als Antwort-E-Mail eintragen.');
      return;
    }

    setBusyAction(true);
    try {
      const payload = {
        workspace_id: wsId,
        mandant_firma: '__DEFAULT__',
        is_enabled: bdaySettings.is_enabled,
        dispatch_mode: bdaySettings.dispatch_mode,
        leap_day_rule: bdaySettings.leap_day_rule,
        sender_display_name: bdaySettings.sender_display_name.trim() || null,
        reply_to_email: bdaySettings.reply_to_email.trim() || null,
        notify_preview_email: bdaySettings.notify_preview_email.trim() || null,
        subject_template: bdaySettings.subject_template.trim(),
        body_template: bdaySettings.body_template.trim(),
        updated_by_email: actorEmail || null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('sonar_birthday_settings')
        .upsert(payload, { onConflict: 'workspace_id,mandant_firma' });

      if (error) throw error;
      showMsg('ok', 'Geburtstags-Einstellungen und Grußtext-Vorlage wurden gespeichert.');
      await loadAll();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Speichern der Einstellungen fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSendTestGreeting = async () => {
    setBusyAction(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Keine aktive Sitzung gefunden.');

      const { data, error } = await supabase.functions.invoke('sonar-contacts-calendar', {
        body: {
          action: 'send_test_greeting',
          workspace_id: wsId,
          sender_display_name: bdaySettings.sender_display_name,
          reply_to_email: bdaySettings.reply_to_email,
          subject_template: bdaySettings.subject_template,
          body_template: bdaySettings.body_template,
        },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (error || !data?.ok) {
        throw new Error(data?.error || error?.message || 'Test-Versand fehlgeschlagen.');
      }
      showMsg('ok', `Test-Vorschau wurde an ${data.sent_to} gesendet.`);
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Test-Versand fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRunScopeNow = async () => {
    setBusyAction(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Keine aktive Sitzung gefunden.');

      const { data, error } = await supabase.functions.invoke('sonar-contacts-calendar', {
        body: { action: 'run_my_scope_now', workspace_id: wsId },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (error || !data?.ok) {
        throw new Error(data?.error || error?.message || 'Prüflauf fehlgeschlagen.');
      }
      showMsg(
        'ok',
        `Prüflauf abgeschlossen: ${data.sent_count ?? 0} gesendet, ${
          data.preview_notified_count ?? 0
        } Vorab-Hinweise, ${data.awaiting_approval_count ?? 0} warten auf Freigabe, ${
          data.blocked_opponent_count ?? 0
        } Gegner blockiert.`
      );
      await loadAll();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Prüflauf fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  // --------------------------------------------------------------------------
  // KALENDER-TERMINE & WEBCAL-ABO-LINK
  // --------------------------------------------------------------------------

  const handleCreateCalendarEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) {
      showMsg('warn', 'Bitte einen Titel für den Termin eingeben.');
      return;
    }

    const startIso = evAllDay
      ? new Date(`${evDate}T00:00:00`).toISOString()
      : new Date(`${evDate}T${evStartTime || '09:00'}:00`).toISOString();
    const endIso = evAllDay
      ? null
      : new Date(`${evDate}T${evEndTime || evStartTime || '10:00'}:00`).toISOString();

    setBusyAction(true);
    try {
      const { error } = await supabase.from('sonar_calendar_events').insert({
        workspace_id: wsId,
        title: evTitle.trim(),
        event_category: evCategory,
        starts_at: startIso,
        ends_at: endIso,
        all_day: evAllDay,
        location: evLocation.trim() || null,
        contact_id: evContactId || null,
        description: evDescription.trim() || null,
        status: 'planned',
      });
      if (error) throw error;

      showMsg('ok', `Termin "${evTitle.trim()}" wurde im Kalender eingetragen.`);
      setShowEventModal(false);
      setEvTitle('');
      setEvLocation('');
      setEvContactId('');
      setEvDescription('');
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Termin konnte nicht gespeichert werden.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteCalendarEvent = async (ev: CalendarEventRow) => {
    if (!window.confirm(`Termin "${ev.title}" wirklich löschen?`)) return;
    setBusyAction(true);
    try {
      const { error } = await supabase.from('sonar_calendar_events').delete().eq('id', ev.id);
      if (error) throw error;
      showMsg('ok', `Termin "${ev.title}" wurde gelöscht.`);
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Löschen fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateFeedToken = async () => {
    setBusyAction(true);
    try {
      const { data, error } = await supabase.rpc('create_my_calendar_feed_token', {
        p_workspace_id: wsId,
        p_include_birthdays: feedIncludeBirthdays,
        p_include_tasks_and_deadlines: feedIncludeTasks,
      });
      if (error) throw error;
      setFreshRawToken(String(data?.raw_token || ''));
      showMsg(
        'ok',
        'Persönlicher Smartphone- & Outlook-Kalenderlink wurde erstellt. Bitte unten direkt kopieren.'
      );
      await loadAll();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Kalenderlink konnte nicht erstellt werden.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRevokeFeedToken = async () => {
    if (
      !window.confirm(
        'Aktiven Smartphone-/Outlook-Kalenderlink wirklich sperren? Bestehende Handy-Abos rufen danach keine Daten mehr ab.'
      )
    ) {
      return;
    }
    setBusyAction(true);
    try {
      const { error } = await supabase.rpc('revoke_my_calendar_feed_token', {
        p_workspace_id: wsId,
      });
      if (error) throw error;
      setFreshRawToken('');
      showMsg('ok', 'Kalenderlink wurde widerrufen.');
      await loadAll();
    } catch (err) {
      showMsg('warn', err instanceof Error ? err.message : 'Widerruf fehlgeschlagen.');
    } finally {
      setBusyAction(false);
    }
  };

  const copyToClipboard = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showMsg('ok', `${label} in die Zwischenablage kopiert.`);
    } catch {
      showMsg('warn', 'Kopieren im Browser blockiert – bitte Text manuell markieren.');
    }
  };

  // --------------------------------------------------------------------------
  // ABGELEITETE LISTEN & MONATS-RASTER
  // --------------------------------------------------------------------------

  const filteredContacts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return contacts.filter((c) => {
      if (roleFilter !== 'ALL' && c.contact_role !== roleFilter) return false;
      if (onlyOptIn && !c.birthday_opt_in) return false;
      if (!q) return true;
      return (
        c.display_name.toLowerCase().includes(q) ||
        (c.company_name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.mobile || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q)
      );
    });
  }, [contacts, searchTerm, roleFilter, onlyOptIn]);

  const upcomingBirthdays = useMemo(() => {
    return contacts
      .filter((c) => c.birth_day && c.birth_month)
      .map((c) => {
        const info = computeDaysUntilBirthday(
          Number(c.birth_month),
          Number(c.birth_day),
          bdaySettings.leap_day_rule
        );
        return { contact: c, ...info };
      })
      .filter((row) => row.days <= 45)
      .sort((a, b) => a.days - b.days);
  }, [contacts, bdaySettings.leap_day_rule]);

  const contactNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of contacts) m.set(c.id, c.display_name);
    return m;
  }, [contacts]);

  const unifiedEntries = useMemo<UnifiedCalendarEntry[]>(() => {
    const list: UnifiedCalendarEntry[] = [];
    const viewYear = calMonthDate.getFullYear();

    // 1. Eigene Termine
    for (const ev of calEvents) {
      const d = new Date(ev.starts_at);
      const dateKey = toLocalYmd(d);
      const timeLabel = ev.all_day
        ? 'Ganztägig'
        : d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      const linkedContact = ev.contact_id ? contactNameById.get(ev.contact_id) : null;
      list.push({
        uid: `ev-${ev.id}`,
        dateKey,
        timeLabel,
        title: ev.title,
        subtitle: [EVENT_CATEGORY_LABELS[ev.event_category], linkedContact, ev.location]
          .filter(Boolean)
          .join(' · '),
        kind: 'event',
        isAlert: ev.event_category === 'frist',
        rawEvent: ev,
      });
    }

    // 2. Kontakt-Geburtstage fuer das angezeigte Kalenderjahr (+ Nachbarjahr am Jahreswechsel)
    for (const yr of [viewYear - 1, viewYear, viewYear + 1]) {
      for (const c of contacts) {
        if (!c.birth_day || !c.birth_month) continue;
        const eff = getEffectiveBirthdayForYear(
          Number(c.birth_month),
          Number(c.birth_day),
          yr,
          bdaySettings.leap_day_rule
        );
        const pad = (n: number) => String(n).padStart(2, '0');
        const dateKey = `${yr}-${pad(eff.month)}-${pad(eff.day)}`;
        const ageStr = c.birth_year && yr > c.birth_year ? ` (${yr - c.birth_year}.)` : '';
        list.push({
          uid: `bday-${c.id}-${yr}`,
          dateKey,
          timeLabel: 'Geburtstag',
          title: `${c.display_name}${ageStr}`,
          subtitle: c.birthday_opt_in
            ? 'Geburtstagsgruß aktiv (Opt-in)'
            : 'Im Adressbuch (kein Auto-Gruß)',
          kind: 'birthday',
          isAlert: c.birthday_opt_in,
        });
      }
    }

    // 3. Offene Aufgaben mit Faelligkeit
    for (const t of wsTasks) {
      const st = String(t.status || '').toLowerCase();
      if (st === 'done' || st === 'completed' || st === 'erledigt') continue;
      const d = new Date(t.due_date);
      list.push({
        uid: `task-${t.id}`,
        dateKey: toLocalYmd(d),
        timeLabel: 'Aufgabe',
        title: t.title,
        subtitle: `Aufgaben-Fälligkeit${t.priority ? ` · Priorität: ${t.priority}` : ''}`,
        kind: 'task',
        isAlert: t.priority === 'high' || t.priority === 'urgent',
      });
    }

    // 4. HQ-Erstgespraeche
    for (const b of hqBookings) {
      if (b.status !== 'confirmed') continue;
      const d = new Date(b.slot_start);
      list.push({
        uid: `bk-${b.id}`,
        dateKey: toLocalYmd(d),
        timeLabel: d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
        title: `Erstgespräch: ${b.customer_name}`,
        subtitle: `Host: ${b.host_key.toUpperCase()}${
          b.customer_company ? ` · ${b.customer_company}` : ''
        }`,
        kind: 'booking',
        isAlert: true,
      });
    }

    return list.sort((a, b) =>
      a.dateKey === b.dateKey
        ? a.timeLabel.localeCompare(b.timeLabel)
        : a.dateKey.localeCompare(b.dateKey)
    );
  }, [calEvents, contacts, wsTasks, hqBookings, calMonthDate, bdaySettings.leap_day_rule, contactNameById]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, UnifiedCalendarEntry[]>();
    for (const item of unifiedEntries) {
      const arr = map.get(item.dateKey) || [];
      arr.push(item);
      map.set(item.dateKey, arr);
    }
    return map;
  }, [unifiedEntries]);

  const calendarGridDays = useMemo(() => {
    const year = calMonthDate.getFullYear();
    const month = calMonthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekdayMondayZero = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ date: Date; dateKey: string; inCurrentMonth: boolean }> = [];
    for (let i = startWeekdayMondayZero - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({ date: d, dateKey: toLocalYmd(d), inCurrentMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ date: d, dateKey: toLocalYmd(d), inCurrentMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1].date;
      const d = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
      cells.push({ date: d, dateKey: toLocalYmd(d), inCurrentMonth: false });
    }
    return cells;
  }, [calMonthDate]);

  const selectedDayEntries = entriesByDate.get(selectedDateKey) || [];
  const todayKey = toLocalYmd(new Date());
  const optInCount = contacts.filter((c) => c.birthday_opt_in).length;

  const funcUrl = getSupabaseFunctionsBaseUrl();
  const httpsFeedUrl = freshRawToken
    ? `${funcUrl}?mode=ical&token=${encodeURIComponent(freshRawToken)}`
    : '';
  const webcalFeedUrl = httpsFeedUrl.replace(/^https?:\/\//i, 'webcal://');

  const inputStyle: CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '0.52rem 0.72rem',
    borderRadius: '8px',
    border: '1px solid var(--mgmt-border)',
    background: 'var(--mgmt-bg)',
    color: 'var(--mgmt-text)',
    fontSize: '0.86rem',
  };

  const labelStyle: CSSProperties = {
    display: 'block',
    fontSize: '0.76rem',
    fontWeight: 700,
    color: 'var(--mgmt-muted)',
    marginBottom: '0.28rem',
  };

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Kopfzeile & KPI-Ueberblick */}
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
              letterSpacing: '0.08em',
            }}
          >
            Flügel A · Kanonisches Adressbuch, Kalender &amp; Geburtstags-Radar
          </div>
          <h2 style={{ margin: '0.2rem 0 0 0', fontSize: '1.25rem', color: 'var(--mgmt-text)' }}>
            Kontakte &amp; Kalender ({activeWorkspace?.name || 'Workspace'})
          </h2>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <span className="mgmt-badge">Kontakte: {contacts.length}</span>
          <span className="mgmt-badge">Geburtstags-Opt-in: {optInCount}</span>
          <span
            className={`mgmt-badge ${upcomingBirthdays.length > 0 ? 'mgmt-badge-alert' : ''}`}
          >
            Geburtstage (45 Tage): {upcomingBirthdays.length}
          </span>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div
        style={{
          display: 'flex',
          gap: '0.45rem',
          flexWrap: 'wrap',
          background: 'var(--mgmt-surface)',
          border: '1px solid var(--mgmt-border)',
          borderRadius: '12px',
          padding: '0.5rem',
        }}
      >
        <button
          type="button"
          className={`mgmt-nav-btn ${activeTab === 'contacts' ? 'mgmt-nav-active' : ''}`}
          onClick={() => setActiveTab('contacts')}
        >
          Adressbuch ({contacts.length})
        </button>
        <button
          type="button"
          className={`mgmt-nav-btn ${activeTab === 'import' ? 'mgmt-nav-active' : ''}`}
          onClick={() => setActiveTab('import')}
        >
          CSV / vCard Import
        </button>
        <button
          type="button"
          className={`mgmt-nav-btn ${activeTab === 'birthdays' ? 'mgmt-nav-active' : ''}`}
          onClick={() => setActiveTab('birthdays')}
        >
          Geburtstags-Automatik ({bdaySettings.dispatch_mode === 'auto_send' ? 'Vollautomatik' : '24h-Freigabe'})
        </button>
        <button
          type="button"
          className={`mgmt-nav-btn ${activeTab === 'calendar' ? 'mgmt-nav-active' : ''}`}
          onClick={() => setActiveTab('calendar')}
        >
          Kalender &amp; Handy-Abo ({calEvents.length})
        </button>
      </div>

      {/* Status-Meldung */}
      {feedback && (
        <div
          role="status"
          style={{
            padding: '0.8rem 1rem',
            borderRadius: '10px',
            border: `1px solid ${
              feedback.type === 'warn' ? 'var(--mgmt-orange)' : 'var(--mgmt-blue)'
            }`,
            background:
              feedback.type === 'warn' ? 'var(--mgmt-orange-soft)' : 'var(--mgmt-blue-soft)',
            color: feedback.type === 'warn' ? 'var(--mgmt-orange)' : 'var(--mgmt-blue)',
            fontSize: '0.88rem',
            fontWeight: 600,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            className="mgmt-btn"
            style={{ padding: '0.22rem 0.6rem', fontSize: '0.78rem' }}
            onClick={() => setFeedback(null)}
          >
            Schließen
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 1: ADRESSBUCH                                                    */}
      {/* ==================================================================== */}
      {activeTab === 'contacts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <div
            style={{
              background: 'var(--mgmt-surface)',
              border: '1px solid var(--mgmt-border)',
              borderRadius: '12px',
              padding: '1rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', flex: '1 1 420px' }}>
              <input
                type="search"
                placeholder="Suche nach Name, Firma, E-Mail, Telefon, Ort..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ ...inputStyle, maxWidth: '310px' }}
              />
              <select
                aria-label="Nach Rolle filtern"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                style={{ ...inputStyle, width: 'auto' }}
              >
                <option value="ALL">Alle Rollen</option>
                {(Object.keys(CONTACT_ROLE_LABELS) as ContactRole[]).map((r) => (
                  <option key={r} value={r}>
                    {CONTACT_ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={onlyOptIn}
                  onChange={(e) => setOnlyOptIn(e.target.checked)}
                />
                Nur Geburtstags-Opt-in
              </label>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="mgmt-btn"
                disabled={busyAction}
                onClick={handleSyncCrmLeads}
              >
                CRM-Leads übernehmen
              </button>
              <button
                type="button"
                className="mgmt-btn"
                onClick={() => setActiveTab('import')}
              >
                CSV / vCard hochladen
              </button>
              <button type="button" className="mgmt-btn mgmt-btn-primary" onClick={openNewContact}>
                + Neuer Kontakt
              </button>
            </div>
          </div>

          {showContactForm && (
            <form
              onSubmit={handleSaveContact}
              style={{
                background: 'var(--mgmt-surface)',
                border: '1px solid var(--mgmt-blue)',
                borderRadius: '12px',
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '1rem', color: 'var(--mgmt-blue)' }}>
                  {editingId ? 'Kontakt bearbeiten' : 'Neuen Kontakt anlegen'}
                </strong>
                <button
                  type="button"
                  className="mgmt-btn"
                  onClick={() => {
                    setShowContactForm(false);
                    resetContactForm();
                  }}
                >
                  Abbrechen
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                <div>
                  <label style={labelStyle}>Rolle / Kategorie</label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as ContactRole)}
                    style={inputStyle}
                  >
                    {(Object.keys(CONTACT_ROLE_LABELS) as ContactRole[]).map((r) => (
                      <option key={r} value={r}>
                        {CONTACT_ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Anrede</label>
                  <select
                    value={formSalutation}
                    onChange={(e) => setFormSalutation(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">–</option>
                    <option value="Herr">Herr</option>
                    <option value="Frau">Frau</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Titel (optional)</label>
                  <input
                    type="text"
                    placeholder="z. B. Dr."
                    value={formTitlePrefix}
                    onChange={(e) => setFormTitlePrefix(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Vorname</label>
                  <input
                    type="text"
                    value={formFirstName}
                    onChange={(e) => setFormFirstName(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Nachname</label>
                  <input
                    type="text"
                    value={formLastName}
                    onChange={(e) => setFormLastName(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Anzeigename (leer = automatisch)</label>
                  <input
                    type="text"
                    value={formDisplayName}
                    onChange={(e) => setFormDisplayName(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Firma / Organisation</label>
                  <input
                    type="text"
                    value={formCompany}
                    onChange={(e) => setFormCompany(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Position / Funktion</label>
                  <input
                    type="text"
                    value={formJobTitle}
                    onChange={(e) => setFormJobTitle(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>E-Mail-Adresse</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Telefon (Festnetz / Büro)</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Mobiltelefon</label>
                  <input
                    type="text"
                    value={formMobile}
                    onChange={(e) => setFormMobile(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Geburtstag (TT.MM.JJJJ oder TT.MM.)</label>
                  <input
                    type="text"
                    placeholder="z. B. 14.05.1982 oder 14.05."
                    value={formBirthdayRaw}
                    onChange={(e) => setFormBirthdayRaw(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Straße &amp; Hausnr.</label>
                  <input
                    type="text"
                    value={formStreet}
                    onChange={(e) => setFormStreet(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>PLZ</label>
                  <input
                    type="text"
                    value={formPostalCode}
                    onChange={(e) => setFormPostalCode(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Ort</label>
                  <input
                    type="text"
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle}>Interne Notiz</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  style={inputStyle}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button
                  type="submit"
                  className="mgmt-btn mgmt-btn-primary"
                  disabled={busyAction}
                >
                  {editingId ? 'Änderungen speichern' : 'Kontakt speichern'}
                </button>
              </div>
            </form>
          )}

          {/* Kontakt-Tabelle */}
          <div
            style={{
              background: 'var(--mgmt-surface)',
              border: '1px solid var(--mgmt-border)',
              borderRadius: '12px',
              overflowX: 'auto',
            }}
          >
            {loading ? (
              <div style={{ padding: '1.5rem', color: 'var(--mgmt-muted)', fontSize: '0.9rem' }}>
                Lade Kontakte...
              </div>
            ) : filteredContacts.length === 0 ? (
              <div style={{ padding: '1.5rem', color: 'var(--mgmt-muted)', fontSize: '0.9rem' }}>
                Noch keine passenden Kontakte im Adressbuch vorhanden. Nutze oben „+ Neuer Kontakt“,
                „CRM-Leads übernehmen“ oder den „CSV / vCard Import“.
              </div>
            ) : (
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '0.85rem',
                  textAlign: 'left',
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom: '1px solid var(--mgmt-border)',
                      background: 'var(--mgmt-bg)',
                      color: 'var(--mgmt-muted)',
                      fontSize: '0.76rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                    }}
                  >
                    <th style={{ padding: '0.7rem 0.9rem' }}>Name / Firma</th>
                    <th style={{ padding: '0.7rem 0.9rem' }}>Rolle</th>
                    <th style={{ padding: '0.7rem 0.9rem' }}>E-Mail / Telefon</th>
                    <th style={{ padding: '0.7rem 0.9rem' }}>Geburtstag</th>
                    <th style={{ padding: '0.7rem 0.9rem' }}>Geburtstagsgruß (DSGVO Opt-in)</th>
                    <th style={{ padding: '0.7rem 0.9rem', textAlign: 'right' }}>Aktionen</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContacts.map((c) => {
                    const roleBlocked = isRoleBlockedForBirthday(c.contact_role);
                    const unsubscribed = Boolean(c.birthday_unsubscribed_at);
                    const canEnableOptIn =
                      !roleBlocked && !unsubscribed && Boolean(c.birth_day && c.birth_month && c.email);

                    return (
                      <tr
                        key={c.id}
                        style={{ borderBottom: '1px solid var(--mgmt-border)' }}
                      >
                        <td style={{ padding: '0.75rem 0.9rem' }}>
                          <div style={{ fontWeight: 700, color: 'var(--mgmt-text)' }}>
                            {c.display_name}
                          </div>
                          {c.company_name && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>
                              {c.company_name}
                              {c.city ? ` · ${c.city}` : ''}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '0.75rem 0.9rem' }}>
                          <span
                            className={`mgmt-badge ${roleBlocked ? 'mgmt-badge-alert' : ''}`}
                            style={{ fontSize: '0.73rem' }}
                          >
                            {CONTACT_ROLE_LABELS[c.contact_role] || c.contact_role}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem 0.9rem' }}>
                          <div>{c.email || '–'}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>
                            {c.mobile || c.phone || ''}
                          </div>
                        </td>
                        <td style={{ padding: '0.75rem 0.9rem', fontWeight: 600 }}>
                          {formatBirthdayDisplay(c.birth_day, c.birth_month, c.birth_year)}
                        </td>
                        <td style={{ padding: '0.75rem 0.9rem' }}>
                          {unsubscribed ? (
                            <span style={{ fontSize: '0.78rem', color: 'var(--mgmt-orange)', fontWeight: 600 }}>
                              Abgemeldet (gesperrt)
                            </span>
                          ) : roleBlocked ? (
                            <span style={{ fontSize: '0.78rem', color: 'var(--mgmt-orange)', fontWeight: 600 }}>
                              Gesperrt (Rolle)
                            </span>
                          ) : c.birthday_last_status === 'blocked_opponent_match' ? (
                            <span style={{ fontSize: '0.78rem', color: 'var(--mgmt-orange)', fontWeight: 700 }}>
                              Blockiert (Akten-Gegner-Treffer)
                            </span>
                          ) : (
                            <button
                              type="button"
                              className={`mgmt-btn ${c.birthday_opt_in ? 'mgmt-btn-primary' : ''}`}
                              style={{ padding: '0.3rem 0.7rem', fontSize: '0.78rem' }}
                              disabled={busyAction || (!c.birthday_opt_in && !canEnableOptIn)}
                              title={
                                !canEnableOptIn && !c.birthday_opt_in
                                  ? 'Erst E-Mail und Geburtstag hinterlegen, um Opt-in zu aktivieren.'
                                  : 'Einzel-Opt-in mit automatischem Gegner-Abgleich umschalten'
                              }
                              onClick={() => handleToggleBirthdayOptIn(c)}
                            >
                              {c.birthday_opt_in ? 'Opt-in AKTIV' : 'AUS (Aktivieren)'}
                            </button>
                          )}
                        </td>
                        <td style={{ padding: '0.75rem 0.9rem', textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                            <button
                              type="button"
                              className="mgmt-btn"
                              style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                              onClick={() => openEditContact(c)}
                            >
                              Bearbeiten
                            </button>
                            <button
                              type="button"
                              className="mgmt-btn mgmt-btn-danger"
                              style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                              onClick={() => handleArchiveContact(c)}
                            >
                              Entfernen
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: CSV / VCARD IMPORT                                            */}
      {/* ==================================================================== */}
      {activeTab === 'import' && (
        <div
          style={{
            background: 'var(--mgmt-surface)',
            border: '1px solid var(--mgmt-border)',
            borderRadius: '12px',
            padding: '1.35rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--mgmt-text)' }}>
                Kontakte aus CSV oder vCard (.vcf) importieren
              </h3>
              <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.86rem', color: 'var(--mgmt-muted)', lineHeight: 1.5 }}>
                Unterstützt Apple/iCloud-, Google-, Outlook- und FritzBox-vCards (.vcf) sowie Excel-CSV-Listen
                (automatische Umlaut- und Trennzeichen-Erkennung). Aus Datenschutz- und UWG-Gründen wird jeder
                importierte Kontakt zunächst mit <strong>Geburtstagsgruß = AUS</strong> gespeichert.
              </p>
            </div>
            <button type="button" className="mgmt-btn" onClick={downloadSampleContactsCsv}>
              Muster-CSV herunterladen
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              gap: '0.85rem',
              alignItems: 'flex-end',
              flexWrap: 'wrap',
              padding: '1rem',
              borderRadius: '10px',
              background: 'var(--mgmt-bg)',
              border: '1px solid var(--mgmt-border)',
            }}
          >
            <div style={{ minWidth: '220px' }}>
              <label style={labelStyle}>Standard-Rolle (falls in Datei nicht angegeben)</label>
              <select
                value={importDefaultRole}
                onChange={(e) => setImportDefaultRole(e.target.value as ContactRole)}
                style={inputStyle}
              >
                {(Object.keys(CONTACT_ROLE_LABELS) as ContactRole[]).map((r) => (
                  <option key={r} value={r}>
                    {CONTACT_ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>Datei auswählen (.vcf, .vcard oder .csv)</label>
              <input
                type="file"
                accept=".vcf,.vcard,.csv,text/vcard,text/csv"
                onChange={handleImportFileSelected}
                style={{ fontSize: '0.85rem', color: 'var(--mgmt-text)' }}
              />
            </div>
          </div>

          {importPreview.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.6rem',
                }}
              >
                <strong style={{ fontSize: '0.92rem', color: 'var(--mgmt-blue)' }}>
                  Vorschau aus „{importFileName}“: {importPreview.length} erkannte Kontakte
                </strong>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="mgmt-btn"
                    onClick={() => {
                      setImportPreview([]);
                      setImportFileName('');
                    }}
                  >
                    Vorschau verwerfen
                  </button>
                  <button
                    type="button"
                    className="mgmt-btn mgmt-btn-primary"
                    disabled={busyAction}
                    onClick={handleCommitBulkImport}
                  >
                    {importPreview.length} Kontakte dublettensicher importieren
                  </button>
                </div>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid var(--mgmt-border)', borderRadius: '10px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ background: 'var(--mgmt-bg)', borderBottom: '1px solid var(--mgmt-border)' }}>
                      <th style={{ padding: '0.55rem 0.75rem', textAlign: 'left' }}>Name</th>
                      <th style={{ padding: '0.55rem 0.75rem', textAlign: 'left' }}>Firma</th>
                      <th style={{ padding: '0.55rem 0.75rem', textAlign: 'left' }}>E-Mail</th>
                      <th style={{ padding: '0.55rem 0.75rem', textAlign: 'left' }}>Telefon</th>
                      <th style={{ padding: '0.55rem 0.75rem', textAlign: 'left' }}>Geburtstag</th>
                      <th style={{ padding: '0.55rem 0.75rem', textAlign: 'left' }}>Rolle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importPreview.slice(0, 30).map((p, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid var(--mgmt-border)' }}>
                        <td style={{ padding: '0.5rem 0.75rem', fontWeight: 600 }}>{p.display_name}</td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>{p.company_name || '–'}</td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>{p.email || '–'}</td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>{p.mobile || p.phone || '–'}</td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>
                          {formatBirthdayDisplay(p.birth_day, p.birth_month, p.birth_year)}
                        </td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>
                          {CONTACT_ROLE_LABELS[p.contact_role] || p.contact_role}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {importPreview.length > 30 && (
                  <div style={{ padding: '0.55rem 0.75rem', fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>
                    ... sowie {importPreview.length - 30} weitere Kontakte in dieser Datei.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: GEBURTSTAGS-AUTOMATIK (MODUS 2A: 24H-FREIGABE VS. AUTO)       */}
      {/* ==================================================================== */}
      {activeTab === 'birthdays' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {/* Anstehende Geburtstage & 1-Klick-Freigabe */}
          <div
            style={{
              background: 'var(--mgmt-surface)',
              border: '1px solid var(--mgmt-border)',
              borderRadius: '12px',
              padding: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.85rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.02rem', color: 'var(--mgmt-text)' }}>
                Anstehende Geburtstage (nächste 45 Tage)
              </h3>
              <button
                type="button"
                className="mgmt-btn"
                disabled={busyAction}
                onClick={handleRunScopeNow}
              >
                Heutige fällige Grüße jetzt prüfen
              </button>
            </div>

            {upcomingBirthdays.length === 0 ? (
              <div style={{ fontSize: '0.86rem', color: 'var(--mgmt-muted)' }}>
                In den nächsten 45 Tagen stehen keine hinterlegten Geburtstage an.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {upcomingBirthdays.map(({ contact: c, days, targetYear, effDay, effMonth, shifted }) => {
                  const isApproved = c.birthday_approved_year === targetYear;
                  const isSkipped = c.birthday_skip_year === targetYear;
                  const isSent = c.birthday_last_sent_year === targetYear;

                  return (
                    <div
                      key={`${c.id}-${targetYear}`}
                      style={{
                        padding: '0.75rem 0.95rem',
                        borderRadius: '10px',
                        border: '1px solid var(--mgmt-border)',
                        background: days <= 1 ? 'var(--mgmt-orange-soft)' : 'var(--mgmt-bg)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--mgmt-text)' }}>{c.display_name}</strong>
                        {c.company_name ? ` (${c.company_name})` : ''} ·{' '}
                        <span style={{ fontWeight: 700, color: 'var(--mgmt-blue)' }}>
                          {String(effDay).padStart(2, '0')}.{String(effMonth).padStart(2, '0')}.{targetYear}
                        </span>
                        {shifted && (
                          <span style={{ fontSize: '0.76rem', color: 'var(--mgmt-muted)' }}>
                            {' '}
                            (29.02. Schaltjahres-Regel)
                          </span>
                        )}
                        <span
                          style={{
                            marginLeft: '0.55rem',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color: days <= 1 ? 'var(--mgmt-orange)' : 'var(--mgmt-muted)',
                          }}
                        >
                          {days === 0 ? 'HEUTE' : days === 1 ? 'MORGEN' : `in ${days} Tagen`}
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        {!c.birthday_opt_in ? (
                          <span style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>
                            Kein Auto-Gruß (Opt-in AUS)
                          </span>
                        ) : isSent ? (
                          <span className="mgmt-badge">Bereits gesendet ({targetYear})</span>
                        ) : isSkipped ? (
                          <>
                            <span className="mgmt-badge mgmt-badge-alert">
                              Für {targetYear} gestoppt
                            </span>
                            <button
                              type="button"
                              className="mgmt-btn"
                              style={{ padding: '0.26rem 0.6rem', fontSize: '0.76rem' }}
                              disabled={busyAction}
                              onClick={() => handleReviewBirthdayYear(c, 'approve', targetYear)}
                            >
                              Doch freigeben
                            </button>
                          </>
                        ) : (
                          <>
                            {bdaySettings.dispatch_mode === 'preview_24h' && (
                              <button
                                type="button"
                                className={`mgmt-btn ${isApproved ? 'mgmt-btn-primary' : ''}`}
                                style={{ padding: '0.28rem 0.65rem', fontSize: '0.78rem' }}
                                disabled={busyAction || isApproved}
                                onClick={() => handleReviewBirthdayYear(c, 'approve', targetYear)}
                              >
                                {isApproved ? `Freigegeben (${targetYear})` : 'Gruß freigeben'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="mgmt-btn mgmt-btn-danger"
                              style={{ padding: '0.28rem 0.65rem', fontSize: '0.78rem' }}
                              disabled={busyAction}
                              onClick={() => handleReviewBirthdayYear(c, 'skip', targetYear)}
                            >
                              {targetYear} aussetzen
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Versandmodus & Grusstext-Vorlage */}
          <form
            onSubmit={handleSaveBirthdaySettings}
            style={{
              background: 'var(--mgmt-surface)',
              border: '1px solid var(--mgmt-border)',
              borderRadius: '12px',
              padding: '1.35rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.02rem', color: 'var(--mgmt-text)' }}>
                Versandmodus &amp; Grußtext-Vorlage für diesen Workspace
              </h3>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.86rem' }}>
                <input
                  type="checkbox"
                  checked={bdaySettings.is_enabled}
                  onChange={(e) =>
                    setBdaySettings((prev) => ({ ...prev, is_enabled: e.target.checked }))
                  }
                />
                Geburtstags-Modul aktiv
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label style={labelStyle}>Versand-Steuerung (Umschalter)</label>
                <select
                  value={bdaySettings.dispatch_mode}
                  onChange={(e) =>
                    setBdaySettings((prev) => ({
                      ...prev,
                      dispatch_mode: e.target.value === 'auto_send' ? 'auto_send' : 'preview_24h',
                    }))
                  }
                  style={inputStyle}
                >
                  <option value="preview_24h">
                    24h-Vorab-Hinweis + Versand nur nach 1-Klick-Freigabe
                  </option>
                  <option value="auto_send">
                    Vollautomatik (08:30 Uhr an Kontakte mit aktivem Opt-in)
                  </option>
                </select>
              </div>

              <div>
                <label style={labelStyle}>Geburtstag am 29.02. in Nicht-Schaltjahren</label>
                <select
                  value={bdaySettings.leap_day_rule}
                  onChange={(e) =>
                    setBdaySettings((prev) => ({
                      ...prev,
                      leap_day_rule: e.target.value === 'feb_28' ? 'feb_28' : 'march_1',
                    }))
                  }
                  style={inputStyle}
                >
                  <option value="march_1">Am 01. März senden (nicht vorfeiern – Standard)</option>
                  <option value="feb_28">Am 28. Februar senden</option>
                </select>
              </div>

              <div>
                <label style={labelStyle}>Angezeigter Absendername</label>
                <input
                  type="text"
                  placeholder="z. B. Unternehmensberatung Nicolas Luca Afritsch"
                  value={bdaySettings.sender_display_name}
                  onChange={(e) =>
                    setBdaySettings((prev) => ({ ...prev, sender_display_name: e.target.value }))
                  }
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Antwort-Adresse (Reply-To)</label>
                <input
                  type="email"
                  value={bdaySettings.reply_to_email}
                  onChange={(e) =>
                    setBdaySettings((prev) => ({ ...prev, reply_to_email: e.target.value }))
                  }
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>E-Mail für 24h-Vorab-Hinweise</label>
                <input
                  type="email"
                  value={bdaySettings.notify_preview_email}
                  onChange={(e) =>
                    setBdaySettings((prev) => ({ ...prev, notify_preview_email: e.target.value }))
                  }
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>
                E-Mail-Betreff (Platzhalter: {'{{anrede_name}}'}, {'{{vorname}}'}, {'{{nachname}}'}, {'{{firma}}'})
              </label>
              <input
                type="text"
                value={bdaySettings.subject_template}
                onChange={(e) =>
                  setBdaySettings((prev) => ({ ...prev, subject_template: e.target.value }))
                }
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>
                Grußtext-Vorlage (Platzhalter: {'{{anrede_name}}'}, {'{{absender_name}}'} – Abmeldelink wird im Fuß automatisch ergänzt)
              </label>
              <textarea
                rows={6}
                value={bdaySettings.body_template}
                onChange={(e) =>
                  setBdaySettings((prev) => ({ ...prev, body_template: e.target.value }))
                }
                style={inputStyle}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
              <button
                type="button"
                className="mgmt-btn"
                disabled={busyAction}
                onClick={handleSendTestGreeting}
              >
                Test-Vorschau an meine E-Mail senden
              </button>
              <button type="submit" className="mgmt-btn mgmt-btn-primary" disabled={busyAction}>
                Einstellungen speichern
              </button>
            </div>
          </form>

          {/* Versand- & Sicherheits-Protokoll */}
          {bdayLogs.length > 0 && (
            <div
              style={{
                background: 'var(--mgmt-surface)',
                border: '1px solid var(--mgmt-border)',
                borderRadius: '12px',
                padding: '1.15rem',
              }}
            >
              <h4 style={{ margin: '0 0 0.7rem 0', fontSize: '0.92rem', color: 'var(--mgmt-muted)' }}>
                Letzte Aktivitäten im Geburtstags-Protokoll
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.82rem' }}>
                {bdayLogs.slice(0, 10).map((l) => (
                  <div
                    key={l.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '0.6rem',
                      padding: '0.45rem 0.65rem',
                      borderRadius: '8px',
                      background: 'var(--mgmt-bg)',
                    }}
                  >
                    <span>
                      <strong>{l.event_type}</strong> · {l.recipient_email || '–'} · {l.details || ''}
                    </span>
                    <span style={{ color: 'var(--mgmt-muted)' }}>
                      {new Date(l.created_at).toLocaleString('de-DE')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: KOMBI-KALENDER & WEBCAL HANDY-ABO                             */}
      {/* ==================================================================== */}
      {activeTab === 'calendar' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
              gap: '1.15rem',
              alignItems: 'start',
            }}
          >
            {/* Monatsraster */}
            <div
              style={{
                background: 'var(--mgmt-surface)',
                border: '1px solid var(--mgmt-border)',
                borderRadius: '12px',
                padding: '1.15rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.9rem',
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="mgmt-btn"
                    onClick={() =>
                      setCalMonthDate(
                        (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                      )
                    }
                  >
                    ←
                  </button>
                  <strong style={{ fontSize: '1rem', minWidth: '145px', textAlign: 'center' }}>
                    {MONTH_NAMES_DE[calMonthDate.getMonth()]} {calMonthDate.getFullYear()}
                  </strong>
                  <button
                    type="button"
                    className="mgmt-btn"
                    onClick={() =>
                      setCalMonthDate(
                        (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                      )
                    }
                  >
                    →
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="mgmt-btn"
                    onClick={() => {
                      const now = new Date();
                      setCalMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
                      setSelectedDateKey(toLocalYmd(now));
                    }}
                  >
                    Heute
                  </button>
                  <button
                    type="button"
                    className="mgmt-btn mgmt-btn-primary"
                    onClick={() => {
                      setEvDate(selectedDateKey);
                      setShowEventModal(true);
                    }}
                  >
                    + Termin
                  </button>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  gap: '0.3rem',
                  textAlign: 'center',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: 'var(--mgmt-muted)',
                  marginBottom: '0.35rem',
                }}
              >
                {WEEKDAYS_SHORT_DE.map((wd) => (
                  <div key={wd}>{wd}</div>
                ))}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  gap: '0.3rem',
                }}
              >
                {calendarGridDays.map((cell) => {
                  const dayItems = entriesByDate.get(cell.dateKey) || [];
                  const isSelected = cell.dateKey === selectedDateKey;
                  const isToday = cell.dateKey === todayKey;
                  const hasAlert = dayItems.some((i) => i.isAlert);

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDateKey(cell.dateKey)}
                      style={{
                        minHeight: '58px',
                        padding: '0.35rem',
                        borderRadius: '8px',
                        border: isSelected
                          ? '2px solid var(--mgmt-blue)'
                          : isToday
                          ? '1px solid var(--mgmt-orange)'
                          : '1px solid var(--mgmt-border)',
                        background: isSelected
                          ? 'var(--mgmt-blue-soft)'
                          : cell.inCurrentMonth
                          ? 'var(--mgmt-bg)'
                          : 'transparent',
                        opacity: cell.inCurrentMonth ? 1 : 0.45,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        color: 'var(--mgmt-text)',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: isToday || isSelected ? 800 : 600,
                          color: isToday ? 'var(--mgmt-orange)' : 'var(--mgmt-text)',
                        }}
                      >
                        {cell.date.getDate()}
                      </span>
                      {dayItems.length > 0 && (
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.08rem 0.38rem',
                            borderRadius: '999px',
                            background: hasAlert ? 'var(--mgmt-orange)' : 'var(--mgmt-blue)',
                            color: '#FDFCF9',
                          }}
                        >
                          {dayItems.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tages-Agenda & Termin-Formular */}
            <div
              style={{
                background: 'var(--mgmt-surface)',
                border: '1px solid var(--mgmt-border)',
                borderRadius: '12px',
                padding: '1.15rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '1rem', color: 'var(--mgmt-blue)' }}>
                  Tagesübersicht:{' '}
                  {new Date(`${selectedDateKey}T12:00:00`).toLocaleDateString('de-DE', {
                    weekday: 'long',
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })}
                </strong>
              </div>

              {showEventModal && (
                <form
                  onSubmit={handleCreateCalendarEvent}
                  style={{
                    padding: '1rem',
                    borderRadius: '10px',
                    border: '1px solid var(--mgmt-blue)',
                    background: 'var(--mgmt-bg)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.7rem',
                  }}
                >
                  <strong style={{ fontSize: '0.92rem', color: 'var(--mgmt-blue)' }}>
                    Neuen Kalendereintrag speichern
                  </strong>
                  <div>
                    <label style={labelStyle}>Titel</label>
                    <input
                      type="text"
                      required
                      placeholder="z. B. Jahresgespräch Steuerberater"
                      value={evTitle}
                      onChange={(e) => setEvTitle(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                    <div>
                      <label style={labelStyle}>Kategorie</label>
                      <select
                        value={evCategory}
                        onChange={(e) =>
                          setEvCategory(e.target.value as CalendarEventRow['event_category'])
                        }
                        style={inputStyle}
                      >
                        {(
                          Object.keys(EVENT_CATEGORY_LABELS) as Array<
                            CalendarEventRow['event_category']
                          >
                        ).map((k) => (
                          <option key={k} value={k}>
                            {EVENT_CATEGORY_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Datum</label>
                      <input
                        type="date"
                        value={evDate}
                        onChange={(e) => setEvDate(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={evAllDay}
                      onChange={(e) => setEvAllDay(e.target.checked)}
                    />
                    Ganztägiger Eintrag
                  </label>

                  {!evAllDay && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                      <div>
                        <label style={labelStyle}>Beginn</label>
                        <input
                          type="time"
                          value={evStartTime}
                          onChange={(e) => setEvStartTime(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Ende</label>
                        <input
                          type="time"
                          value={evEndTime}
                          onChange={(e) => setEvEndTime(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                    <div>
                      <label style={labelStyle}>Verknüpfter Kontakt (optional)</label>
                      <select
                        value={evContactId}
                        onChange={(e) => setEvContactId(e.target.value)}
                        style={inputStyle}
                      >
                        <option value="">– Kein Kontakt –</option>
                        {contacts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.display_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Ort / Videolink (optional)</label>
                      <input
                        type="text"
                        value={evLocation}
                        onChange={(e) => setEvLocation(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>Notiz / Beschreibung</label>
                    <textarea
                      rows={2}
                      value={evDescription}
                      onChange={(e) => setEvDescription(e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="mgmt-btn"
                      onClick={() => setShowEventModal(false)}
                    >
                      Abbrechen
                    </button>
                    <button
                      type="submit"
                      className="mgmt-btn mgmt-btn-primary"
                      disabled={busyAction}
                    >
                      Termin speichern
                    </button>
                  </div>
                </form>
              )}

              {selectedDayEntries.length === 0 ? (
                <div style={{ fontSize: '0.86rem', color: 'var(--mgmt-muted)' }}>
                  Für diesen Tag liegen keine Termine, Aufgaben oder Geburtstage vor.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {selectedDayEntries.map((item) => (
                    <div
                      key={item.uid}
                      style={{
                        padding: '0.75rem 0.9rem',
                        borderRadius: '10px',
                        border: '1px solid var(--mgmt-border)',
                        borderLeft: `4px solid ${
                          item.isAlert ? 'var(--mgmt-orange)' : 'var(--mgmt-blue)'
                        }`,
                        background: 'var(--mgmt-bg)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.7rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--mgmt-blue)' }}>
                          {item.timeLabel}
                        </div>
                        <div style={{ fontWeight: 700, color: 'var(--mgmt-text)' }}>
                          {item.title}
                        </div>
                        {item.subtitle && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--mgmt-muted)' }}>
                            {item.subtitle}
                          </div>
                        )}
                      </div>

                      {item.rawEvent && (
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="mgmt-btn"
                            style={{ padding: '0.26rem 0.55rem', fontSize: '0.76rem' }}
                            onClick={() => downloadSingleEventIcs(item.rawEvent!)}
                          >
                            .ics Datei
                          </button>
                          <button
                            type="button"
                            className="mgmt-btn mgmt-btn-danger"
                            style={{ padding: '0.26rem 0.55rem', fontSize: '0.76rem' }}
                            disabled={busyAction}
                            onClick={() => handleDeleteCalendarEvent(item.rawEvent!)}
                          >
                            Löschen
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Smartphone- & Outlook-Live-Anbindung (webcal:// SHA-256) */}
          <div
            style={{
              background: 'var(--mgmt-surface)',
              border: '1px solid var(--mgmt-border)',
              borderTop: '3px solid var(--mgmt-blue)',
              borderRadius: '12px',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--mgmt-text)' }}>
                  Live-Anbindung für Smartphone (iPhone / Google Kalender) &amp; Outlook
                </h3>
                <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.84rem', color: 'var(--mgmt-muted)' }}>
                  Geschützter Read-Only-Kalenderlink (SHA-256): Zeigt deine SONAR-Termine automatisch in deiner
                  normalen Handy- oder Desktop-Kalender-App an, ohne dass dort versehentlich etwas in SONAR gelöscht
                  werden kann.
                </p>
              </div>
              {feedStatus.has_active_token && (
                <span className="mgmt-badge">
                  Aktiv ({feedStatus.token_hint})
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: '1.2rem', flexWrap: 'wrap', fontSize: '0.84rem' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={feedIncludeBirthdays}
                  onChange={(e) => setFeedIncludeBirthdays(e.target.checked)}
                />
                Kontakt-Geburtstage einblenden
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={feedIncludeTasks}
                  onChange={(e) => setFeedIncludeTasks(e.target.checked)}
                />
                Offene Aufgaben{isHqWorkspace ? ' & HQ-Erstgespräche' : ''} einblenden
              </label>
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="mgmt-btn mgmt-btn-primary"
                disabled={busyAction}
                onClick={handleCreateFeedToken}
              >
                {feedStatus.has_active_token
                  ? 'Neuen Kalender-Link erzeugen (ersetzt alten Link)'
                  : 'Persönlichen Handy-Kalenderlink erzeugen'}
              </button>
              {feedStatus.has_active_token && (
                <button
                  type="button"
                  className="mgmt-btn mgmt-btn-danger"
                  disabled={busyAction}
                  onClick={handleRevokeFeedToken}
                >
                  Aktiven Link sofort sperren
                </button>
              )}
            </div>

            {freshRawToken && (
              <div
                style={{
                  padding: '0.95rem',
                  borderRadius: '10px',
                  border: '1px solid var(--mgmt-blue)',
                  background: 'var(--mgmt-blue-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}
              >
                <strong style={{ fontSize: '0.86rem', color: 'var(--mgmt-blue)' }}>
                  Dein neuer Kalender-Abo-Link (aus Sicherheitsgründen nur jetzt im Klartext sichtbar):
                </strong>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    readOnly
                    value={webcalFeedUrl}
                    style={{ ...inputStyle, flex: '1 1 320px', fontFamily: 'monospace', fontSize: '0.78rem' }}
                  />
                  <button
                    type="button"
                    className="mgmt-btn mgmt-btn-primary"
                    onClick={() => copyToClipboard(webcalFeedUrl, 'webcal://-Link (iPhone/Mac/Outlook)')}
                  >
                    webcal:// kopieren (iPhone / Outlook)
                  </button>
                  <button
                    type="button"
                    className="mgmt-btn"
                    onClick={() => copyToClipboard(httpsFeedUrl, 'HTTPS-Link (Google Kalender)')}
                  >
                    HTTPS-Link kopieren (Google Kalender)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
