// User roles in Work Buddy.
export const ROLES = ['customer', 'worker', 'admin'] as const;
export type Role = (typeof ROLES)[number];

// Account status — admin can suspend an account.
export const ACCOUNT_STATUSES = ['active', 'suspended'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

// Worker verification — new workers stay hidden until an admin approves.
export const VERIFICATION_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

// Worker's live availability toggle.
export const AVAILABILITY_STATUSES = ['available', 'busy', 'offline'] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

// Service request lifecycle (Phase 5, your decisions):
//   pending → accepted → in_progress → completed
//   pending → rejected (worker) | cancelled (customer) | expired (date passed, automatic)
//   accepted → cancelled (customer or worker, with a reason)
// The exact rules are in REQUEST_TRANSITIONS (schemas/request.schema.ts).
export const REQUEST_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'in_progress',
  'completed',
  'cancelled',
  'expired',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

// The 14 districts of Kerala (English + Malayalam labels).
export const KERALA_DISTRICTS = [
  { value: 'thiruvananthapuram', en: 'Thiruvananthapuram', ml: 'തിരുവനന്തപുരം' },
  { value: 'kollam', en: 'Kollam', ml: 'കൊല്ലം' },
  { value: 'pathanamthitta', en: 'Pathanamthitta', ml: 'പത്തനംതിട്ട' },
  { value: 'alappuzha', en: 'Alappuzha', ml: 'ആലപ്പുഴ' },
  { value: 'kottayam', en: 'Kottayam', ml: 'കോട്ടയം' },
  { value: 'idukki', en: 'Idukki', ml: 'ഇടുക്കി' },
  { value: 'ernakulam', en: 'Ernakulam', ml: 'എറണാകുളം' },
  { value: 'thrissur', en: 'Thrissur', ml: 'തൃശ്ശൂർ' },
  { value: 'palakkad', en: 'Palakkad', ml: 'പാലക്കാട്' },
  { value: 'malappuram', en: 'Malappuram', ml: 'മലപ്പുറം' },
  { value: 'kozhikode', en: 'Kozhikode', ml: 'കോഴിക്കോട്' },
  { value: 'wayanad', en: 'Wayanad', ml: 'വയനാട്' },
  { value: 'kannur', en: 'Kannur', ml: 'കണ്ണൂർ' },
  { value: 'kasaragod', en: 'Kasaragod', ml: 'കാസർഗോഡ്' },
] as const;
export type District = (typeof KERALA_DISTRICTS)[number]['value'];

// The special "Other" category: a worker who picks it must type their service name.
export const OTHER_CATEGORY_SLUG = 'other';

// Kerala PIN codes are 6 digits starting with 67, 68 or 69.
export const KERALA_PINCODE_REGEX = /^6[7-9]\d{4}$/;

// Machine-readable error codes the API sends in error responses (body.code).
// The frontend checks the CODE, never the English message text.
export const API_ERROR_CODES = {
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  REGISTRATION_REQUIRED: 'REGISTRATION_REQUIRED',
  ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED',
  // Phase 8 — AI Assistant
  AI_UNAVAILABLE: 'AI_UNAVAILABLE', // Gemini is down / busy → "try again"
  AI_RATE_LIMIT: 'AI_RATE_LIMIT', // too many messages in a minute
  AI_CHAT_FULL: 'AI_CHAT_FULL', // this chat reached its message limit → start a new one
} as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES];

// UI languages (English + Malayalam toggle).
export const LOCALES = ['en', 'ml'] as const;
export type Locale = (typeof LOCALES)[number];
