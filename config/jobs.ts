/** The fixed choices for a job vacancy. The server accepts nothing else. */
export const JOB_CATEGORIES = [
  'Beauty & Salon', 'Food & Hospitality', 'Retail & Sales', 'Technical & IT', 'Delivery & Driving', 'Admin & Office',
  'Health & Care', 'Teaching & Education', 'Other',
] as const;
export const JOB_TYPES = ['Full-Time', 'Part-Time', 'Internship', 'Contract'] as const;
export const JOB_DESCRIPTION_MAX = 600;
/** How many vacancies one business can have open at the same time. */
export const JOBS_PER_BUSINESS = 10;
