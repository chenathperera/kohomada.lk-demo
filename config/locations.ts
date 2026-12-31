/**
 * Every town the site knows about. To launch in a new town, add it here;
 * search, maps, registration and server validation all read this list.
 */
export type Town = { name: string; district: string; center: [number, number] };

export const DEFAULT_TOWN = 'Weliweriya';

export const TOWNS: Town[] = [
  { name: 'Weliweriya', district: 'Gampaha', center: [7.0323, 80.0284] },
  { name: 'Panadura', district: 'Kalutara', center: [6.7132, 79.9044] },
  { name: 'Kalutara', district: 'Kalutara', center: [6.5854, 79.9607] },
  { name: 'Moratuwa', district: 'Colombo', center: [6.7731, 79.8811] },
  { name: 'Colombo', district: 'Colombo', center: [6.9271, 79.8612] },
  { name: 'Galle', district: 'Galle', center: [6.0535, 80.221] },
  { name: 'Kandy', district: 'Kandy', center: [7.2906, 80.6337] },
];

export const isTown = (name: string) => TOWNS.some(town => town.name === name);

/** Rough bounding box, used to reject map pins that are not in Sri Lanka. */
export const SRI_LANKA_BOUNDS = { minLat: 5.8, maxLat: 9.95, minLng: 79.4, maxLng: 82 };
