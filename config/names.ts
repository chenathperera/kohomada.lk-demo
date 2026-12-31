/**
 * How category, district and town names are compared, in the database, on the server and in the browser.
 * Capitals, spaces, hyphens and other signs do not count: "Barber shops", "barber-shops" and " BARBER  SHOPS "
 * are one name. The spelling in the list is the one that is saved and shown.
 */
export const nameKey = (name: string | null | undefined) => String(name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** The listed spelling of a name. Undefined when the list does not have it. */
export function findName(names: readonly string[], name: string | null | undefined): string | undefined {
  const key = nameKey(name);
  return key ? names.find(listed => nameKey(listed) === key) : undefined;
}

/** The same comparison for a database filter, so that a value saved in another style is still found. */
export const namePattern = (name: string) =>
  new RegExp(`^[^a-z0-9]*${[...nameKey(name)].join('[^a-z0-9]*')}[^a-z0-9]*$`, 'i');
