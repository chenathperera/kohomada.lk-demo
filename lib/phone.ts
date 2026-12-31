const LANDLINE_AREAS = new Set([
  '11', '21', '23', '24', '25', '26', '27', '31', '32', '33', '34', '35', '36', '37', '38',
  '41', '45', '47', '51', '52', '54', '55', '57', '63', '65', '66', '67', '81', '91',
]);

/** Returns a Sri Lankan number as +94XXXXXXXXX, or null when it is not a valid one. */
export function normalizePhone(input: string): string | null {
  const compact = input.trim().replace(/[\s().-]/g, '');
  const match = /^(?:\+94|0094|94|0)(\d{9})$/.exec(compact);
  if (!match) return null;
  const national = match[1];
  const valid = /^7[0-8]/.test(national) || LANDLINE_AREAS.has(national.slice(0, 2));
  return valid ? `+94${national}` : null;
}

/** "+94771234567" becomes "077 123 4567". */
export function formatPhone(e164: string): string {
  const national = `0${e164.replace(/^\+94/, '')}`;
  return `${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
}

/** Only mobile numbers can be on WhatsApp. */
export const isMobile = (e164: string) => /^\+947\d{8}$/.test(e164);
