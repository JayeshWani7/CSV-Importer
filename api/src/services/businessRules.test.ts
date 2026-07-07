import { describe, it, expect } from 'vitest';
import { applyBusinessRules, parseDateString, parsePhoneNumber } from './businessRules';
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
});

describe('Business Rules Post-Processing Layer', () => {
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

    const result = applyBusinessRules(aiRecords, originalRows);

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

    const result = applyBusinessRules(aiRecords, originalRows);

    expect(result.imported.length).toBe(1); // should import successfully
    expect(result.skipped.length).toBe(0);
    expect(result.imported[0].name).toBe('Contact 9000011122'); // fallback name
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

    const result = applyBusinessRules(aiRecords, originalRows);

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

    const result = applyBusinessRules(aiRecords, originalRows);

    expect(result.imported.length).toBe(1);
    expect(result.imported[0].email).toBe('neha.k@yahoo.com'); // high priority first
    expect(result.imported[0].crm_note).toContain('Alt email: neha.kapoor.alt@outlook.com'); // low priority in note
  });
});
