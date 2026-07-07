export interface CrmRecord {
  created_at: string;
  name: string;
  email: string | null;
  country_code: string | null;
  mobile_without_country_code: string | null;
  company: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  lead_owner: string | null;
  crm_status: 'GOOD_LEAD_FOLLOW_UP' | 'DID_NOT_CONNECT' | 'BAD_LEAD' | 'SALE_DONE' | '';
  crm_note: string | null;
  data_source: 'leads_on_demand' | 'meridian_tower' | 'eden_park' | 'varah_swamy' | 'sarjapur_plots' | '';
  possession_time: string | null;
  description: string | null;
}

export interface SkippedRecord {
  originalRow: Record<string, any>;
  reason: string;
}

export interface BatchStats {
  total: number;
  succeeded: number;
  failed: number;
  retried: number;
}

export interface ImportResponse {
  imported: CrmRecord[];
  skipped: SkippedRecord[];
  totalImported: number;
  totalSkipped: number;
  batches: BatchStats;
}
