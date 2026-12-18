// src/lib/contactImportAndIcs.ts
// Stufe 4.6 (Block F Teil 2): Abhaengigkeitsfreie CSV- & vCard-Import-Engine (0 npm-Zusatzpakete)
// inkl. UTF-8 / Windows-1252 Umlaut-Erkennung, QUOTED-PRINTABLE-Decoder, Geburtsdatum-Parser
// ohne Jahreszwang, Schaltjahres-Logik (29.02. -> 01.03.) und Einzel-.ics-Export.

export type ContactRole =
  | 'kunde'
  | 'partner'
  | 'dienstleister'
  | 'steuerberater'
  | 'rechtsanwalt'
  | 'versicherung'
  | 'lieferant'
  | 'mitarbeiter'
  | 'kontakt'
  | 'behoerde'
  | 'gericht'
  | 'inkasso'
  | 'gegner';

export interface ParsedImportContact {
  salutation: string;
  title_prefix: string;
  first_name: string;
  last_name: string;
  display_name: string;
  company_name: string;
  department: string;
  job_title: string;
  email: string;
  phone: string;
  mobile: string;
  fax: string;
  website: string;
  street: string;
  postal_code: string;
  city: string;
  country: string;
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  contact_role: ContactRole;
  notes: string;
}

export const CONTACT_ROLE_LABELS: Record<ContactRole, string> = {
  kunde: 'Kunde / Mandant',
  partner: 'Geschäftspartner',
  dienstleister: 'Dienstleister',
  steuerberater: 'Steuerberater',
  rechtsanwalt: 'Rechtsanwalt / Kanzlei',
  versicherung: 'Versicherung',
  lieferant: 'Lieferant',
  mitarbeiter: 'Mitarbeiter / Team',
  kontakt: 'Allgemeiner Kontakt',
  behoerde: 'Behörde / Amt (Gruß gesperrt)',
  gericht: 'Gericht (Gruß gesperrt)',
  inkasso: 'Inkasso (Gruß gesperrt)',
  gegner: 'Akten-Gegner (Gruß gesperrt)',
};

export const BLOCKED_BIRTHDAY_ROLES: ContactRole[] = [
  'gegner',
  'behoerde',
  'gericht',
  'inkasso',
];

export function isRoleBlockedForBirthday(role: string): boolean {
  return BLOCKED_BIRTHDAY_ROLES.includes(role as ContactRole);
}

// Dekodiert hochgeladene Dateien intelligent als UTF-8 mit Fallback auf Windows-1252 (deutsche Excel-/Outlook-Exporte)
export async function readFileTextSmartEncoding(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // UTF-8 BOM entfernen, falls vorhanden
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }

  try {
    const strictUtf8 = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return strictUtf8;
  } catch {
    try {
      return new TextDecoder('windows-1252').decode(bytes);
    } catch {
      return new TextDecoder('iso-8859-1').decode(bytes);
    }
  }
}

// Geburtsdatum aus diversen Formaten lesen: YYYY-MM-DD, --MM-DD, --MMDD, DD.MM.YYYY, DD.MM.
export function parseFlexibleBirthdate(raw: string): {
  day: number | null;
  month: number | null;
  year: number | null;
} {
  const s = (raw || '').trim();
  if (!s) return { day: null, month: null, year: null };

  // vCard ohne Jahr: --MM-DD oder --MMDD
  const vcardNoYear = s.match(/^--(\d{2})-?(\d{2})$/);
  if (vcardNoYear) {
    return validateBirthParts(Number(vcardNoYear[2]), Number(vcardNoYear[1]), null);
  }

  // ISO / vCard: YYYY-MM-DD oder YYYYMMDD (optional mit T... dahinter)
  const isoMatch = s.match(/^(\d{4})-?(\d{2})-?(\d{2})(?:T.*)?$/);
  if (isoMatch) {
    const yr = Number(isoMatch[1]);
    // Apple nutzt teils 1604 als Platzhalterjahr fuer "ohne Geburtsjahr"
    const cleanYear = yr === 1604 || yr < 1900 ? null : yr;
    return validateBirthParts(Number(isoMatch[3]), Number(isoMatch[2]), cleanYear);
  }

  // Deutsch: DD.MM.YYYY oder DD.MM.
  const deMatch = s.match(/^(\d{1,2})\.(\d{1,2})\.(?:(\d{2,4}))?$/);
  if (deMatch) {
    let yr: number | null = deMatch[3] ? Number(deMatch[3]) : null;
    if (yr !== null && yr < 100) {
      yr = yr > 35 ? 1900 + yr : 2000 + yr;
    }
    if (yr !== null && (yr === 1604 || yr < 1900)) yr = null;
    return validateBirthParts(Number(deMatch[1]), Number(deMatch[2]), yr);
  }

  // Schrägstrich: DD/MM/YYYY
  const slashMatch = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (slashMatch) {
    const yr = slashMatch[3] ? Number(slashMatch[3]) : null;
    return validateBirthParts(Number(slashMatch[1]), Number(slashMatch[2]), yr);
  }

  return { day: null, month: null, year: null };
}

