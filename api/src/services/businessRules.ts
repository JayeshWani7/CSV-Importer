import { AiCrmRecord, CRM_STATUSES, DATA_SOURCES, CrmRecord } from '../schemas/crmRecord.schema';

interface ProcessedResult {
  imported: CrmRecord[];
  skipped: { originalRow: any; reason: string }[];
}

// Helper to parse phone number, detect country code, clean local mobile, and check for alternates
export function parsePhoneNumber(phoneStr: string): { country_code: string; mobile: string } {
  const raw = (phoneStr || '').trim().replace(/[^\d+]/g, '');
  if (!raw) return { country_code: '', mobile: '' };

  let country_code = '';
  let mobile = raw;

  if (raw.startsWith('+')) {
    if (raw.startsWith('+91')) {
      country_code = '+91';
      mobile = raw.slice(3);
    } else if (raw.startsWith('+1')) {
      country_code = '+1';
      mobile = raw.slice(2);
    } else {
      // Generic extraction of dialing code digits
      const match = raw.match(/^\+(\d{1,3})/);
      if (match) {
        country_code = `+${match[1]}`;
        mobile = raw.slice(match[0].length);
      }
    }
  } else {
    // Apply default dialing prefix and clean trunk prefix
    if (mobile.startsWith('0') && mobile.length > 10) {
      mobile = mobile.slice(1);
      country_code = '+91';
    } else if (mobile.length === 10) {
      country_code = '+91';
    } else if (mobile.length === 12 && mobile.startsWith('91')) {
      country_code = '+91';
      mobile = mobile.slice(2);
    } else if (mobile.length === 11 && mobile.startsWith('1')) {
      country_code = '+1';
      mobile = mobile.slice(1);
    } else if (mobile.length > 5) {
      // General default for any other localized number
      country_code = '+91';
    }
  }

  return {
    country_code,
    mobile: mobile.replace(/\D/g, '')
  };
}

// Helper to resolve ambiguous dates consistently as DD-MM-YYYY
export function parseDateString(dateStr: string): string {
  const raw = (dateStr || '').trim();
  if (!raw) return new Date().toISOString();

  // Match ambiguous format: e.g. 07/01/2026 or 03-07-2026
  const dmyRegex = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(.*))?$/;
  const match = raw.match(dmyRegex);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const year = parseInt(match[3], 10);
    const timePart = match[4] || '';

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

