import { z } from 'zod';
import { REGISTRATION_CATEGORIES } from '@/config/categories';
import { isTown, SRI_LANKA_BOUNDS } from '@/config/locations';
import { normalizePhone } from './phone';

const text = (max: number) =>
  z.string().transform(value => value.replace(/\s+/g, ' ').trim()).pipe(z.string().min(2).max(max));

/** The fields of the registration form. Anything else in the request is rejected. */
export const registrationSchema = z.strictObject({
  name: text(60),
  category: z.enum(REGISTRATION_CATEGORIES),
  phone: z.string().max(20).transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid Sri Lankan phone number.' });
      return z.NEVER;
    }
    return phone;
  }),
  address: text(80),
  town: z.string().refine(isTown, 'Choose a supported town.'),
  location: z.strictObject({
    lat: z.number().min(SRI_LANKA_BOUNDS.minLat).max(SRI_LANKA_BOUNDS.maxLat),
    lng: z.number().min(SRI_LANKA_BOUNDS.minLng).max(SRI_LANKA_BOUNDS.maxLng),
  }).nullable().default(null),
});

export type RegistrationData = z.infer<typeof registrationSchema>;

export const statusChangeSchema = z.strictObject({ status: z.enum(['approved', 'rejected']) });

export const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(200),
});

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
