import { z } from 'zod';
import { REGISTRATION_CATEGORIES } from '@/config/categories';
import { DISTRICT_OF } from '@/config/locations';
import { BUSINESS_TYPES, DESCRIPTION_MAX, PASSWORD_MIN, PAYMENT_METHODS } from '@/config/registration';
import { DAYS } from './hours';
import { normalizePhone } from './phone';

const text = (min: number, max: number) =>
  z.string().max(1000).transform(value => value.replace(/\s+/g, ' ').trim()).pipe(z.string().min(min).max(max));

/** Empty or missing answers to optional questions are stored as null. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(value => (typeof value === 'string' && !value.trim()) || value === undefined ? null : value, schema.nullable());

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const hours = z.strictObject({
  days: z.array(z.enum(DAYS)).min(1).max(7).transform(days => DAYS.filter(day => days.includes(day))),
  open24: z.boolean(),
  opens: time.nullable(),
  closes: time.nullable(),
}).refine(value => value.open24 || (value.opens && value.closes && value.opens !== value.closes), 'Choose opening and closing times.')
  .transform(value => value.open24 ? { ...value, opens: null, closes: null } : value);

const website = z.string().trim().max(200)
  .transform(value => /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`)
  .pipe(z.url({ protocol: /^https?$/, hostname: z.regexes.domain }))
  // "https://instagram.com@example.com" looks like Instagram but opens example.com.
  .refine(value => !new URL(value).username, 'Enter the address without a user name.');

const COMMON_PASSWORDS = new Set(['password', 'password1', 'password123', '12345678', '123456789', '1234567890', '87654321', 'qwertyui', 'qwerty123', 'iloveyou', 'srilanka', 'kohomada', 'abcd1234', 'admin123']);
const password = z.string().min(PASSWORD_MIN)
  // bcrypt ignores everything after 72 bytes.
  .refine(value => new TextEncoder().encode(value).length <= 72, 'Use a shorter password.')
  .refine(value => !COMMON_PASSWORDS.has(value.toLowerCase()) && new Set(value).size > 3, 'This password is too easy to guess.');

/** Step 1 of the registration form. */
const businessFields = {
  name: text(2, 60),
  category: z.enum(REGISTRATION_CATEGORIES),
  businessType: z.enum(BUSINESS_TYPES),
  brNumber: optional(z.string().trim().max(40).regex(/^[\p{L}\d][\p{L}\p{M}\d /.()-]*$/u)),
  yearEstablished: optional(z.coerce.number().int().min(1800).refine(year => year <= new Date().getFullYear(), 'This year is in the future.')),
  hours,
  payments: z.array(z.enum(PAYMENT_METHODS)).max(PAYMENT_METHODS.length).transform(list => PAYMENT_METHODS.filter(method => list.includes(method))),
  description: text(10, DESCRIPTION_MAX),
};
export const BUSINESS_STEP = Object.keys(businessFields);

/** Every field of the registration form. Anything else in the request, such as a status, is rejected. */
export const registrationSchema = z.strictObject({
  ...businessFields,
  ownerName: text(2, 80),
  email,
  password,
  phone: z.string().max(20).transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid Sri Lankan phone number.' });
      return z.NEVER;
    }
    return phone;
  }),
  district: z.string().max(40),
  town: z.string().max(40),
  address: text(2, 120),
  website: optional(website),
}).refine(value => Object.hasOwn(DISTRICT_OF, String(value?.town)) && DISTRICT_OF[value.town] === value.district, { path: ['town'], message: 'Choose a town in this district.', when: () => true });

export type Registration = z.infer<typeof registrationSchema>;

export const statusChangeSchema = z.strictObject({ status: z.enum(['approved', 'rejected']) });

export const loginSchema = z.strictObject({ email, password: z.string().min(1).max(200) });

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
