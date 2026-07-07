import { AiCrmRecord, CRM_STATUSES, DATA_SOURCES, CrmRecord, crmRecordSchema } from '../schemas/crmRecord.schema';

export interface HeaderMapping {
  ownerColumns: string[];
  dateColumns: string[];
  primaryEmailColumns: string[];
  altEmailColumns: string[];
  primaryPhoneColumns: string[];
  altPhoneColumns: string[];
}

export interface DeterministicRowFields {
  lead_owner: string;
  created_at: string;
  email: string;
  country_code: string;
  mobile_without_country_code: string;
  altEmails: string[];
  altPhones: string[];
}

interface ProcessedResult {
  imported: CrmRecord[];
  skipped: { originalRow: any; reason: string }[];
}

const OWNER_HEADERS_REGEX = /owner|creator|lead_owner|assigned\s*to|sales\s*rep|agent|handled\s*by/i;
const DATE_HEADERS_REGEX = /date|time|created|timestamp/i;
const EMAIL_HEADERS_REGEX = /email|mail|e-mail/i;
const PHONE_HEADERS_REGEX = /phone|mobile|tel|cell|whatsapp|contact/i;
const ALT_SUB_REGEX = /alt|sec|other|backup|work|home/i;

// Classifies headers into mapping groups
export function classifyHeaders(headers: string[]): HeaderMapping {
  const ownerColumns: string[] = [];
  const dateColumns: string[] = [];
  const primaryEmailColumns: string[] = [];
  const altEmailColumns: string[] = [];
  const primaryPhoneColumns: string[] = [];
  const altPhoneColumns: string[] = [];

  headers.forEach((header) => {
    const lower = header.toLowerCase();

    // 1. Lead Owner check
    if (OWNER_HEADERS_REGEX.test(lower)) {
      ownerColumns.push(header);
      return;
    }

    // 2. Date check (ensure not owner)
    if (DATE_HEADERS_REGEX.test(lower)) {
      dateColumns.push(header);
      return;
    }

    // 3. Email check
    if (EMAIL_HEADERS_REGEX.test(lower)) {
      if (ALT_SUB_REGEX.test(lower)) {
        altEmailColumns.push(header);
      } else {
        primaryEmailColumns.push(header);
      }
      return;
    }

    // 4. Phone check
    if (PHONE_HEADERS_REGEX.test(lower)) {
      if (ALT_SUB_REGEX.test(lower)) {
        altPhoneColumns.push(header);
      } else {
        primaryPhoneColumns.push(header);
      }
      return;
    }
  });

  return {
    ownerColumns,
    dateColumns,
    primaryEmailColumns,
    altEmailColumns,
    primaryPhoneColumns,
    altPhoneColumns,
  };
}

// Splits cell values by delimiters
export function splitCellValue(val: any): string[] {
  if (val === undefined || val === null) return [];
  const str = String(val).trim();
  if (!str) return [];
  return str.split(/[,;\/\r\n]+/).map(p => p.trim()).filter(Boolean);
}

// Helper to resolve ambiguous dates consistently as DD-MM-YYYY
export function parseDateString(dateStr: string): string {
  const raw = (dateStr || '').trim();
  if (!raw) return new Date().toISOString();

  // Match ambiguous format: e.g. 07/01/2026 or 03-07-2026 (DD-MM-YYYY assume India-first)
  const dmyRegex = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(.*))?$/;
  const ymdRegex = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(.*))?$/;

  const dmyMatch = raw.match(dmyRegex);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10);
    const year = parseInt(dmyMatch[3], 10);
    const timePart = dmyMatch[4] || '';

    const dateObj = new Date(year, month - 1, day);
    if (timePart) {
      const timeMatch = timePart.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if (timeMatch) {
        const hours = parseInt(timeMatch[1], 10);
        const minutes = parseInt(timeMatch[2], 10);
        const seconds = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0;
        dateObj.setHours(hours, minutes, seconds);
      }
    }

    if (!isNaN(dateObj.getTime())) {
      return dateObj.toISOString();
    }
  }

  const ymdMatch = raw.match(ymdRegex);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10);
    const day = parseInt(ymdMatch[3], 10);
    const timePart = ymdMatch[4] || '';

    const dateObj = new Date(year, month - 1, day);
    if (timePart) {
      const timeMatch = timePart.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if (timeMatch) {
        const hours = parseInt(timeMatch[1], 10);
        const minutes = parseInt(timeMatch[2], 10);
        const seconds = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0;
        dateObj.setHours(hours, minutes, seconds);
      }
    }

    if (!isNaN(dateObj.getTime())) {
      return dateObj.toISOString();
    }
  }

  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return new Date().toISOString();
}

