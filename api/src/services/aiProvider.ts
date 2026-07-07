import { GoogleGenAI } from '@google/genai';
import { AiCrmRecord, aiCrmRecordSchema } from '../schemas/crmRecord.schema';
import { env } from '../config/env';

export interface AIProvider {
  extractBatch(headers: string[], rows: Record<string, any>[]): Promise<AiCrmRecord[]>;
}

const SYSTEM_PROMPT = `
You are a CRM Data Integration Specialist. Your task is to intelligently parse and map a batch of raw records with arbitrary columns to a structured CRM schema containing exactly 15 target fields.

Target CRM Schema Fields:
- created_at: Date of lead creation (preferably ISO format YYYY-MM-DDTHH:mm:ssZ). If missing, leave null.
- name: Full name of the contact. If split into first/last names, combine them.
- email: A valid email address. Extract only the valid email string.
- country_code: Extract only the country dialing code digits (e.g., "1" or "91") if present, otherwise leave null. Do not include "+" or spaces.
- mobile_without_country_code: Cleaned mobile number containing digits only, with the country dialing code removed. For example:
  * "+1 (555) 019-2834" -> country_code = "1", mobile_without_country_code = "5550192834"
  * "+91 98765 43210" -> country_code = "91", mobile_without_country_code = "9876543210"
  * "15550182736" -> country_code = "1", mobile_without_country_code = "5550182736"
  If no country code is detected, put the whole cleaned number in mobile_without_country_code and leave country_code null.
- company: Company name of the lead if present.
- city: City.
- state: State.
- country: Country.
- lead_owner: Owner or creator of the lead campaign.
- crm_status: Must be strictly one of: "GOOD_LEAD_FOLLOW_UP", "DID_NOT_CONNECT", "BAD_LEAD", "SALE_DONE". Map similar inputs (e.g., "lead", "contact", "followup" -> "GOOD_LEAD_FOLLOW_UP"; "no answer", "busy", "disconnected" -> "DID_NOT_CONNECT"; "invalid", "junk", "bad" -> "BAD_LEAD"; "won", "sale done", "closed" -> "SALE_DONE"). If not found or unsure, leave null.
- crm_note: Consolidate any important columns that do not map to other fields (e.g., "AdGroup: Search | UTM_Medium: email").
- data_source: Must be strictly one of: "leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots". If the input value does not confidently match one of these five, you MUST leave it null/blank. Do not invent a new value.
- possession_time: possession or campaign run time if present.
- description: Brief description of the lead.

Crucial Business Rules to evaluate:
- Set "_skip" to true and "_skipReason" ONLY if the row lacks BOTH email AND mobile number.

Output Format:
You MUST return a JSON array containing exactly one object for each input row in the same order. Do NOT include any markdown code blocks, explanations, or wrapper text. The response must be pure, valid JSON matching the following Zod schema for each item:
{
  "created_at": string | null,
  "name": string | null,
  "email": string | null,
  "country_code": string | null,
  "mobile_without_country_code": string | null,
  "company": string | null,
  "city": string | null,
  "state": string | null,
  "country": string | null,
  "lead_owner": string | null,
  "crm_status": "GOOD_LEAD_FOLLOW_UP" | "DID_NOT_CONNECT" | "BAD_LEAD" | "SALE_DONE" | null,
  "crm_note": string | null,
  "data_source": "leads_on_demand" | "meridian_tower" | "eden_park" | "varah_swamy" | "sarjapur_plots" | null,
  "possession_time": string | null,
  "description": string | null,
  "_skip": boolean,
  "_skipReason": string | null
}
`;

export class GeminiProvider implements AIProvider {
  private ai: GoogleGenAI;

  constructor() {
    if (!env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not defined in the environment.');
    }
    this.ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }

  async extractBatch(headers: string[], rows: Record<string, any>[]): Promise<AiCrmRecord[]> {
    try {
      const prompt = `
Original Headers: ${JSON.stringify(headers)}
Batch Rows to Map:
${JSON.stringify(rows, null, 2)}
`;

      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          temperature: 0.1,
        }
      });

      const text = response.text;
      if (!text) {
        throw new Error('Empty response from Gemini API');
      }

      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        throw new Error('Gemini API did not return an array');
      }

      return parsed.map((item: any) => aiCrmRecordSchema.parse(item));
    } catch (error) {
      console.error('Gemini Provider Error:', error);
      throw error;
    }
  }
}