function validateBirthParts(
  day: number,
  month: number,
  year: number | null
): { day: number | null; month: number | null; year: number | null } {
  if (!Number.isInteger(day) || !Number.isInteger(month)) {
    return { day: null, month: null, year: null };
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return { day: null, month: null, year: null };
  }
  if ([4, 6, 9, 11].includes(month) && day > 30) {
    return { day: null, month: null, year: null };
  }
  if (month === 2 && day > 29) {
    return { day: null, month: null, year: null };
  }
  const cleanYear = year !== null && year >= 1900 && year <= 2100 ? year : null;
  return { day, month, year: cleanYear };
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// Schaltjahres-Regel (Standard in Deutschland: 29.02. in Nicht-Schaltjahren am 01.03.)
export function getEffectiveBirthdayForYear(
  birthMonth: number,
  birthDay: number,
  year: number,
  leapRule: 'march_1' | 'feb_28' = 'march_1'
): { month: number; day: number; shiftedFromLeap: boolean } {
  if (birthMonth === 2 && birthDay === 29 && !isLeapYear(year)) {
    return leapRule === 'feb_28'
      ? { month: 2, day: 28, shiftedFromLeap: true }
      : { month: 3, day: 1, shiftedFromLeap: true };
  }
  return { month: birthMonth, day: birthDay, shiftedFromLeap: false };
}

export function formatBirthdayDisplay(
  day?: number | null,
  month?: number | null,
  year?: number | null
): string {
  if (!day || !month) return '–';
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return year ? `${dd}.${mm}.${year}` : `${dd}.${mm}.`;
}

// ----------------------------------------------------------------------------
// VCARD (.vcf v2.1 / v3.0 / v4.0) PARSER
// ----------------------------------------------------------------------------

function decodeQuotedPrintableUtf8(input: string): string {
  // Weiche Zeilenumbrueche (= am Zeilenende) entfernen
  const joined = input.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < joined.length; i++) {
    if (joined[i] === '=' && i + 2 < joined.length && /^[0-9A-Fa-f]{2}$/.test(joined.slice(i + 1, i + 3))) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const encoded = new TextEncoder().encode(joined[i]);
      for (const b of encoded) bytes.push(b);
    }
  }
  try {
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  } catch {
    return new TextDecoder('windows-1252').decode(new Uint8Array(bytes));
  }
}