// Check if a string is a plausible phone number
export function isPlausiblePhoneNumber(phoneStr: string): boolean {
  const digits = (phoneStr || '').replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return false;
  }

  // Check for 8-digit date shape (YYYYMMDD or DDMMYYYY)
  if (digits.length === 8) {
    // YYYYMMDD
    const y1 = parseInt(digits.slice(0, 4), 10);
    const m1 = parseInt(digits.slice(4, 6), 10);
    const d1 = parseInt(digits.slice(6, 8), 10);
    if (y1 >= 1900 && y1 <= 2100 && m1 >= 1 && m1 <= 12 && d1 >= 1 && d1 <= 31) {
      return false;
    }

    // DDMMYYYY
    const d2 = parseInt(digits.slice(0, 2), 10);
    const m2 = parseInt(digits.slice(2, 4), 10);
    const y2 = parseInt(digits.slice(4, 8), 10);
    if (y2 >= 1900 && y2 <= 2100 && m2 >= 1 && m2 <= 12 && d2 >= 1 && d2 <= 31) {
      return false;
    }
  }

  // Check for 14-digit timestamp shape (YYYYMMDDHHMMSS)
  if (digits.length === 14) {
    const y = parseInt(digits.slice(0, 4), 10);
    const m = parseInt(digits.slice(4, 6), 10);
    const d = parseInt(digits.slice(6, 8), 10);
    if (y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return false;
    }
  }

  return true;
}

// Parses phone number, detects country code, cleans local mobile
export function parsePhoneNumber(phoneStr: string): { country_code: string; mobile: string } {
  let raw = (phoneStr || '').trim().replace(/[^\d+]/g, '');
  if (!raw) return { country_code: '', mobile: '' };

  let country_code = '';
  let mobile = raw;

  if (mobile.startsWith('+')) {
    if (mobile.startsWith('+91')) {
      country_code = '+91';
      mobile = mobile.slice(3);
    } else if (mobile.startsWith('+1')) {
      country_code = '+1';
      mobile = mobile.slice(2);
    } else {
      const plusMatch = mobile.match(/^\+(\d{1,3})/);
      if (plusMatch) {
        country_code = `+${plusMatch[1]}`;
        mobile = mobile.slice(plusMatch[0].length);
      }
    }
  } else {
    // Strip leading trunk zero
    if (mobile.startsWith('0')) {
      mobile = mobile.slice(1);
    }

    // Heuristics for country code
    if (mobile.length === 10) {
      country_code = '+91';
    } else if (mobile.length === 12 && mobile.startsWith('91')) {
      country_code = '+91';
      mobile = mobile.slice(2);
    } else if (mobile.length === 11 && mobile.startsWith('1')) {
      country_code = '+1';
      mobile = mobile.slice(1);
    } else {
      country_code = '';
    }
  }

  if (country_code && !country_code.startsWith('+')) {
    country_code = '+' + country_code;
  }

  return {
    country_code,
    mobile: mobile.replace(/\D/g, '')
  };
}