export function applyBusinessRules(
  aiRecords: AiCrmRecord[],
  originalRows: Record<string, any>[]
): ProcessedResult {
  const imported: CrmRecord[] = [];
  const skipped: { originalRow: any; reason: string }[] = [];

  aiRecords.forEach((aiRecord, index) => {
    const originalRow = originalRows[index] || {};
    
    // Find all phone numbers and emails inside the raw originalRow to capture alternate contacts
    const allOriginalPhones: string[] = [];
    const allOriginalEmails: string[] = [];

    Object.keys(originalRow).forEach((key) => {
      const val = originalRow[key];
      if (val !== undefined && val !== null && val !== '') {
        const strVal = String(val).trim();
        // Match phone keys (including mobile, whatsapp, tel, contact)
        if (/phone|mobile|tel|cell|contact|whatsapp/i.test(key)) {
          // Split by common delimiters
          const splitParts = strVal.split(/[,;\/\s]+/).map(p => p.trim()).filter(Boolean);
          allOriginalPhones.push(...splitParts);
        } else if (/email|mail/i.test(key)) {
          const splitParts = strVal.split(/[,;\s]+/).map(p => p.trim()).filter(Boolean);
          allOriginalEmails.push(...splitParts);
        }
      }
    });

    // 1. Initial AI skip check
    if (aiRecord._skip) {
      skipped.push({
        originalRow,
        reason: aiRecord._skipReason || 'Skipped by AI mapping engine',
      });
      return;
    }

    // Determine primary email
    let email = '';
    const extraEmails: string[] = [];
    if (allOriginalEmails.length > 0) {
      email = allOriginalEmails[0].toLowerCase();
      extraEmails.push(...allOriginalEmails.slice(1));
    } else if (aiRecord.email) {
      const emailParts = aiRecord.email.split(/[,;\s]+/).map(p => p.trim()).filter(Boolean);
      email = emailParts[0].toLowerCase();
      extraEmails.push(...emailParts.slice(1));
    }

    // Determine primary phone and country code
    let country_code = '';
    let mobile = '';
    const extraMobiles: string[] = [];

    if (allOriginalPhones.length > 0) {
      const parsedPrimary = parsePhoneNumber(allOriginalPhones[0]);
      country_code = parsedPrimary.country_code;
      mobile = parsedPrimary.mobile;
      extraMobiles.push(...allOriginalPhones.slice(1));
    } else if (aiRecord.mobile_without_country_code) {
      const cleanInput = (aiRecord.country_code ? `+${aiRecord.country_code}` : '') + aiRecord.mobile_without_country_code;
      const parsedPrimary = parsePhoneNumber(cleanInput);
      country_code = parsedPrimary.country_code;
      mobile = parsedPrimary.mobile;
    }

    // 2. Name validation: do NOT skip on missing name. Fallback instead!
    let name = (aiRecord.name || '').trim();
    if (!name) {
      const originalRowKeys = Object.keys(originalRow);
      const nameKey = originalRowKeys.find(k => /full_name|^name$|^person$/i.test(k));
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

    // 3. Email and Mobile presence check (Skip ONLY if BOTH are missing)
    if (!email && !mobile) {
      skipped.push({ originalRow, reason: 'Row skipped: Both email and mobile number are missing' });
      return;
    }

    // 4. Email validation format check
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        // If email is malformed, move it to notes and blank it out
        extraEmails.unshift(email);
        email = '';
        
        // Re-check: if mobile is also missing now, we must skip
        if (!mobile) {
          skipped.push({ originalRow, reason: 'Row skipped: Email was invalid and mobile number is missing' });
          return;
        }
      }
    }

    // 5. CRM Status validation (Strict allowed values or empty)
    let crm_status: any = aiRecord.crm_status;
    if (!crm_status || !CRM_STATUSES.includes(crm_status as any)) {
      crm_status = '';
    }

    // 6. Data Source validation (Strict allowed values or empty)
    let data_source: any = aiRecord.data_source;
    if (!data_source || !DATA_SOURCES.includes(data_source as any)) {
      data_source = '';
    }

    // 7. Date validation: Resolve ambiguous dates consistently as DD-MM-YYYY
    let created_at = new Date().toISOString();
    if (aiRecord.created_at) {
      created_at = parseDateString(aiRecord.created_at);
    } else {
      // Check original row for dates
      const originalRowKeys = Object.keys(originalRow);
      const dateKey = originalRowKeys.find(k => /date|time|created/i.test(k));
      if (dateKey && originalRow[dateKey]) {
        created_at = parseDateString(String(originalRow[dateKey]));
      }
    }

    // 8. Append alternate contacts (Rule 5) to notes
    let notesList: string[] = [];
    if (aiRecord.crm_note) {
      notesList.push(aiRecord.crm_note.trim());
    }
    if (extraEmails.length > 0) {
      notesList.push(`Alternative Emails: ${extraEmails.join(', ')}`);
    }
    if (extraMobiles.length > 0) {
      notesList.push(`Alternative Phones: ${extraMobiles.join(', ')}`);
    }
    const crm_note = notesList.join(' | ').replace(/[\r\n]+/g, ' ').trim();

    // Clean text fields
    const company = (aiRecord.company || '').trim();
    const city = (aiRecord.city || '').trim();
    const state = (aiRecord.state || '').trim();
    const country = (aiRecord.country || '').trim();
    const lead_owner = (aiRecord.lead_owner || '').trim();
    const possession_time = (aiRecord.possession_time || '').trim();
    const description = (aiRecord.description || '').trim();

    imported.push({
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
    });
  });

  return {
    imported,
    skipped,
  };
}
