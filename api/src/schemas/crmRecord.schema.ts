import { z } from 'zod';

export const CRM_STATUSES = [
  'GOOD_LEAD_FOLLOW_UP',
  'DID_NOT_CONNECT',
  'BAD_LEAD',
  'SALE_DONE'
] as const;

export const DATA_SOURCES = [
  'leads_on_demand',
  'meridian_tower',
  'eden_park',
  'varah_swamy',
  'sarjapur_plots'
] as const;

export type CrmStatus = typeof CRM_STATUSES[number];
export type DataSource = typeof DATA_SOURCES[number];

// The core CRM schema matching the 15 spec fields
export const crmRecordSchema = z.object({
  created_at: z.string().nullable().or(z.literal('')),
  name: z.string().trim().nullable().or(z.literal('')),
  email: z.string().trim().email('Invalid email format').nullable().or(z.literal('')),
  country_code: z.string().trim().nullable().or(z.literal('')),
  mobile_without_country_code: z.string().trim().regex(/^\d*$/, 'Mobile must contain digits only').nullable().or(z.literal('')),
  company: z.string().trim().nullable().or(z.literal('')),
  city: z.string().trim().nullable().or(z.literal('')),
  state: z.string().trim().nullable().or(z.literal('')),
  country: z.string().trim().nullable().or(z.literal('')),
  lead_owner: z.string().trim().nullable().or(z.literal('')),
  crm_status: z.enum(CRM_STATUSES).nullable().or(z.literal('')),
  crm_note: z.string().nullable().or(z.literal('')),
  data_source: z.enum(DATA_SOURCES).nullable().or(z.literal('')),
  possession_time: z.string().nullable().or(z.literal('')),
  description: z.string().nullable().or(z.literal('')),
});

export type CrmRecord = z.infer<typeof crmRecordSchema>;

// Input payload schema for /api/import
export const importRequestSchema = z.object({
  headers: z.array(z.string()).min(1, 'At least one header is required'),
  rows: z.array(z.record(z.string(), z.any())).min(1, 'At least one row is required'),
});

export type ImportRequest = z.infer<typeof importRequestSchema>;

// AI output structure schema (returned by LLM per row before deterministic post-processing)
export const aiCrmRecordSchema = z.object({
  created_at: z.string().nullable().default(null),
  name: z.string().nullable().default(null),
  email: z.string().nullable().default(null),
  country_code: z.string().nullable().default(null),
  mobile_without_country_code: z.string().nullable().default(null),
  company: z.string().nullable().default(null),
  city: z.string().nullable().default(null),
  state: z.string().nullable().default(null),
  country: z.string().nullable().default(null),
  lead_owner: z.string().nullable().default(null),
  crm_status: z.string().nullable().default(null),
  crm_note: z.string().nullable().default(null),
  data_source: z.string().nullable().default(null),
  possession_time: z.string().nullable().default(null),
  description: z.string().nullable().default(null),
  _skip: z.boolean().default(false),
  _skipReason: z.string().nullable().default(null),
});

export type AiCrmRecord = z.infer<typeof aiCrmRecordSchema>;
