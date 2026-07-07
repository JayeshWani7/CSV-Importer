import { describe, it, expect } from 'vitest';
import {
  applyBusinessRules,
  parseDateString,
  parsePhoneNumber,
  isPlausiblePhoneNumber,
  splitCellValue,
  classifyHeaders,
} from './businessRules';
import { AiCrmRecord } from '../schemas/crmRecord.schema';

describe('Business Rules Normalization Helpers', () => {
  describe('parseDateString', () => {
    it('should parse ambiguous dates consistently as DD-MM-YYYY', () => {
      // 07/01/2026 -> 7th January
      const date1 = parseDateString('07/01/2026');
      expect(new Date(date1).getDate()).toBe(7);
      expect(new Date(date1).getMonth()).toBe(0); // Jan is 0

      // 03-07-2026 -> 3rd July
      const date2 = parseDateString('03-07-2026');
      expect(new Date(date2).getDate()).toBe(3);
      expect(new Date(date2).getMonth()).toBe(6); // July is 6
    });

    it('should fall back to standard ISO parse for clean dates', () => {
      const date = parseDateString('2026-05-13T14:20:48.000Z');
      expect(new Date(date).getUTCFullYear()).toBe(2026);
      expect(new Date(date).getUTCMonth()).toBe(4); // May is 4
    });
  });

  describe('parsePhoneNumber', () => {
    it('should infer +91 as default for 10 digits and strip leading trunk zero', () => {
      const res = parsePhoneNumber('08041234567');
      expect(res.country_code).toBe('+91');
      expect(res.mobile).toBe('8041234567');
    });

    it('should preserve + prefix for explicit country codes', () => {
      const res = parsePhoneNumber('+91 98765 43210');
      expect(res.country_code).toBe('+91');
      expect(res.mobile).toBe('9876543210');

      const res2 = parsePhoneNumber('+1 (555) 018-2736');
      expect(res2.country_code).toBe('+1');
      expect(res2.mobile).toBe('5550182736');
    });
  });

  describe('isPlausiblePhoneNumber', () => {
    it('should reject too short or too long digits', () => {
      expect(isPlausiblePhoneNumber('123456')).toBe(false);
      expect(isPlausiblePhoneNumber('1234567890123456')).toBe(false);
      expect(isPlausiblePhoneNumber('1234567')).toBe(true); // 7 digits is min
    });

    it('should reject 8-digit or 14-digit date/timestamp patterns', () => {
      expect(isPlausiblePhoneNumber('20260702')).toBe(false); // YYYYMMDD
      expect(isPlausiblePhoneNumber('03072026')).toBe(false); // DDMMYYYY
      expect(isPlausiblePhoneNumber('20260705103000')).toBe(false); // YYYYMMDDHHMMSS
      expect(isPlausiblePhoneNumber('9820012345')).toBe(true); // normal 10 digits
    });
  });

  describe('splitCellValue', () => {
    it('should split on commas, semicolons, slashes, and newlines', () => {
      expect(splitCellValue('a,b;c/d\ne')).toEqual(['a', 'b', 'c', 'd', 'e']);
      expect(splitCellValue('  hello  ;  world  ')).toEqual(['hello', 'world']);
      expect(splitCellValue(null)).toEqual([]);
    });
  });

  describe('classifyHeaders', () => {
    it('should classify headers correctly', () => {
      const headers = ['Full Name', 'Owner', 'Date Created', 'Primary Email', 'Alt Phone', 'Unclassified'];
      const mapping = classifyHeaders(headers);
      expect(mapping.ownerColumns).toContain('Owner');
      expect(mapping.dateColumns).toContain('Date Created');
      expect(mapping.primaryEmailColumns).toContain('Primary Email');
      expect(mapping.altPhoneColumns).toContain('Alt Phone');
    });
  });
});

