import { describe, it, expect } from 'vitest';
import { applyBusinessRules } from './businessRules';
import { AiCrmRecord } from '../schemas/crmRecord.schema';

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
    expect(result.imported[0].country_code).toBe('1');
    expect(result.imported[0].mobile_without_country_code).toBe('5550182736');
    expect(result.imported[0].crm_status).toBe('GOOD_LEAD_FOLLOW_UP');
    expect(result.imported[0].data_source).toBe('leads_on_demand');
  });

  it('should skip records marked skip by AI', () => {
    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: null,
        email: null,
        country_code: null,
        mobile_without_country_code: null,
        company: null,
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: null,
        crm_note: null,
        data_source: null,
        possession_time: null,
        description: null,
        _skip: true,
        _skipReason: 'Missing name and contact details',
      },
    ];

    const originalRows = [{ some: 'garbage data' }];

    const result = applyBusinessRules(aiRecords, originalRows);

    expect(result.imported.length).toBe(0);
    expect(result.skipped.length).toBe(1);
    expect(result.skipped[0].reason).toBe('Missing name and contact details');
  });

  it('should blank out invalid enum values', () => {
    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'Alice Cooper',
        email: 'alice@cooper.com',
        country_code: null,
        mobile_without_country_code: '1234567890',
        company: null,
        city: null,
        state: null,
        country: null,
        lead_owner: null,
        crm_status: 'SuperActive' as any, // invalid enum
        crm_note: null,
        data_source: 'Google Ads' as any,   // invalid enum (not in the 5 allowed)
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const originalRows = [{ name: 'Alice Cooper', email: 'alice@cooper.com' }];

    const result = applyBusinessRules(aiRecords, originalRows);

    expect(result.imported.length).toBe(1);
    expect(result.imported[0].crm_status).toBe(''); // blank when invalid/unsure
    expect(result.imported[0].data_source).toBe(''); // blank when invalid/unsure
  });

  it('should skip rows lacking both email and mobile', () => {
    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'No Contact Info User',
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
        data_source: 'leads_on_demand',
        possession_time: null,
        description: null,
        _skip: false,
        _skipReason: null,
      },
    ];

    const originalRows = [{ name: 'No Contact Info User' }];

    const result = applyBusinessRules(aiRecords, originalRows);

    expect(result.imported.length).toBe(0);
    expect(result.skipped.length).toBe(1);
    expect(result.skipped[0].reason).toContain('Both email and mobile number are missing');
  });

  it('should NOT deduplicate duplicate rows (import all valid records)', () => {
    const aiRecords: AiCrmRecord[] = [
      {
        created_at: null,
        name: 'John Doe',
        email: 'john@example.com',
        country_code: '1',
        mobile_without_country_code: '5550182736',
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
      {
        created_at: null,
        name: 'John Doe Duplicate',
        email: 'john@example.com', // same email
        country_code: '1',
        mobile_without_country_code: '5550182736', // same phone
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

    const originalRows = [
      { name: 'John Doe', email: 'john@example.com' },
      { name: 'John Doe Duplicate', email: 'john@example.com' },
    ];

    const result = applyBusinessRules(aiRecords, originalRows);

    expect(result.imported.length).toBe(2); // both must be imported
    expect(result.skipped.length).toBe(0);
  });
});
