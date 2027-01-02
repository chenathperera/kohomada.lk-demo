import { z } from 'zod';
import { findCategory } from '@/config/categories';
import { JOB_CATEGORIES, JOB_DESCRIPTION_MAX, JOB_TYPES } from '@/config/jobs';
import { DISTRICT_NAMES, DISTRICT_OF, districtNamed, HERO_IMAGE_COUNT, townNamed } from '@/config/locations';
import { BUSINESS_TYPES, DESCRIPTION_MAX, DOCTOR_SPECIALTIES, HEALTH_PROVIDER_TYPES, PASSWORD_MIN, PAYMENT_METHODS, SERVICE_NAME_MAX, SERVICES_MAX } from '@/config/registration';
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

/** Starts with an English letter, because the web address and image folder are made from the name. */
const TOWN_NAME = /^[A-Za-z][A-Za-z\d .'()-]*$/;
const townName = text(2, 40).pipe(z.string().regex(TOWN_NAME));
/** Towns that are not built in may have been added in the admin panel. The registration route checks those. */
const inDistrict = (town: unknown, district: unknown) => Object.hasOwn(DISTRICT_OF, String(town))
  ? DISTRICT_OF[String(town)] === district
  : TOWN_NAME.test(String(town)) && DISTRICT_NAMES.includes(String(district));

/** Accepts a category in any style, or by an older name. Its one current name is what gets saved. */
const category = z.string().max(60).transform((value, ctx) => {
  const name = findCategory(value)?.name;
  if (name) return name;
  ctx.addIssue({ code: 'custom', message: 'Choose a category from the list.' });
  return z.NEVER;
});

/** Step 1 of the registration form. */
const businessFields = {
  name: text(2, 60),
  category,
  healthProviderType: optional(z.enum(HEALTH_PROVIDER_TYPES)),
  slmcNumber: optional(z.string().trim().max(40).regex(/^[\p{L}\d][\p{L}\p{M}\d /.()-]*$/u)),
  doctorSpecialty: optional(z.enum(DOCTOR_SPECIALTIES)),
  doctorQualifications: optional(text(2, 120)),
  channelingFee: optional(z.coerce.number().int().min(100).max(100_000)),
  doctorTreats: optional(text(5, 240)),
  doctorHospital: optional(text(2, 100)),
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
  // Saved in the listed spelling. A name that is not in the list is left for the checks below and in the route.
  district: z.string().max(40).transform(value => districtNamed(value) ?? value),
  town: z.string().max(40).transform(value => townNamed(value) ?? value),
  address: text(2, 120),
  website: optional(website),
}).refine(value => inDistrict(value?.town, value?.district), { path: ['town'], message: 'Choose a town in this district.', when: () => true })
  .superRefine((value, ctx) => {
    if (value.category !== 'Doctors & Health') return;
    if (!value.healthProviderType) {
      ctx.addIssue({ code: 'custom', path: ['healthProviderType'], message: 'Choose whether you are registering as a Doctor or Clinic.' });
      return;
    }
    if (value.healthProviderType !== 'Doctor / Medical Practitioner') return;
    if (!value.slmcNumber) ctx.addIssue({ code: 'custom', path: ['slmcNumber'], message: 'Enter your SLMC registration / medical license number.' });
    if (!value.doctorSpecialty) ctx.addIssue({ code: 'custom', path: ['doctorSpecialty'], message: 'Select your medical specialty.' });
    if (!value.doctorQualifications) ctx.addIssue({ code: 'custom', path: ['doctorQualifications'], message: 'Enter your medical qualifications (e.g. MBBS, MD).' });
    if (!value.channelingFee) ctx.addIssue({ code: 'custom', path: ['channelingFee'], message: 'Enter your consultation / channeling fee in LKR.' });
    if (!value.doctorTreats) ctx.addIssue({ code: 'custom', path: ['doctorTreats'], message: 'List common conditions or symptoms you treat.' });
  });

export type Registration = z.infer<typeof registrationSchema>;

export const heroImageSchema = z.strictObject({ town: townName });

/** The Add and Edit Location forms. `images` holds the public IDs of uploaded images, in display order. */
export const locationSchema = z.strictObject({
  district: z.string().refine(value => DISTRICT_NAMES.includes(value)),
  town: townName,
  images: z.array(z.string().max(200)).max(HERO_IMAGE_COUNT).refine(ids => new Set(ids).size === ids.length),
  isActive: z.boolean(),
}).refine(value => !value.isActive || value.images.length === HERO_IMAGE_COUNT, { path: ['images'], message: 'An active location needs all its images.' });
export type LocationInput = z.infer<typeof locationSchema>;

export const statusChangeSchema = z.strictObject({ status: z.enum(['approved', 'rejected']) });

export const categoryChangeSchema = z.strictObject({ category });

/** The "Post a vacancy" form in the business dashboard. The description keeps its line breaks. */
export const jobSchema = z.strictObject({
  title: text(3, 80),
  category: z.enum(JOB_CATEGORIES),
  type: z.enum(JOB_TYPES),
  salary: optional(text(2, 60)),
  description: z.string().max(4000)
    .transform(value => value.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim())
    .pipe(z.string().min(20).max(JOB_DESCRIPTION_MAX)),
});
export type JobInput = z.infer<typeof jobSchema>;

export const loginSchema = z.strictObject({ email, password: z.string().min(1).max(200) });

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const imageRef = z.string().trim().max(450_000)
  .refine(value => /^https?:\/\//i.test(value) || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value), 'Use a valid PNG, JPG, or WebP image.');

const promotionSchema = z.strictObject({
  id: z.string().trim().min(1).max(60),
  title: text(2, 100),
  badge: optional(text(1, 40)),
  note: optional(text(1, 140)),
  bannerUrl: optional(imageRef),
});

export const ownerProfileUpdateSchema = z.strictObject({
  profileImage: imageRef.nullable().optional(),
  socialLinks: z.strictObject({
    facebook: optional(website),
    instagram: optional(website),
    tiktok: optional(website),
    youtube: optional(website),
    bookingUrl: optional(website),
  }).optional(),
  photos: z.array(imageRef).max(8).optional(),
  services: z.array(text(2, SERVICE_NAME_MAX)).max(SERVICES_MAX)
    .transform(list => list.filter((name, i) => list.findIndex(other => other.toLowerCase() === name.toLowerCase()) === i)).optional(),
  promotions: z.array(promotionSchema).max(6).optional(),
});

export type OwnerProfileUpdate = z.infer<typeof ownerProfileUpdateSchema>;