function unescapeVcardValue(val: string): string {
  return val
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function splitVcardComponents(val: string): string[] {
  const parts: string[] = [];
  let current = '';
  let escaped = false;
  for (let i = 0; i < val.length; i++) {
    const ch = val[i];
    if (escaped) {
      current += ch;
      escaped = false;
    } else if (ch === '\\') {
      current += ch;
      escaped = true;
    } else if (ch === ';') {
      parts.push(unescapeVcardValue(current));
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(unescapeVcardValue(current));
  return parts;
}

export function parseVcardText(rawText: string, defaultRole: ContactRole = 'kontakt'): ParsedImportContact[] {
  const results: ParsedImportContact[] = [];
  const cardBlocks = rawText.split(/BEGIN:VCARD/i).slice(1);

  for (const rawBlock of cardBlocks) {
    const endIdx = rawBlock.search(/END:VCARD/i);
    const body = endIdx >= 0 ? rawBlock.slice(0, endIdx) : rawBlock;

    // RFC-Zeilenfaltung + Quoted-Printable-Fortsetzungen aufloesen
    const rawLines = body.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const unfolded: string[] = [];

    for (const line of rawLines) {
      if (!line) continue;
      if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
        unfolded[unfolded.length - 1] += line.slice(1);
      } else if (
        unfolded.length > 0 &&
        /ENCODING=QUOTED-PRINTABLE/i.test(unfolded[unfolded.length - 1].split(':')[0] || '') &&
        unfolded[unfolded.length - 1].endsWith('=')
      ) {
        unfolded[unfolded.length - 1] = unfolded[unfolded.length - 1].slice(0, -1) + line;
      } else {
        unfolded.push(line);
      }
    }

    const item: ParsedImportContact = createEmptyParsedContact(defaultRole);

    for (const line of unfolded) {
      const colonIdx = line.indexOf(':');
      if (colonIdx <= 0) continue;

      const left = line.slice(0, colonIdx);
      let right = line.slice(colonIdx + 1);

      // Item-Prefix wie "item1.TEL;..." bereinigen
      const propAndParams = left.replace(/^item\d+\./i, '');
      const paramParts = propAndParams.split(';');
      const propName = (paramParts[0] || '').trim().toUpperCase();
      const paramsUpper = paramParts.slice(1).join(';').toUpperCase();

      if (paramsUpper.includes('QUOTED-PRINTABLE')) {
        right = decodeQuotedPrintableUtf8(right);
      }

      if (propName === 'FN') {
        item.display_name = unescapeVcardValue(right);
      } else if (propName === 'N') {
        const nParts = splitVcardComponents(right);
        item.last_name = nParts[0] || item.last_name;
        item.first_name = nParts[1] || item.first_name;
        item.title_prefix = nParts[3] || item.title_prefix;
      } else if (propName === 'ORG') {
        const orgParts = splitVcardComponents(right);
        item.company_name = orgParts[0] || item.company_name;
        item.department = orgParts[1] || item.department;
      } else if (propName === 'TITLE') {
        item.job_title = unescapeVcardValue(right);
      } else if (propName === 'EMAIL') {
        const mail = unescapeVcardValue(right);
        if (mail && (!item.email || paramsUpper.includes('PREF'))) {
          item.email = mail;
        }
      } else if (propName === 'TEL') {
        const tel = unescapeVcardValue(right).replace(/^tel:/i, '').trim();
        if (!tel) continue;
        if (paramsUpper.includes('FAX')) {
          if (!item.fax) item.fax = tel;
        } else if (paramsUpper.includes('CELL') || paramsUpper.includes('MOBILE') || paramsUpper.includes('IPHONE')) {
          if (!item.mobile) item.mobile = tel;
        } else if (!item.phone) {
          item.phone = tel;
        } else if (!item.mobile) {
          item.mobile = tel;
        }
      } else if (propName === 'ADR') {
        const adr = splitVcardComponents(right);
        // ADR: POBox;Ext;Street;City;Region;PostalCode;Country
        if (!item.street && adr[2]) item.street = adr[2].replace(/\n/g, ', ');
        if (!item.city && adr[3]) item.city = adr[3];
        if (!item.postal_code && adr[5]) item.postal_code = adr[5];
        if (adr[6]) item.country = adr[6];
      } else if (propName === 'BDAY') {
        const b = parseFlexibleBirthdate(unescapeVcardValue(right));
        item.birth_day = b.day;
        item.birth_month = b.month;
        item.birth_year = b.year;
      } else if (propName === 'URL') {
        if (!item.website) item.website = unescapeVcardValue(right);
      } else if (propName === 'NOTE') {
        item.notes = unescapeVcardValue(right);
      }
    }

    if (!item.display_name) {
      item.display_name =
        [item.first_name, item.last_name].filter(Boolean).join(' ').trim() ||
        item.company_name ||
        item.email;
    }

    if (item.display_name) {
      results.push(item);
    }
  }

  return results;
}

// ----------------------------------------------------------------------------
// CSV (.csv) PARSER MIT AUTOMATISCHER TRENNZEICHEN- & SPALTEN-ERKENNUNG
// ----------------------------------------------------------------------------

function detectCsvDelimiter(headerLine: string): string {
  const candidates = [';', ',', '\t'];
  let best = ';';
  let bestCount = -1;
  for (const delim of candidates) {
    let inQuotes = false;
    let count = 0;
    for (let i = 0; i < headerLine.length; i++) {
      const ch = headerLine[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes && ch === delim) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return best;
}

function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const norm = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < norm.length; i++) {
    const ch = norm[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < norm.length && norm[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) {
    rows.push(row);
  }
  return rows;
}

type MappedFieldKey =
  | 'salutation'
  | 'title_prefix'
  | 'first_name'
  | 'last_name'
  | 'display_name'
  | 'company_name'
  | 'department'
  | 'job_title'
  | 'email'
  | 'phone'
  | 'mobile'
  | 'fax'
  | 'website'
  | 'street'
  | 'postal_code'
  | 'city'
  | 'country'
  | 'birthday'
  | 'contact_role'
  | 'notes'
  | 'ignore';

function autoMapCsvHeader(rawHeader: string): MappedFieldKey {
  const h = rawHeader
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '');

  if (!h) return 'ignore';
  if (['anrede', 'salutation'].includes(h)) return 'salutation';
  if (['titel', 'titleprefix', 'akademischertitel'].includes(h)) return 'title_prefix';
  if (['vorname', 'firstname', 'givenname'].includes(h)) return 'first_name';
  if (['nachname', 'familienname', 'lastname', 'surname', 'familyname'].includes(h)) return 'last_name';
  if (['name', 'anzeigename', 'vollstaendigername', 'fullname', 'displayname', 'kontaktname'].includes(h)) {
    return 'display_name';
  }
  if (['firma', 'unternehmen', 'company', 'companyname', 'organisation', 'organization', 'firmenname'].includes(h)) {
    return 'company_name';
  }
  if (['abteilung', 'department'].includes(h)) return 'department';
  if (['position', 'funktion', 'jobtitle', 'berufsbezeichnung'].includes(h)) return 'job_title';
  if (h.includes('email') || h.includes('mailadresse') || h === 'mail') return 'email';
  if (h.includes('mobil') || h.includes('handy') || h.includes('cell') || h.includes('mobile')) return 'mobile';
  if (h.includes('fax')) return 'fax';
  if (h.includes('telefon') || h.includes('phone') || h === 'tel' || h.includes('rufnummer')) return 'phone';
  if (['webseite', 'website', 'homepage', 'url', 'internet'].includes(h)) return 'website';
  if (h.includes('strasse') || h.includes('street') || h === 'adresse' || h === 'anschrift') return 'street';
  if (['plz', 'postleitzahl', 'zip', 'zipcode', 'postalcode'].includes(h)) return 'postal_code';
  if (['ort', 'stadt', 'city', 'wohnort'].includes(h)) return 'city';
  if (['land', 'country', 'staat'].includes(h)) return 'country';
  if (h.includes('geburt') || h.includes('birth') || h === 'bday') return 'birthday';
  if (['rolle', 'kategorie', 'typ', 'role', 'kontaktart'].includes(h)) return 'contact_role';
  if (h.includes('notiz') || h.includes('bemerkung') || h.includes('note') || h.includes('kommentar')) return 'notes';

  return 'ignore';
}

function normalizeRoleInput(val: string, fallback: ContactRole): ContactRole {
  const v = (val || '').trim().toLowerCase();
  if (!v) return fallback;
  if (v.includes('kunde') || v.includes('mandant')) return 'kunde';
  if (v.includes('partner')) return 'partner';
  if (v.includes('steuer')) return 'steuerberater';
  if (v.includes('anwalt') || v.includes('kanzlei')) return 'rechtsanwalt';
  if (v.includes('versicher')) return 'versicherung';
  if (v.includes('liefer')) return 'lieferant';
  if (v.includes('dienstleist')) return 'dienstleister';
  if (v.includes('mitarbeit') || v.includes('team')) return 'mitarbeiter';
  if (v.includes('behoerd') || v.includes('behörd') || v.includes('amt')) return 'behoerde';
  if (v.includes('gericht')) return 'gericht';
  if (v.includes('inkasso')) return 'inkasso';
  if (v.includes('gegner')) return 'gegner';
  return fallback;
}

export function parseCsvContacts(
  rawText: string,
  defaultRole: ContactRole = 'kontakt'
): { contacts: ParsedImportContact[]; detectedHeaders: string[] } {
  const firstLine = (rawText.split(/\r?\n/).find((l) => l.trim().length > 0) || '').trim();
  if (!firstLine) return { contacts: [], detectedHeaders: [] };

  const delimiter = detectCsvDelimiter(firstLine);
  const rows = parseCsvRows(rawText, delimiter);
  if (rows.length < 2) return { contacts: [], detectedHeaders: rows[0] || [] };

  const headers = rows[0];
  const mapping = headers.map(autoMapCsvHeader);
  const contacts: ParsedImportContact[] = [];

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const item = createEmptyParsedContact(defaultRole);

    for (let c = 0; c < mapping.length; c++) {
      const key = mapping[c];
      const val = (cells[c] || '').trim();
      if (!val || key === 'ignore') continue;

      if (key === 'birthday') {
        const b = parseFlexibleBirthdate(val);
        item.birth_day = b.day;
        item.birth_month = b.month;
        item.birth_year = b.year;
      } else if (key === 'contact_role') {
        item.contact_role = normalizeRoleInput(val, defaultRole);
      } else {
        if (!item[key]) {
          item[key] = val;
        }
      }
    }

    if (!item.display_name) {
      item.display_name =
        [item.first_name, item.last_name].filter(Boolean).join(' ').trim() ||
        item.company_name ||
        item.email;
    }

    if (item.display_name) {
      contacts.push(item);
    }
  }

  return { contacts, detectedHeaders: headers };
}

function createEmptyParsedContact(defaultRole: ContactRole): ParsedImportContact {
  return {
    salutation: '',
    title_prefix: '',
    first_name: '',
    last_name: '',
    display_name: '',
    company_name: '',
    department: '',
    job_title: '',
    email: '',
    phone: '',
    mobile: '',
    fax: '',
    website: '',
    street: '',
    postal_code: '',
    city: '',
    country: 'Deutschland',
    birth_day: null,
    birth_month: null,
    birth_year: null,
    contact_role: defaultRole,
    notes: '',
  };
}

// ----------------------------------------------------------------------------
// EINZEL-TERMIN .ICS GENERATOR & MUSTER-CSV-VORLAGE
// ----------------------------------------------------------------------------

function formatUtcIcs(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    d.getUTCFullYear().toString() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z'
  );
}

function escapeIcs(s: string): string {
  return (s || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function downloadSingleEventIcs(event: {
  id: string;
  title: string;
  description?: string | null;
  location?: string | null;
  starts_at: string;
  ends_at?: string | null;
  all_day?: boolean;
}): void {
  const nowStamp = formatUtcIcs(new Date().toISOString());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SONAR Hub//Calendar Event//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:sonar-ev-${event.id}@sonar-hub.de`,
    `DTSTAMP:${nowStamp}`,
  ];

  if (event.all_day) {
    const d = new Date(event.starts_at);
    const pad = (n: number) => String(n).padStart(2, '0');
    const startStr = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    const endStr = `${next.getFullYear()}${pad(next.getMonth() + 1)}${pad(next.getDate())}`;
    lines.push(`DTSTART;VALUE=DATE:${startStr}`);
    lines.push(`DTEND;VALUE=DATE:${endStr}`);
  } else {
    const endIso =
      event.ends_at || new Date(new Date(event.starts_at).getTime() + 60 * 60_000).toISOString();
    lines.push(`DTSTART:${formatUtcIcs(event.starts_at)}`);
    lines.push(`DTEND:${formatUtcIcs(endIso)}`);
  }

  lines.push(`SUMMARY:${escapeIcs(event.title)}`);
  if (event.description) lines.push(`DESCRIPTION:${escapeIcs(event.description)}`);
  if (event.location) lines.push(`LOCATION:${escapeIcs(event.location)}`);
  lines.push('END:VEVENT', 'END:VCALENDAR', '');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sonar-termin-${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36) || 'eintrag'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadSampleContactsCsv(): void {
  const sample = [
    'Anrede;Vorname;Nachname;Firma;Rolle;E-Mail;Telefon;Mobil;Strasse;PLZ;Ort;Geburtstag;Notiz',
    'Herr;Max;Mustermann;Muster GmbH;Kunde;max.mustermann@example.de;+49 351 123456;+49 170 1234567;Musterstraße 12;01067;Dresden;14.05.1982;Bestandskunde',
  ].join('\r\n');
  // UTF-8 BOM voranstellen, damit Excel unter Windows Umlaute sofort sauber oeffnet
  const blob = new Blob(['\uFEFF' + sample], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'SONAR_Kontakte_Import_Vorlage.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
