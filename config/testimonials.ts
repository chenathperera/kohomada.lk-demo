/**
 * What people say about Kohomada.lk itself, for the home page. For now these are SAMPLES for the demo: the people do
 * not exist, nobody said these words, and the portraits in public/testimonials were made by AI. The page labels each
 * one "Sample testimonial". They are not in the database, hold no rating and have nothing to do with any business.
 */
interface Words { en: string; si: string }
export interface Testimonial {
  name: Words;
  town: Words;
  text: Words;
  /** A square picture on this site. */
  photo: string;
  /** Shows the "Sample testimonial" label and the stars. Leave it out only for the words of a real person. */
  sample?: true;
}

const SAMPLES: Testimonial[] = [
  {
    sample: true, photo: '/testimonials/sample-1.webp',
    name: { en: 'Kasun Perera', si: 'කසුන් පෙරේරා' }, town: { en: 'Gampaha', si: 'ගම්පහ' },
    text: {
      en: 'A really simple way to discover local businesses. Having everything in one place would make finding nearby services so much easier.',
      si: 'ප්‍රදේශයේ ව්‍යාපාර සොයාගන්න ඇත්තටම සරල ක්‍රමයක්. හැමදේම එකම තැනක තිබුණොත් ළඟපාත සේවා සොයාගැනීම ගොඩක් පහසු වේවි.',
    },
  },
  {
    sample: true, photo: '/testimonials/sample-2.webp',
    name: { en: 'Nethmi Fernando', si: 'නෙත්මි ප්‍රනාන්දු' }, town: { en: 'Panadura', si: 'පානදුර' },
    text: {
      en: 'I love the clean design and location-based search. It\'s a great idea for discovering places around my neighbourhood.',
      si: 'පිළිවෙළ පෙනුමටත් ස්ථානය අනුව සෙවීමටත් මම හරිම කැමතියි. අපේ අවට තැන් සොයාගන්න මේක හොඳ අදහසක්.',
    },
  },
  {
    sample: true, photo: '/testimonials/sample-3.webp',
    name: { en: 'Chamod Silva', si: 'චාමෝද් සිල්වා' }, town: { en: 'Colombo', si: 'කොළඹ' },
    text: {
      en: 'A promising platform for supporting small businesses in Sri Lanka. Finding local shops and their offers could be much easier.',
      si: 'ශ්‍රී ලංකාවේ කුඩා ව්‍යාපාරවලට සහාය වෙන්න හොඳ බලාපොරොත්තුවක් තියෙන වේදිකාවක්. ළඟම කඩ සහ ඒවායේ දීමනා සොයාගැනීම ගොඩක් පහසු වේවි.',
    },
  },
  {
    sample: true, photo: '/testimonials/sample-4.webp',
    name: { en: 'Sanduni Jayasinghe', si: 'සඳුනි ජයසිංහ' }, town: { en: 'Kandy', si: 'මහනුවර' },
    text: {
      en: 'Being able to explore local businesses in one place would make everyday shopping and finding services much more convenient.',
      si: 'ප්‍රදේශයේ ව්‍යාපාර එකම තැනකින් බලාගන්න පුළුවන් වීම එදිනෙදා සාප්පු යාමටත් සේවා සොයාගැනීමටත් ලොකු පහසුවක්.',
    },
  },
  {
    sample: true, photo: '/testimonials/sample-5.webp',
    name: { en: 'Tharindu Fernando', si: 'තරිඳු ප්‍රනාන්දු' }, town: { en: 'Kalutara', si: 'කළුතර' },
    text: {
      en: 'The interface is simple and easy to understand. I especially like the ability to discover businesses based on my location.',
      si: 'වෙබ් අඩවිය සරලයි, තේරුම් ගන්නත් ලේසියි. මම ඉන්න තැන අනුව ව්‍යාපාර සොයාගන්න පුළුවන් එකට මම විශේෂයෙන් කැමතියි.',
    },
  },
  {
    sample: true, photo: '/testimonials/sample-6.webp',
    name: { en: 'Dinithi Silva', si: 'දිනිති සිල්වා' }, town: { en: 'Galle', si: 'ගාල්ල' },
    text: {
      en: 'A great concept for connecting local businesses with nearby customers and helping small businesses become more visible.',
      si: 'ප්‍රදේශයේ ව්‍යාපාර ළඟම ඉන්න පාරිභෝගිකයන් එක්ක සම්බන්ධ කරන, කුඩා ව්‍යාපාර වැඩි දෙනෙකුට පෙනෙන්න උදව් වෙන හොඳ අදහසක්.',
    },
  },
];

/** The testimonials to show. Real ones, once the site collects them, take the place of every sample. */
export const testimonials = (real: Testimonial[] = []): Testimonial[] => real.length ? real : SAMPLES;
