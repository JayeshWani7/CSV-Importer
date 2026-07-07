import { AiCrmRecord, CRM_STATUSES, DATA_SOURCES, CrmRecord } from '../schemas/crmRecord.schema';

interface ProcessedResult {
  imported: CrmRecord[];
  skipped: { originalRow: any; reason: string }[];
}

export function applyBusinessRules(
  aiRecords: AiCrmRecord[],
  originalRows: Record<string, any>[]
): ProcessedResult {
  const imported: CrmRecord[] = [];
  const skipped: { originalRow: any; reason: string }[] = [];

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

    // Extract fields
    let name = (aiRecord.name || '').trim();
    let email = (aiRecord.email || '').trim().toLowerCase();
    let mobile = (aiRecord.mobile_without_country_code || '').replace(/\D/g, ''); // Ensure digits only
    let country_code = (aiRecord.country_code || '').replace(/\D/g, ''); // Ensure digits only

    // 2. Name validation
    if (!name) {
      skipped.push({ originalRow, reason: 'Name is empty or invalid' });
      return;
    }

    // 3. Email and Mobile presence check (Skip if BOTH are missing)
    if (!email && !mobile) {
      skipped.push({ originalRow, reason: 'Row skipped: Both email and mobile number are missing' });
      return;
    }

    // 4. Email validation if present
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        // If email is malformed, move it to notes and blank it out
        const noteAddon = `Invalid Email Provided: ${email}`;
        aiRecord.crm_note = aiRecord.crm_note 
          ? `${aiRecord.crm_note} | ${noteAddon}` 
          : noteAddon;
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
      crm_status = ''; // Blank when unsure / invalid
    }

    // 6. Data Source validation (Strict allowed values or empty)
    let data_source: any = aiRecord.data_source;
    if (!data_source || !DATA_SOURCES.includes(data_source as any)) {
      data_source = ''; // Blank when unsure / invalid
    }

    // 7. Date validation
    let parsedDate = new Date();
    if (aiRecord.created_at) {
      const d = new Date(aiRecord.created_at);
      if (!isNaN(d.getTime())) {
        parsedDate = d;
      }
    }
    const created_at = parsedDate.toISOString();

    // Clean text fields
    const company = (aiRecord.company || '').trim();
    const city = (aiRecord.city || '').trim();
    const state = (aiRecord.state || '').trim();
    const country = (aiRecord.country || '').trim();
    const lead_owner = (aiRecord.lead_owner || '').trim();
    const crm_note = (aiRecord.crm_note || '').replace(/[\r\n]+/g, ' ').trim();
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
