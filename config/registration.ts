/** The fixed choices on the registration form. The server accepts nothing else. */
export const BUSINESS_TYPES = [
  'Sole Proprietorship', 'Partnership', 'Private Limited (Pvt Ltd)', 'Home-based / Online Business', 'Other',
] as const;

export const PAYMENT_METHODS = ['Cash', 'LankaQR', 'Visa / Mastercard', 'Bank Transfer', 'Koko / Mintpay'] as const;

export const DESCRIPTION_MAX = 280;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const PASSWORD_MIN = 8;