describe('Business Rules Post-Processing Layer', () => {
  const defaultHeaders = ['name', 'email', 'phone', 'company', 'city', 'state', 'country', 'lead_owner', 'crm_status', 'crm_note', 'data_source', 'possession_time', 'description'];

  it('should successfully map valid AI records matching the 15 spec fields', () => {
    const aiRecords: AiCrmRecord[] = [
      {
        created_at: '2026-07-01T10:30:00Z',
        name: 'John Doe',
        email: 'john@example.com',
        country_code: '1',
        mobile_without_country_code: '5550182736',
        company: 'Acme Corp',
        city: 'New York',
        state: 'NY',
        country: 'USA',
        lead_owner: 'Campaign A',
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: 'UTM: facebook',
        data_source: 'leads_on_demand',
        possession_time: '2026-07-01',
        description: 'Test Lead',
        _skip: false,
        _skipReason: null,
      },
    ];

    const originalRows = [{ name: 'John Doe', email: 'john@example.com' }];

    const result = applyBusinessRules(aiRecords, originalRows, defaultHeaders);

    expect(result.imported.length).toBe(1);
    expect(result.skipped.length).toBe(0);
    expect(result.imported[0].name).toBe('John Doe');
    expect(result.imported[0].email).toBe('john@example.com');
  });

  it('should NOT skip records lacking names, and apply fallbacks', () => {
    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: '', // missing name
        email: '',
        country_code: null,
        mobile_without_country_code: '9000011122',
        company: 'Kapoor Enterprises',
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: null,
        data_source: null,
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const originalRows = [{ contact_no: '9000011122', company: 'Kapoor Enterprises' }];

    const result = applyBusinessRules(aiRecords, originalRows, ['contact_no', 'company']);

    expect(result.imported.length).toBe(1); // should import successfully
    expect(result.skipped.length).toBe(0);
    expect(result.imported[0].name).toBe(''); // empty name, no fallback placeholder
  });

  it('should extract secondary emails and phones into crm_note with distinct labels', () => {
    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'Neha Kapoor',
        email: 'neha.kapoor@gmail.com',
        country_code: null,
        mobile_without_country_code: null,
        company: null,
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: null,
        data_source: null,
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const originalRows = [{ 
      name: 'Neha Kapoor', 
      email_address: 'neha.kapoor@gmail.com; neha.kapoor.alt@outlook.com' // alt email
    }];

    const result = applyBusinessRules(aiRecords, originalRows, ['name', 'email_address']);

    expect(result.imported.length).toBe(1);
    expect(result.imported[0].email).toBe('neha.kapoor@gmail.com');
    expect(result.imported[0].crm_note).toContain('Alt email: neha.kapoor.alt@outlook.com');
  });

  it('should prioritize columns correctly and prevent low priority columns from superseding high priority ones', () => {
    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'Neha Kapoor',
        email: '',
        country_code: null,
        mobile_without_country_code: null,
        company: null,
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: null,
        data_source: null,
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const originalRows = [{
      alt_email: 'neha.kapoor.alt@outlook.com', // low priority
      email: 'neha.k@yahoo.com' // high priority
    }];

    const result = applyBusinessRules(aiRecords, originalRows, ['alt_email', 'email']);

    expect(result.imported.length).toBe(1);
    expect(result.imported[0].email).toBe('neha.k@yahoo.com'); // high priority first
    expect(result.imported[0].crm_note).toContain('Alt email: neha.kapoor.alt@outlook.com'); // low priority in note
  });
});

