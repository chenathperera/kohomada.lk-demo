/** Category names offered on the registration form and accepted by the server. */
export const REGISTRATION_CATEGORIES = ['Food', 'Fashion', 'Electronics', 'Hotels', 'Services', 'Other'] as const;

/** The browse category on the home page that also shows businesses registered under a form category. */
export const BROWSE_CATEGORY: Record<string, string> = { Food: 'Restaurants', Fashion: 'Clothing' };
