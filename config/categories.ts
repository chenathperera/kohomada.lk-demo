/** Category names offered on the registration form and accepted by the server. */
export const REGISTRATION_CATEGORIES = [
  'Barber shops',
  'Beauty salons',
  'Restaurants',
  'Clothing',
  'Grocery stores',
  'Vehicle services',
  'Pharmacies',
  'Doctors & Health',
  'Fitness',
  'Hotels',
  'Hardware',
  'Electronics',
  'Services',
  'Other',
  // Legacy values kept so older API requests remain valid.
  'Food',
  'Fashion',
] as const;

/** The browse category on the home page that also shows businesses registered under a form category. */
export const BROWSE_CATEGORY: Record<string, string> = { Food: 'Restaurants', Fashion: 'Clothing' };