// Pre-extracts deterministic fields from a row
export function preExtractRowFields(
  row: Record<string, any>,
  mapping: HeaderMapping
): DeterministicRowFields {
  let lead_owner = '';
  let created_at = '';
  let email = '';
  let country_code = '';
  let mobile_without_country_code = '';
  const altEmails: string[] = [];
  const altPhones: string[] = [];

  // 1. Extract Lead Owner
  for (const col of mapping.ownerColumns) {
    const val = row[col];
    if (val !== undefined && val !== null) {
      const str = String(val).trim();
      if (str) {
        lead_owner = str;
        break;
      }
    }
  }

  // 2. Extract Created At
  for (const col of mapping.dateColumns) {
    const val = row[col];
    if (val !== undefined && val !== null) {
      const str = String(val).trim();
      if (str) {
        created_at = parseDateString(str);
        break;
      }
    }
  }

  const emailCandidates: string[] = [];
  const phoneCandidates: string[] = [];
  const excludedColumns = new Set([...mapping.ownerColumns, ...mapping.dateColumns]);

  // Check primary email columns
  mapping.primaryEmailColumns.forEach((col) => {
    const parts = splitCellValue(row[col]);
    parts.forEach((part) => {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part)) {
        if (lead_owner && part.toLowerCase() === lead_owner.toLowerCase()) return;
        emailCandidates.push(part);
      }
    });
  });

  // Check alt email columns
  mapping.altEmailColumns.forEach((col) => {
    const parts = splitCellValue(row[col]);
    parts.forEach((part) => {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part)) {
        if (lead_owner && part.toLowerCase() === lead_owner.toLowerCase()) return;
        emailCandidates.push(part);
      }
    });
  });

  // Check primary phone columns
  mapping.primaryPhoneColumns.forEach((col) => {
    const parts = splitCellValue(row[col]);
    parts.forEach((part) => {
      if (isPlausiblePhoneNumber(part)) {
        phoneCandidates.push(part);
      }
    });
  });

  // Check alt phone columns
  mapping.altPhoneColumns.forEach((col) => {
    const parts = splitCellValue(row[col]);
    parts.forEach((part) => {
      if (isPlausiblePhoneNumber(part)) {
        phoneCandidates.push(part);
      }
    });
  });

  // Scan remaining unclassified columns
  Object.keys(row).forEach((col) => {
    if (excludedColumns.has(col)) return;

    const isClassified =
      mapping.primaryEmailColumns.includes(col) ||
      mapping.altEmailColumns.includes(col) ||
      mapping.primaryPhoneColumns.includes(col) ||
      mapping.altPhoneColumns.includes(col);

    if (isClassified) return;

    const parts = splitCellValue(row[col]);
    parts.forEach((part) => {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part)) {
        if (lead_owner && part.toLowerCase() === lead_owner.toLowerCase()) return;
        if (!emailCandidates.some(e => e.toLowerCase() === part.toLowerCase())) {
          emailCandidates.push(part);
        }
      } else if (isPlausiblePhoneNumber(part)) {
        if (!phoneCandidates.includes(part)) {
          phoneCandidates.push(part);
        }
      }
    });
  });

  // Consolidate unique emails
  const uniqueEmails = Array.from(new Set(emailCandidates));
  if (uniqueEmails.length > 0) {
    email = uniqueEmails[0].toLowerCase();
    altEmails.push(...uniqueEmails.slice(1));
  }

  // Consolidate unique phones
  const uniquePhones = Array.from(new Set(phoneCandidates));
  if (uniquePhones.length > 0) {
    const parsed = parsePhoneNumber(uniquePhones[0]);
    country_code = parsed.country_code;
    mobile_without_country_code = parsed.mobile;
    altPhones.push(...uniquePhones.slice(1));
  }

  return {
    lead_owner,
    created_at,
    email,
    country_code,
    mobile_without_country_code,
    altEmails,
    altPhones,
  };
}

// Prepares sanitized rows for the AI
export function sanitizeRowsForAi(
  headers: string[],
  rows: Record<string, any>[]
): Record<string, any>[] {
  const mapping = classifyHeaders(headers);
  const excludedColumns = new Set([...mapping.ownerColumns, ...mapping.dateColumns]);

  return rows.map((row) => {
    const cleanRow: Record<string, any> = {};
    Object.keys(row).forEach((key) => {
      if (excludedColumns.has(key)) {
        cleanRow[key] = ''; // Blank out owner/date details
      } else {
        cleanRow[key] = row[key];
      }
    });
    return cleanRow;
  });
}

// Normalizes and cleans the CRM note
export function cleanupCrmNote(note: string, owner: string): string {
  if (!note) return '';
  const parts = note.split('|');
  const cleanParts = parts
    .map((part) => part.trim())
    .filter((part) => {
      if (!part) return false;

      // Filter out owner's email references
      if (owner && part.toLowerCase().includes(owner.toLowerCase())) {
        return false;
      }

      // Validate alt phone sub-elements
      const altPhoneMatch = part.match(/Alt phone:\s*(.*)/i);
      if (altPhoneMatch) {
        const phoneVal = altPhoneMatch[1].trim();
        const subPhones = phoneVal.split(/[,;\/\r\n]+/).map(p => p.trim()).filter(Boolean);
        const validSubPhones = subPhones.filter(p => isPlausiblePhoneNumber(p));
        if (validSubPhones.length === 0) return false;
        part = `Alt phone: ${validSubPhones.join(', ')}`;
      }

      // Validate alt email sub-elements
      const altEmailMatch = part.match(/Alt email:\s*(.*)/i);
      if (altEmailMatch) {
        const emailVal = altEmailMatch[1].trim();
        const subEmails = emailVal.split(/[,;\/\r\n]+/).map(e => e.trim()).filter(Boolean);
        const validSubEmails = subEmails.filter(e => {
          if (owner && e.toLowerCase() === owner.toLowerCase()) return false;
          return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
        });
        if (validSubEmails.length === 0) return false;
        part = `Alt email: ${validSubEmails.join(', ')}`;
      }

      return true;
    });

  return cleanParts.join(' | ').trim();
}

