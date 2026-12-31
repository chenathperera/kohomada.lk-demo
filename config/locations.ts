/**
 * Every district and town the site knows about. To support a new town, add it here;
 * search, registration and server validation all read this list. Town names must be unique.
 */
export const DEFAULT_TOWN = 'Weliweriya';

const DISTRICTS: Record<string, string[]> = {
  Gampaha: ['Weliweriya', 'Gampaha', 'Negombo', 'Ja-Ela', 'Wattala', 'Kadawatha', 'Kiribathgoda', 'Kelaniya', 'Ragama', 'Minuwangoda', 'Nittambuwa', 'Veyangoda', 'Mirigama', 'Divulapitiya', 'Katunayake', 'Seeduwa', 'Kandana', 'Ganemulla', 'Delgoda', 'Biyagama', 'Yakkala', 'Kirindiwela'],
  Kalutara: ['Panadura', 'Kalutara', 'Beruwala', 'Aluthgama', 'Matugama', 'Horana', 'Bandaragama', 'Wadduwa', 'Ingiriya', 'Bulathsinhala', 'Agalawatta'],
  Colombo: ['Colombo', 'Moratuwa', 'Dehiwala', 'Mount Lavinia', 'Kotte', 'Rajagiriya', 'Battaramulla', 'Nugegoda', 'Maharagama', 'Kottawa', 'Homagama', 'Piliyandala', 'Kaduwela', 'Malabe', 'Kolonnawa', 'Boralesgamuwa', 'Kesbewa', 'Avissawella', 'Hanwella', 'Padukka'],
  Galle: ['Galle', 'Hikkaduwa', 'Ambalangoda', 'Elpitiya', 'Karapitiya', 'Unawatuna', 'Ahangama', 'Baddegama', 'Bentota', 'Habaraduwa', 'Udugama'],
  Kandy: ['Kandy', 'Peradeniya', 'Katugastota', 'Gampola', 'Nawalapitiya', 'Kundasale', 'Digana', 'Akurana', 'Kadugannawa', 'Pilimathalawa', 'Wattegama', 'Teldeniya'],
  Ampara: ['Ampara', 'Kalmunai', 'Akkaraipattu', 'Sammanthurai', 'Sainthamaruthu', 'Pottuvil', 'Arugam Bay', 'Uhana', 'Dehiattakandiya', 'Nintavur'],
  Anuradhapura: ['Anuradhapura', 'Kekirawa', 'Medawachchiya', 'Eppawala', 'Thambuttegama', 'Mihintale', 'Galnewa', 'Habarana', 'Nochchiyagama', 'Kahatagasdigiya'],
  Badulla: ['Badulla', 'Bandarawela', 'Haputale', 'Ella', 'Mahiyanganaya', 'Welimada', 'Diyatalawa', 'Passara', 'Hali-Ela'],
  Batticaloa: ['Batticaloa', 'Kattankudy', 'Eravur', 'Valaichchenai', 'Kaluwanchikudy', 'Passikudah', 'Chenkalady'],
  Hambantota: ['Hambantota', 'Tangalle', 'Tissamaharama', 'Ambalantota', 'Beliatta', 'Weeraketiya', 'Sooriyawewa', 'Middeniya'],
  Jaffna: ['Jaffna', 'Chavakachcheri', 'Point Pedro', 'Nallur', 'Kopay', 'Chunnakam', 'Valvettithurai', 'Manipay', 'Karainagar'],
  Kegalle: ['Kegalle', 'Mawanella', 'Rambukkana', 'Warakapola', 'Ruwanwella', 'Deraniyagala', 'Yatiyantota', 'Dehiowita', 'Galigamuwa'],
  Kilinochchi: ['Kilinochchi', 'Paranthan', 'Pallai', 'Poonakary'],
  Kurunegala: ['Kurunegala', 'Kuliyapitiya', 'Narammala', 'Wariyapola', 'Pannala', 'Mawathagama', 'Polgahawela', 'Alawwa', 'Nikaweratiya', 'Maho', 'Ibbagamuwa', 'Giriulla'],
  Mannar: ['Mannar', 'Pesalai', 'Talaimannar', 'Murunkan', 'Madhu', 'Nanattan'],
  Matale: ['Matale', 'Dambulla', 'Sigiriya', 'Galewela', 'Ukuwela', 'Rattota', 'Naula'],
  Matara: ['Matara', 'Weligama', 'Mirissa', 'Dickwella', 'Akuressa', 'Hakmana', 'Deniyaya', 'Kamburupitiya', 'Devinuwara'],
  Monaragala: ['Monaragala', 'Wellawaya', 'Bibile', 'Buttala', 'Kataragama', 'Siyambalanduwa', 'Thanamalwila', 'Medagama'],
  Mullaitivu: ['Mullaitivu', 'Puthukkudiyiruppu', 'Oddusuddan', 'Mankulam', 'Mulliyawalai'],
  'Nuwara Eliya': ['Nuwara Eliya', 'Hatton', 'Talawakele', 'Nanu Oya', 'Ginigathhena', 'Walapane', 'Ragala', 'Kotagala', 'Maskeliya'],
  Polonnaruwa: ['Polonnaruwa', 'Kaduruwela', 'Hingurakgoda', 'Medirigiriya', 'Welikanda', 'Bakamuna', 'Minneriya'],
  Puttalam: ['Puttalam', 'Chilaw', 'Wennappuwa', 'Marawila', 'Nattandiya', 'Dankotuwa', 'Anamaduwa', 'Kalpitiya', 'Norochcholai'],
  Ratnapura: ['Ratnapura', 'Embilipitiya', 'Balangoda', 'Pelmadulla', 'Eheliyagoda', 'Kuruwita', 'Kahawatta', 'Rakwana', 'Godakawela', 'Kalawana'],
  Trincomalee: ['Trincomalee', 'Kinniya', 'Kantale', 'Mutur', 'Nilaveli', 'Seruwila'],
  Vavuniya: ['Vavuniya', 'Cheddikulam', 'Nedunkeni'],
};

/** Town centres for the map and distances. These towns are also the quick picks in the location dialog. */
export const TOWN_CENTERS: Record<string, [number, number]> = {
  Weliweriya: [7.0323, 80.0284],
  Panadura: [6.7132, 79.9044],
  Kalutara: [6.5854, 79.9607],
  Moratuwa: [6.7731, 79.8811],
  Colombo: [6.9271, 79.8612],
  Galle: [6.0535, 80.221],
  Kandy: [7.2906, 80.6337],
};

/** Town name to district name, in the order the dropdowns show them. */
export const DISTRICT_OF: Record<string, string> = Object.fromEntries(
  Object.entries(DISTRICTS).flatMap(([district, towns]) => towns.map(town => [town, district])),
);
export const DISTRICT_NAMES = Object.keys(DISTRICTS);
