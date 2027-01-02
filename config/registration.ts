/** The fixed choices on the registration form. The server accepts nothing else. */
export const BUSINESS_TYPES = [
  'Sole Proprietorship', 'Partnership', 'Private Limited (Pvt Ltd)', 'Home-based / Online Business', 'Other',
] as const;

export const PAYMENT_METHODS = ['Cash', 'LankaQR', 'Visa / Mastercard', 'Bank Transfer', 'Koko / Mintpay'] as const;

export const HEALTH_PROVIDER_TYPES = [
  'Doctor / Medical Practitioner',
  'Medical Clinic / Hospital / Lab',
] as const;

export const DOCTOR_SPECIALTIES = [
  'General Physician',
  'Cardiology (Heart)',
  'Dermatology (Skin)',
  'Pediatrics (Child Care)',
  'ENT (Ear, Nose, Throat)',
  'Dental & Oral',
  'Eye Care',
  'Orthopedic (Bone & Joint)',
] as const;

export const DESCRIPTION_MAX = 280;
/** The short service names an owner can put on the business card. */
export const SERVICES_MAX = 6;
export const SERVICE_NAME_MAX = 30;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const PASSWORD_MIN = 8;