// Main function applying business rules and post-processing
export function applyBusinessRules(
  aiRecords: AiCrmRecord[],
  originalRows: Record<string, any>[],
  headers: string[]
): ProcessedResult {
  const imported: CrmRecord[] = [];
  const skipped: { originalRow: any; reason: string }[] = [];

  const mapping = classifyHeaders(headers);

  aiRecords.forEach((aiRecord, index) => {
    const originalRow = originalRows[index] || {};

    // 1. Initial AI skip check
    if (aiRecord._skip) {
      skipped.push({
        originalRow,
        reason: aiRecord._skipReason || 'Skipped by AI mapping engine',
      });
      return;
    }

    // 2. Pre-extract deterministic fields
    const deterministic = preExtractRowFields(originalRow, mapping);

    // Merge Lead Owner
    const lead_owner = deterministic.lead_owner || (aiRecord.lead_owner || '').trim();

    // Merge Created At
    const created_at = deterministic.created_at || (aiRecord.created_at ? parseDateString(aiRecord.created_at) : new Date().toISOString());

    // Merge Email
    let email = deterministic.email;
    const altEmails = [...deterministic.altEmails];
    if (!email && aiRecord.email) {
      const cleanAiEmail = aiRecord.email.trim().toLowerCase();
      // Ensure AI email is not the lead owner's email
      if (cleanAiEmail && (!lead_owner || cleanAiEmail !== lead_owner.toLowerCase())) {
        email = cleanAiEmail;
      }
    }

    // Merge Phone / Mobile
    let country_code = deterministic.country_code;
    let mobile = deterministic.mobile_without_country_code;
    const altPhones = [...deterministic.altPhones];

    if (!mobile && aiRecord.mobile_without_country_code) {
      const cleanAiMobile = aiRecord.mobile_without_country_code.trim();
      if (isPlausiblePhoneNumber(cleanAiMobile)) {
        const parsed = parsePhoneNumber((aiRecord.country_code ? `+${aiRecord.country_code}` : '') + cleanAiMobile);
        country_code = parsed.country_code;
        mobile = parsed.mobile;
      }
    }

    // Fallbacks for Name
    let name = (aiRecord.name || '').trim();
    let isOwnerName = false;
    if (lead_owner) {
      const ownerLower = lead_owner.toLowerCase();
      const nameLower = name.toLowerCase();
      if (nameLower === ownerLower) {
        isOwnerName = true;
      } else if (ownerLower.includes('@')) {
        const ownerUsername = ownerLower.split('@')[0];
        if (nameLower === ownerUsername) {
          isOwnerName = true;
        }
      }
    }

    if (!name || isOwnerName) {
      name = ''; // reset to trigger fallbacks
      const originalRowKeys = Object.keys(originalRow);
      const nameKey = originalRowKeys.find(k => /full_name|^name$|^person$|^lead$/i.test(k));
      if (nameKey && originalRow[nameKey]) {
        name = String(originalRow[nameKey]).trim();
      }
    }
    if (!name) {
      if (email) {
        name = email.split('@')[0];
      } else if (mobile) {
        name = `Contact ${mobile}`;
      } else {
        name = 'Unknown Lead';
      }
    }

    // CRM Status & Data Source validations
    let crm_status: any = aiRecord.crm_status;
    if (!crm_status || !CRM_STATUSES.includes(crm_status as any)) {
      crm_status = '';
    }

    let data_source: any = aiRecord.data_source;
    if (!data_source || !DATA_SOURCES.includes(data_source as any)) {
      data_source = '';
    }

    // Consolidate notes list
    const notesList: string[] = [];
    if (aiRecord.crm_note) {
      notesList.push(aiRecord.crm_note.trim());
    }
    if (altEmails.length > 0) {
      notesList.push(`Alt email: ${altEmails.join(', ')}`);
    }
    if (altPhones.length > 0) {
      notesList.push(`Alt phone: ${altPhones.join(', ')}`);
    }

    const rawNote = notesList.join(' | ').replace(/[\r\n]+/g, ' ').trim();
    const crm_note = cleanupCrmNote(rawNote, lead_owner);

    // Clean remaining text fields
    const company = (aiRecord.company || '').trim();
    const city = (aiRecord.city || '').trim();
    const state = (aiRecord.state || '').trim();
    const country = (aiRecord.country || '').trim();
    const possession_time = (aiRecord.possession_time || '').trim();
    const description = (aiRecord.description || '').trim();

    const finalRecord = {
      created_at,
      name,
      email,
      country_code,
      mobile_without_country_code: mobile,
      company,
      city,
      state,
      country,
      lead_owner,
      crm_status,
      crm_note,
      data_source,
      possession_time,
      description,
    };

    // 3. Final Zod validation
    const validationResult = crmRecordSchema.safeParse(finalRecord);
    if (!validationResult.success) {
      const errorMsg = validationResult.error.errors
        .map((e) => `${e.path.join('.')}: ${e.message}`)
        .join(', ');
      skipped.push({
        originalRow,
        reason: `Final validation failed: ${errorMsg}`,
      });
    } else {
      imported.push(validationResult.data);
    }
  });

  return {
    imported,
    skipped,
  };
}