export class MockProvider implements AIProvider {
  async extractBatch(headers: string[], rows: Record<string, any>[]): Promise<AiCrmRecord[]> {
    return rows.map((row) => {
      let name: string | null = null;
      let email: string | null = null;
      let phoneRaw: string | null = null;
      let countryCode: string | null = null;
      let mobileCleaned: string | null = null;
      
      let crmStatus: string | null = null;
      let dataSource: string | null = null;
      let company: string | null = null;
      let city: string | null = null;
      let state: string | null = null;
      let country: string | null = null;
      let leadOwner: string | null = null;
      let possessionTime: string | null = null;
      let description: string | null = null;
      let createdAt: string | null = null;
      const notes: string[] = [];

      const rowKeys = Object.keys(row);
      
      // Heuristic Name Mapping
      const firstNameKey = rowKeys.find(k => /first\s*name|given\s*name/i.test(k));
      const lastNameKey = rowKeys.find(k => /last\s*name|sur\s*name|family\s*name/i.test(k));
      const fullNameKey = rowKeys.find(k => /full\s*name|^name$/i.test(k));

      if (fullNameKey && row[fullNameKey]) {
        name = String(row[fullNameKey]).trim();
      } else if (firstNameKey && row[firstNameKey]) {
        const first = String(row[firstNameKey]).trim();
        const last = lastNameKey && row[lastNameKey] ? String(row[lastNameKey]).trim() : '';
        name = `${first} ${last}`.trim();
      }

      // Heuristic Email Mapping
      const emailKey = rowKeys.find(k => /email|mail|e-mail/i.test(k));
      if (emailKey && row[emailKey]) {
        email = String(row[emailKey]).trim();
      }

      // Heuristic Phone Mapping (Detecting country code and remaining number)
      const phoneKey = rowKeys.find(k => /phone|mobile|cell|tel|contact/i.test(k));
      if (phoneKey && row[phoneKey]) {
        phoneRaw = String(row[phoneKey]).trim();
        const digits = phoneRaw.replace(/\D/g, '');
        
        if (digits.length === 11 && digits.startsWith('1')) {
          countryCode = '1';
          mobileCleaned = digits.slice(1);
        } else if (digits.length === 12 && digits.startsWith('91')) {
          countryCode = '91';
          mobileCleaned = digits.slice(2);
        } else if (phoneRaw.startsWith('+')) {
          // If starting with "+", try to pull prefix digits
          const plusMatch = phoneRaw.match(/^\+(\d{1,3})/);
          if (plusMatch) {
            countryCode = plusMatch[1];
            mobileCleaned = digits.slice(countryCode.length);
          } else {
            mobileCleaned = digits;
          }
        } else {
          mobileCleaned = digits;
        }
      }

      // Heuristic Status Mapping (Strict enums: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE)
      const statusKey = rowKeys.find(k => /status|stage|lead_status/i.test(k));
      if (statusKey && row[statusKey]) {
        const val = String(row[statusKey]).trim().toLowerCase();
        if (val.includes('won') || val.includes('sale') || val.includes('active') || val.includes('done')) {
          crmStatus = 'SALE_DONE';
        } else if (val.includes('bad') || val.includes('junk') || val.includes('invalid') || val.includes('fake')) {
          crmStatus = 'BAD_LEAD';
        } else if (val.includes('busy') || val.includes('no answer') || val.includes('disconnected') || val.includes('not connect')) {
          crmStatus = 'DID_NOT_CONNECT';
        } else {
          crmStatus = 'GOOD_LEAD_FOLLOW_UP';
        }
      } else {
        crmStatus = 'GOOD_LEAD_FOLLOW_UP'; // default fallback
      }

      // Heuristic Source Mapping (Strict: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots)
      // Per spec: if it does NOT match, leave blank!
      const sourceKey = rowKeys.find(k => /source|origin|campaign/i.test(k));
      if (sourceKey && row[sourceKey]) {
        const val = String(row[sourceKey]).trim().toLowerCase().replace(/[^a-z0-0_]/g, '');
        if (val.includes('leadsondemand') || val.includes('leads_on_demand')) {
          dataSource = 'leads_on_demand';
        } else if (val.includes('meridiantower') || val.includes('meridian_tower')) {
          dataSource = 'meridian_tower';
        } else if (val.includes('edenpark') || val.includes('eden_park')) {
          dataSource = 'eden_park';
        } else if (val.includes('varahswamy') || val.includes('varah_swamy')) {
          dataSource = 'varah_swamy';
        } else if (val.includes('sarjapurplots') || val.includes('sarjapur_plots')) {
          dataSource = 'sarjapur_plots';
        } else {
          dataSource = null; // Do not invent values like "Google Ads"
        }
      }

      // Other fields mapping
      const companyKey = rowKeys.find(k => /company|firm|org/i.test(k));
      if (companyKey && row[companyKey]) company = String(row[companyKey]).trim();

      const cityKey = rowKeys.find(k => /city/i.test(k));
      if (cityKey && row[cityKey]) city = String(row[cityKey]).trim();

      const stateKey = rowKeys.find(k => /state|province/i.test(k));
      if (stateKey && row[stateKey]) state = String(row[stateKey]).trim();

      const countryKey = rowKeys.find(k => /country/i.test(k));
      if (countryKey && row[countryKey]) country = String(row[countryKey]).trim();

      const leadOwnerKey = rowKeys.find(k => /owner|creator/i.test(k));
      if (leadOwnerKey && row[leadOwnerKey]) leadOwner = String(row[leadOwnerKey]).trim();

      const possessionTimeKey = rowKeys.find(k => /possession|conversion|run/i.test(k));
      if (possessionTimeKey && row[possessionTimeKey]) possessionTime = String(row[possessionTimeKey]).trim();

      const descriptionKey = rowKeys.find(k => /description|desc/i.test(k));
      if (descriptionKey && row[descriptionKey]) description = String(row[descriptionKey]).trim();

      const dateKey = rowKeys.find(k => /date|time|created/i.test(k));
      if (dateKey && row[dateKey]) {
        const d = new Date(row[dateKey]);
        if (!isNaN(d.getTime())) {
          createdAt = d.toISOString();
        }
      }

      // Notes mapping for unused columns
      rowKeys.forEach((key) => {
        if (
          key !== firstNameKey &&
          key !== lastNameKey &&
          key !== fullNameKey &&
          key !== emailKey &&
          key !== phoneKey &&
          key !== statusKey &&
          key !== sourceKey &&
          key !== companyKey &&
          key !== cityKey &&
          key !== stateKey &&
          key !== countryKey &&
          key !== leadOwnerKey &&
          key !== possessionTimeKey &&
          key !== descriptionKey &&
          key !== dateKey
        ) {
          if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
            notes.push(`${key}: ${row[key]}`);
          }
        }
      });

      if (!name && email) {
        name = email.split('@')[0];
      }

      const hasEmail = !!email;
      const hasPhone = !!mobileCleaned;
      const skip = !hasEmail && !hasPhone; // Skip strictly if missing both email and mobile
      const skipReason = skip ? 'Missing both email and mobile' : null;

      return {
        created_at: createdAt || new Date().toISOString(),
        name: name || '',
        email: email || '',
        country_code: countryCode || '',
        mobile_without_country_code: mobileCleaned || '',
        company: company || '',
        city: city || '',
        state: state || '',
        country: country || '',
        lead_owner: leadOwner || '',
        crm_status: crmStatus,
        crm_note: notes.join(' | '),
        data_source: dataSource,
        possession_time: possessionTime || '',
        description: description || '',
        _skip: skip,
        _skipReason: skipReason,
      };
    });
  }
}

export function getAIProvider(): AIProvider {
  const provider = env.AI_PROVIDER.toLowerCase();
  if (provider === 'gemini') {
    return new GeminiProvider();
  }
  return new MockProvider();
}
