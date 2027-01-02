import { nameKey } from './names';

/**
 * The one list of business categories. The registration form, server validation, admin panel, home page,
 * category pages and search all read it. To add a category, add it here with an icon in src/site.html.
 */
export interface Category {
  /** Used in web addresses: /categories/<slug>. Never change one that is live. */
  slug: string;
  /** The English label, and the value saved in formData.category. Never rename one that is in use. */
  name: string;
  si: string;
  /** The "c-" symbol in src/site.html. */
  icon: string;
  /** What the 3D picture on the home page shows. The file is public/category-icons/<slug>.webp. */
  picture?: string;
  /** The "s-" picture in src/site.html, for the categories that have one. */
  scene?: string;
  /** Other saved values that belong here, from older forms. */
  aliases?: string[];
  /** Everyday words that should find this category in a search. */
  keywords: string[];
  heading: { en: string; si: string };
  intro: { en: string; si: string };
}

export const CATEGORIES: Category[] = [
  {
    slug: 'barber-shops', name: 'Barber shops', si: 'බාබර් සාප්පු', icon: 'barber', picture: 'Barber pole and scissors',
    keywords: ['haircut', 'hair', 'beard', 'trim', 'shave', 'fade', 'grooming', 'salon'],
    heading: { en: 'Find the best barber shops near you', si: 'ඔබ අවට බාබර් සාප්පු සොයාගන්න' },
    intro: { en: 'Haircuts, beard trims and grooming in your town.', si: 'ඔබේ නගරයේ කොණ්ඩා සහ රැවුල් සැකසීම්.' },
  },
  {
    slug: 'restaurants', name: 'Restaurants', si: 'ආපනශාලා', icon: 'food', picture: 'Plate of rice and curry', aliases: ['Food'],
    keywords: ['food', 'cafe', 'lunch', 'dinner', 'breakfast', 'rice', 'curry', 'kottu', 'bakery', 'takeaway'],
    heading: { en: 'Discover local restaurants', si: 'ප්‍රදේශයේ ආපනශාලා සොයාගන්න' },
    intro: { en: 'Places to eat in, take away or book a table.', si: 'කෑමට, රැගෙන යාමට හෝ මේසයක් වෙන්කර ගැනීමට.' },
  },
  {
    slug: 'clothing', name: 'Clothing', si: 'ඇඳුම් පැළඳුම්', icon: 'clothes', picture: 'Folded clothes and a hanger', aliases: ['Fashion'],
    keywords: ['clothes', 'fashion', 'apparel', 'dress', 'shirt', 'saree', 'tailor', 'tailoring'],
    heading: { en: 'Shop clothing close to home', si: 'ළඟම ඇඳුම් වෙළඳසැල් සොයාගන්න' },
    intro: { en: 'Clothing shops, tailors and boutiques in your town.', si: 'ඔබේ නගරයේ ඇඳුම් වෙළඳසැල් සහ මැහුම් සේවා.' },
  },
  {
    slug: 'beauty-salons', name: 'Beauty salons', si: 'රූපලාවණ්‍යාගාර', icon: 'beauty', picture: 'Lipstick and a compact mirror',
    keywords: ['beauty', 'salon', 'hair', 'facial', 'bridal', 'makeup', 'nails', 'spa'],
    heading: { en: 'Find beauty salons near you', si: 'ඔබ අවට රූපලාවණ්‍යාගාර සොයාගන්න' },
    intro: { en: 'Hair, facials, bridal dressing and more.', si: 'කොණ්ඩා, මුහුණු සත්කාර, මනාලියන් හැඩගැන්වීම සහ තවත් දේ.' },
  },
  {
    slug: 'grocery-stores', name: 'Grocery stores', si: 'සිල්ලර වෙළඳසැල්', icon: 'grocery', picture: 'Basket of vegetables and bread',
    keywords: ['grocery', 'groceries', 'supermarket', 'vegetables', 'fruit', 'spices', 'kade'],
    heading: { en: 'Find grocery stores near you', si: 'ඔබ අවට සිල්ලර වෙළඳසැල් සොයාගන්න' },
    intro: { en: 'Everyday essentials from shops in your neighbourhood.', si: 'ඔබේ අසල්වැසි කඩෙන් එදිනෙදා අවශ්‍ය දේ.' },
  },
  {
    slug: 'vehicle-services', name: 'Vehicle services', si: 'වාහන සේවා', icon: 'tuk', picture: 'Car and a wrench',
    keywords: ['vehicle', 'car', 'bike', 'motorbike', 'garage', 'mechanic', 'repair', 'tyre', 'tuk', 'carwash'],
    heading: { en: 'Find vehicle services near you', si: 'ඔබ අවට වාහන සේවා සොයාගන්න' },
    intro: { en: 'Servicing, repairs and washing for cars, bikes and three-wheelers.', si: 'කාර්, බයික් සහ ත්‍රීරෝද රථ සඳහා අලුත්වැඩියා සහ සේවා.' },
  },
  {
    slug: 'pharmacies', name: 'Pharmacies', si: 'ඔසුසැල්', icon: 'pharmacy', picture: 'Medicine bottle and tablets',
    keywords: ['pharmacy', 'medicine', 'medicines', 'prescription', 'drugs'],
    heading: { en: 'Find a pharmacy near you', si: 'ඔබ අවට ඔසුසැලක් සොයාගන්න' },
    intro: { en: 'Medicines and health essentials close by.', si: 'ඖෂධ සහ සෞඛ්‍ය අවශ්‍යතා ළඟින්ම.' },
  },
  {
    slug: 'doctors-health', name: 'Doctors & Health', si: 'වෛද්‍යවරු සහ සෞඛ්‍ය', icon: 'doctor', picture: 'Medical bag and stethoscope', scene: 'doctor',
    keywords: ['doctor', 'doctors', 'health', 'clinic', 'hospital', 'medical', 'channel', 'channeling', 'channelling', 'physician', 'dentist', 'lab'],
    heading: { en: 'Find trusted doctors near you', si: 'ඔබ අවට වෛද්‍යවරයෙකු සොයාගන්න' },
    intro: { en: 'Doctors and clinics by specialty, symptom or town.', si: 'විශේෂඥතාව, රෝග ලක්ෂණ හෝ නගරය අනුව වෛද්‍යවරු සහ සායන.' },
  },
  {
    slug: 'fitness', name: 'Fitness', si: 'ශාරීරික යෝග්‍යතා', icon: 'fitness', picture: 'Pair of dumbbells',
    keywords: ['gym', 'yoga', 'workout', 'training', 'trainer', 'zumba'],
    heading: { en: 'Find gyms and fitness near you', si: 'ඔබ අවට ජිම් සහ යෝග්‍යතා මධ්‍යස්ථාන' },
    intro: { en: 'Gyms, trainers and classes in your town.', si: 'ඔබේ නගරයේ ජිම්, පුහුණුකරුවන් සහ පන්ති.' },
  },
  {
    slug: 'hotels', name: 'Hotels', si: 'හෝටල්', icon: 'hotel', picture: 'Hotel bed with a bedside lamp',
    keywords: ['hotel', 'room', 'rooms', 'villa', 'guesthouse', 'resort', 'homestay', 'stay'],
    heading: { en: 'Find a place to stay', si: 'නවාතැනක් සොයාගන්න' },
    intro: { en: 'Hotels, villas and guest houses across Sri Lanka.', si: 'ශ්‍රී ලංකාව පුරා හෝටල්, විලා සහ නවාතැන්.' },
  },
  {
    slug: 'hardware', name: 'Hardware', si: 'දෘඩාංග', icon: 'hardware', picture: 'Hammer and screwdriver',
    keywords: ['hardware', 'tools', 'paint', 'cement', 'plumbing', 'building', 'timber'],
    heading: { en: 'Find hardware stores near you', si: 'ඔබ අවට හාඩ්වෙයාර් වෙළඳසැල්' },
    intro: { en: 'Tools, paint and building materials nearby.', si: 'මෙවලම්, තීන්ත සහ ගොඩනැගිලි ද්‍රව්‍ය ළඟින්ම.' },
  },
  {
    slug: 'electronics', name: 'Electronics', si: 'ඉලෙක්ට්‍රොනික', icon: 'phone', picture: 'Phone and headphones',
    keywords: ['electronic', 'phone', 'mobile', 'laptop', 'computer', 'tv', 'gadgets'],
    heading: { en: 'Find electronics shops near you', si: 'ඔබ අවට ඉලෙක්ට්‍රොනික වෙළඳසැල්' },
    intro: { en: 'Phones, computers, appliances and repairs.', si: 'දුරකථන, පරිගණක, උපකරණ සහ අලුත්වැඩියා.' },
  },
  {
    slug: 'real-estate', name: 'Real Estate', si: 'දේපළ වෙළඳාම්', icon: 'estate', scene: 'estate',
    keywords: ['property', 'properties', 'house', 'houses', 'land', 'rent', 'apartment', 'annex', 'realtor', 'estate'],
    heading: { en: 'Discover properties near you', si: 'ඔබ අවට දේපළ සොයාගන්න' },
    intro: { en: 'Property agents and developers for homes, land and rentals.', si: 'නිවාස, ඉඩම් සහ කුලී දේපළ සඳහා නියෝජිතයන්.' },
  },
  {
    slug: 'tuition', name: 'Tuition', si: 'උපකාරක පන්ති', icon: 'tuition', scene: 'tuition',
    keywords: ['tuition', 'class', 'classes', 'teacher', 'tutor', 'school', 'lesson', 'lessons', 'education', 'maths', 'english', 'science'],
    heading: { en: 'Find tuition classes near you', si: 'ඔබ අවට උපකාරක පන්ති සොයාගන්න' },
    intro: { en: 'Teachers and classes for school, exams and new skills.', si: 'පාසල, විභාග සහ නව කුසලතා සඳහා ගුරුවරුන් සහ පන්ති.' },
  },
  {
    slug: 'services', name: 'Services', si: 'වෙනත් සේවා', icon: 'more', aliases: ['Other'],
    keywords: ['service'],
    heading: { en: 'Find local services near you', si: 'ඔබ අවට සේවා සොයාගන්න' },
    intro: { en: 'Everything that does not fit in another category.', si: 'වෙනත් ප්‍රවර්ගයකට අයත් නොවන සියල්ල.' },
  },
];

/** The cards on the home page, in this order. "More services" follows them and opens /categories. */
export const HOME_CATEGORIES = CATEGORIES.filter(({ slug }) => !['real-estate', 'tuition', 'services'].includes(slug));
/** The three services shown above the category cards. */
export const FEATURED_SLUGS = ['doctors-health', 'real-estate', 'tuition'];
export const DOCTORS_SLUG = 'doctors-health';

/** Every name of a category, as config/names.ts compares them: its slug, its label and its older names. */
export const keysOf = ({ slug, name, aliases = [] }: Category) => [...new Set([slug, name, ...aliases].map(nameKey))];

const BY_KEY = new Map(CATEGORIES.flatMap(category => keysOf(category).map(key => [key, category] as const)));
/** The category that a slug, a label or an older name stands for, in any capitals and spacing. */
export const findCategory = (value: string | null | undefined) => BY_KEY.get(nameKey(value));
/** The category a saved value belongs to. Anything unknown is under "Services", so no business is ever lost. */
export const categoryOf = (value: string): Category => findCategory(value) ?? findCategory('services')!;
