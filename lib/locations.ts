import 'server-only';
import { DISTRICT_OF, slugOf } from '@/config/locations';
import { namePattern } from '@/config/names';
import { Business } from '@/models/Business';
import { Location, type HeroImage, type LocationRecord } from '@/models/Location';
import { findHeroImages, releaseHeroImages } from './hero-images';
import { connectToDatabase } from './mongodb';
import type { LocationInput } from './validation';

export type PublicLocation = Pick<LocationRecord, 'town' | 'district' | 'slug'>;
export type AdminLocation = PublicLocation & {
  id: string;
  images: HeroImage[];
  isActive: boolean;
  /** Whether the town is in config/locations.ts, so that it stays available without this record. */
  builtIn: boolean;
  updatedAt: string;
};
/** Something the admin has to change first, and the form field it is about. */
export type LocationProblem = { problem: string; field: 'town' | 'images' };

const isBuiltIn = (town: string) => Object.hasOwn(DISTRICT_OF, town);
const BUILT_IN = new Map(Object.entries(DISTRICT_OF).map(([town, district]) => [slugOf(town), { town, district }]));

const toAdmin = ({ _id, town, district, slug, heroImages, isActive, updatedAt }: LocationRecord): AdminLocation => ({
  id: String(_id), town, district, slug, isActive, builtIn: isBuiltIn(town),
  images: heroImages.map(({ url, publicId }) => ({ url, publicId })),
  updatedAt: updatedAt.toISOString(),
});

/** The towns visitors can choose that have photos, without the photos themselves. */
export async function listActiveLocations(): Promise<PublicLocation[]> {
  await connectToDatabase();
  const records = await Location.find({ isActive: true }, { _id: 0, town: 1, district: 1, slug: 1 }).sort({ town: 1 }).lean<PublicLocation[]>();
  return records.map(({ town, district, slug }) => ({ town, district, slug }));
}

export async function getActiveLocation(slug: string): Promise<(PublicLocation & { heroImages: string[] }) | null> {
  await connectToDatabase();
  const record = await Location.findOne({ slug, isActive: true }).lean<LocationRecord>();
  return record && { town: record.town, district: record.district, slug: record.slug, heroImages: record.heroImages.map(image => image.url) };
}

/** The saved spelling of a town that is not built in, when an admin has added it to this district and made it active. */
export async function addedTown(town: string, district: string): Promise<string | undefined> {
  await connectToDatabase();
  return (await Location.findOne({ slug: slugOf(town), district, isActive: true }, { town: 1 }).lean<LocationRecord>())?.town;
}

export async function listLocations(): Promise<AdminLocation[]> {
  await connectToDatabase();
  return (await Location.find().sort({ town: 1 }).lean<LocationRecord[]>()).map(toAdmin);
}

export async function getLocation(id: string): Promise<AdminLocation | null> {
  await connectToDatabase();
  const record = await Location.findById(id).lean<LocationRecord>();
  return record && toAdmin(record);
}

/** The site finds a district by the town's name, so a name can belong to one district only. */
function nameProblem({ town, district }: LocationInput): LocationProblem | null {
  const known = BUILT_IN.get(slugOf(town));
  if (!known || (known.town === town && known.district === district)) return null;
  return { problem: `${known.town} is already in the list, in ${known.district} District. Choose it there.`, field: 'town' };
}
const duplicate = (town: string): LocationProblem => ({ problem: `${town} has already been added. Edit that location instead.`, field: 'town' });
const missingImage: LocationProblem = { problem: 'An image is no longer available. Choose it again.', field: 'images' };
const isDuplicateKey = (error: unknown) => (error as { code?: number }).code === 11000;

const fieldsOf = ({ town, district, isActive }: LocationInput, heroImages: HeroImage[]) =>
  ({ town, district, slug: slugOf(town), heroImages, isActive });

export async function createLocation(input: LocationInput): Promise<AdminLocation | LocationProblem> {
  const problem = nameProblem(input);
  if (problem) return problem;
  const images = await findHeroImages(input.images);
  if (!images) return missingImage;
  await Location.init(); // the unique index must exist before the first location does
  try {
    return toAdmin((await Location.create(fieldsOf(input, images))).toObject());
  } catch (error) {
    if (isDuplicateKey(error)) return duplicate(input.town);
    throw error;
  }
}

export async function updateLocation(id: string, input: LocationInput): Promise<AdminLocation | LocationProblem | null> {
  await connectToDatabase();
  const current = await Location.findById(id).lean<LocationRecord>();
  if (!current) return null;
  const renamed = current.town !== input.town || current.district !== input.district;
  const problem = nameProblem(input);
  if (problem) return problem;
  // Businesses are saved with the name of their town, so an added town that is in use keeps its name.
  if (renamed && !isBuiltIn(current.town) && await Business.exists({ 'formData.town': namePattern(current.town) })) {
    return { problem: `Businesses are registered in ${current.town}, so its name and district cannot change.`, field: 'town' };
  }
  const images = await findHeroImages(input.images, current.heroImages);
  if (!images) return missingImage;
  try {
    // The old record comes back, so images replaced by another admin a moment ago are also found.
    const before = await Location.findByIdAndUpdate(id, { $set: fieldsOf(input, images) }, { returnDocument: 'before', runValidators: true }).lean<LocationRecord>();
    if (!before) return null;
    releaseHeroImages(before.heroImages.map(image => image.publicId).filter(publicId => !input.images.includes(publicId)));
  } catch (error) {
    if (isDuplicateKey(error)) return duplicate(input.town);
    throw error;
  }
  return getLocation(id);
}

export async function deleteLocation(id: string): Promise<boolean> {
  await connectToDatabase();
  const record = await Location.findByIdAndDelete(id).lean<LocationRecord>();
  if (record) releaseHeroImages(record.heroImages.map(image => image.publicId));
  return Boolean(record);
}
