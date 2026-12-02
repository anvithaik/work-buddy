// User roles in PaniKoottu.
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

// Service request lifecycle (approved in plan):
// pending → accepted | rejected → in_progress → completed; cancelled while pending.
export const REQUEST_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'in_progress',
  'completed',
  'cancelled',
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

// Kerala PIN codes are 6 digits starting with 67, 68 or 69.
export const KERALA_PINCODE_REGEX = /^6[7-9]\d{4}$/;