describe('Lead Parser Regression Tests', () => {
  it('Amit Verma Regression: date fragments are not mobile, owner is excluded', () => {
    const headers = ['Full Name', 'Owner', 'Date', 'Mobile', 'Remarks'];
    const originalRows = [
      {
        'Full Name': 'Amit Verma',
        'Owner': 'priya@groweasy.ai',
        'Date': '07/01/2026',
        'Mobile': '+91 9820012345',
        'Remarks': 'Interested in 2BHK, Dec 2026',
      },
    ];

    // Mock AI response mapping
    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'Amit Verma',
        email: 'priya@groweasy.ai', // LLM error: grabbed owner email
        country_code: null,
        mobile_without_country_code: '07', // LLM error: grabbed date fragment
        company: null,
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: 'Alt email: priya@groweasy.ai | Alt phone: 07 | Remarks: Interested in 2BHK, Dec 2026',
        data_source: null,
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const result = applyBusinessRules(aiRecords, originalRows, headers);

    expect(result.imported.length).toBe(1);
    const record = result.imported[0];

    // Assert owner mapping
    expect(record.lead_owner).toBe('priya@groweasy.ai');

    // Assert lead email is blank (not the owner's email)
    expect(record.email).toBe('');

    // Assert mobile is correct and not '07'
    expect(record.country_code).toBe('+91');
    expect(record.mobile_without_country_code).toBe('9820012345');

    // Assert CRM note does not contain owner email or date fragments
    expect(record.crm_note).not.toContain('priya@groweasy.ai');
    expect(record.crm_note).not.toContain('Alt phone: 07');
    expect(record.crm_note).toContain('Interested in 2BHK, Dec 2026');
  });

  it('Neha Kapoor Regression: date 20260702 is not mobile, owner is excluded', () => {
    const headers = ['Name', 'Owner', 'created_at', 'Phone'];
    const originalRows = [
      {
        Name: 'Neha Kapoor',
        Owner: 'rahul@groweasy.ai',
        created_at: '2026-07-02',
        Phone: '9000011122',
      },
    ];

    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'Neha Kapoor',
        email: 'rahul@groweasy.ai',
        country_code: null,
        mobile_without_country_code: '20260702',
        company: null,
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: 'Alt email: rahul@groweasy.ai',
        data_source: null,
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const result = applyBusinessRules(aiRecords, originalRows, headers);

    expect(result.imported.length).toBe(1);
    const record = result.imported[0];

    expect(record.lead_owner).toBe('rahul@groweasy.ai');
    expect(record.email).toBe('');
    expect(record.country_code).toBe('+91');
    expect(record.mobile_without_country_code).toBe('9000011122');
    expect(record.crm_note).not.toContain('rahul@groweasy.ai');
    expect(record.crm_note).not.toContain('20260702');
  });

  it('Kapoor Enterprises Regression: name is fallback when missing, date 32026 is ignored', () => {
    const headers = ['Company', 'Lead Owner', 'created_at', 'mobile'];
    const originalRows = [
      {
        Company: 'Kapoor Enterprises',
        'Lead Owner': 'priya@groweasy.ai',
        created_at: '03-2026',
        mobile: '9000011122',
      },
    ];

    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'priya',
        email: 'priya@groweasy.ai',
        country_code: null,
        mobile_without_country_code: '32026',
        company: 'Kapoor Enterprises',
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: null,
        data_source: null,
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const result = applyBusinessRules(aiRecords, originalRows, headers);

    expect(result.imported.length).toBe(1);
    const record = result.imported[0];

    expect(record.lead_owner).toBe('priya@groweasy.ai');
    expect(record.email).toBe('');
    expect(record.mobile_without_country_code).toBe('9000011122');
    expect(record.company).toBe('Kapoor Enterprises');
    expect(record.name).toBe(''); // empty name, no fallback placeholder
  });

  it('Ramesh Iyer Regression: real phone number extracted from crm_note, owner email excluded', () => {
    const headers = ['Name', 'Owner', 'Date', 'crm_note'];
    const originalRows = [
      {
        Name: 'Ramesh Iyer',
        Owner: 'priya@groweasy.ai',
        Date: '03-07-2026',
        crm_note: 'Alt email: priya@groweasy.ai | Alt phone: 08041234567',
      },
    ];

    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'Ramesh Iyer',
        email: 'priya@groweasy.ai',
        country_code: null,
        mobile_without_country_code: '03072026',
        company: null,
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: 'Alt email: priya@groweasy.ai | Alt phone: 03072026',
        data_source: null,
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const result = applyBusinessRules(aiRecords, originalRows, headers);

    expect(result.imported.length).toBe(1);
    const record = result.imported[0];

    expect(record.lead_owner).toBe('priya@groweasy.ai');
    expect(record.email).toBe('');
    expect(record.mobile_without_country_code).toBe('8041234567');
    expect(record.country_code).toBe('+91');
    expect(record.crm_note).not.toContain('priya@groweasy.ai');
    expect(record.crm_note).not.toContain('03072026');
  });

  it('Vikram Rao Regression: timestamp 20260705103000 is not mobile', () => {
    const headers = ['Name', 'Phone', 'Date Created'];
    const originalRows = [
      {
        Name: 'Vikram Rao',
        Phone: '9820098200',
        'Date Created': '2026-07-05 10:30:00',
      },
    ];

    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'Vikram Rao',
        email: null,
        country_code: null,
        mobile_without_country_code: '20260705103000',
        company: null,
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: null,
        data_source: null,
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const result = applyBusinessRules(aiRecords, originalRows, headers);

    expect(result.imported.length).toBe(1);
    const record = result.imported[0];

    expect(record.mobile_without_country_code).toBe('9820098200');
  });

  it('Intra-cell splitting regression: splits multi-value email and phone cell', () => {
    const headers = ['Name', 'Emails', 'Phones'];
    const originalRows = [
      {
        Name: 'Vikram Rao',
        Emails: 'vikram.rao@site.co.in; vikram.alt@gmail.com',
        Phones: '+91 9820098200, +91 9000090000',
      },
    ];

    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'Vikram Rao',
        email: '',
        country_code: null,
        mobile_without_country_code: '',
        company: null,
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'GOOD_LEAD_FOLLOW_UP',
        crm_note: null,
        data_source: null,
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const result = applyBusinessRules(aiRecords, originalRows, headers);

    expect(result.imported.length).toBe(1);
    const record = result.imported[0];

    expect(record.email).toBe('vikram.rao@site.co.in');
    expect(record.crm_note).toContain('Alt email: vikram.alt@gmail.com');
    expect(record.mobile_without_country_code).toBe('9820098200');
    expect(record.crm_note).toContain('9000090000');
  });
});

