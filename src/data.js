// Fictional demo content enriched with local directory details.
const rawBusinesses = [
  { name: 'Urban Barber Studio', category: 'Barber shops', rating: '4.9', reviews: 128, place: 'Panadura · 0.8 km', score: 92, rank: 6, open: 'Open until 8:00 pm', img: 'photo-1503951914875-452162b0f3f1', accent: '#d7e6da', coords: [6.7132, 79.9044], services: 'haircut fade beard trim grooming', verified: true, years: 7, phone: '038 224 1902', address: '42 Galle Road, Panadura', offer: '15% off weekday morning fades (9 am – 12 pm)' },
  { name: 'The Green Table', category: 'Restaurants', rating: '4.8', reviews: 96, place: 'Panadura · 1.2 km', score: 89, rank: 2, open: 'Open until 10:00 pm', img: 'photo-1414235077428-338989a2e8c0', accent: '#f5e8d1', coords: [6.7176, 79.9008], services: 'rice curry cafe lunch dinner', verified: true, years: 5, phone: '038 223 8410', address: '18 Station Road, Panadura', offer: 'Free iced lime juice with lunch rice & curry' },
  { name: 'Ceylon Bloom Studio', category: 'Beauty salons', rating: '4.7', reviews: 84, place: 'Panadura · 1.6 km', score: 87, rank: 3, open: 'Open until 7:00 pm', img: 'photo-1560066984-138dadb4c035', accent: '#f1dfe7', coords: [6.7217, 79.9091], services: 'hair beauty facial salon', verified: true, years: 6, phone: '038 224 5521', address: '104 Horana Road, Panadura', offer: 'Rs. 1,000 off bridal trial & herbal facial combo' },
  { name: 'Sunday Market Co.', category: 'Clothing', rating: '4.8', reviews: 72, place: 'Kalutara · 2.1 km', score: 85, rank: 4, open: 'Open until 7:30 pm', img: 'photo-1441986300917-64674bd600d8', accent: '#e9e2d5', coords: [6.5854, 79.9607], services: 'clothes fashion apparel', verified: true, years: 4, phone: '034 222 7104', address: '65 Main Street, Kalutara South', offer: 'Buy 2 linen shirts, get 10% off' },
  { name: 'Little Lanka Kitchen', category: 'Restaurants', rating: '4.6', reviews: 65, place: 'Moratuwa · 3.4 km', score: 83, rank: 5, open: 'Open until 9:30 pm', img: 'photo-1555939594-58d7cb561ad1', accent: '#eddcc7', coords: [6.7731, 79.8811], services: 'rice curry kottu dinner', verified: false, years: 8, phone: '011 264 3390', address: '210 Galle Road, Moratuwa', offer: '' },
  { name: 'Coastline Cycle & Auto', category: 'Vehicle services', rating: '4.7', reviews: 51, place: 'Panadura · 2.8 km', score: 81, rank: 6, open: 'Open until 6:00 pm', img: 'photo-1486262715619-67b85e0b08d3', accent: '#d7e2eb', coords: [6.7046, 79.9128], services: 'vehicle repair car service bike mechanic', verified: true, years: 11, phone: '038 223 9920', address: '88 Old Galle Road, Panadura', offer: 'Free 15-point brake & fluid check with full service' },
  { name: 'Fern & Finch Grocers', category: 'Grocery stores', rating: '4.8', reviews: 43, place: 'Panadura · 1.1 km', score: 80, rank: 7, open: 'Open until 8:30 pm', img: 'photo-1542838132-92c53300491e', accent: '#d7ebd4', coords: [6.7184, 79.9112], services: 'grocery vegetables market', verified: true, years: 9, phone: '038 224 0188', address: '12 Walana Junction, Panadura', offer: 'Free local delivery on orders over Rs. 5,000' },
  { name: 'Studio Eight Fitness', category: 'Fitness', rating: '4.6', reviews: 38, place: 'Kalutara · 2.4 km', score: 77, rank: 8, open: 'Open until 9:00 pm', img: 'photo-1534438327276-14e5300c3a48', accent: '#e5deef', coords: [6.5798, 79.9651], services: 'gym fitness workout', verified: true, years: 5, phone: '034 222 8891', address: '30 Nagoda Road, Kalutara', offer: 'First 3-day trial pass free for new members' },
  { name: 'Mango Tree Pharmacy', category: 'Pharmacies', rating: '4.7', reviews: 34, place: 'Panadura · 1.9 km', score: 76, rank: 1, open: 'Open until 10:00 pm', img: 'photo-1576602976047-174e57a47881', accent: '#dcebe5', coords: [6.7051, 79.8988], services: 'medicine pharmacy health', verified: true, years: 12, phone: '038 223 4112', address: '55 Hospital Road, Panadura', offer: '5% senior citizen discount every Wednesday' },
  { name: 'North Shore Barber Co.', category: 'Barber shops', rating: '4.8', reviews: 114, place: 'Panadura · 1.0 km', score: 90, rank: 1, open: 'Open until 8:30 pm', img: 'photo-1621605815971-fbc98d665033', accent: '#e0e9df', coords: [6.7152, 79.9016], services: 'haircut fade beard trim', verified: true, years: 6, phone: '038 224 7711', address: '29 Beach Road, Panadura', offer: 'Complimentary hot towel with beard trim' },
  { name: 'The Corner Chair', category: 'Barber shops', rating: '4.8', reviews: 102, place: 'Panadura · 1.4 km', score: 88, rank: 2, open: 'Open until 8:00 pm', img: 'photo-1585747860715-2ba37e788b70', accent: '#e5dfd7', coords: [6.7082, 79.9068], services: 'haircut shave grooming', verified: true, years: 8, phone: '038 223 6502', address: '71 Sri Maha Vihara Road, Panadura', offer: '' },
  { name: 'Fade District Panadura', category: 'Barber shops', rating: '4.7', reviews: 89, place: 'Panadura · 1.7 km', score: 86, rank: 3, open: 'Open until 9:00 pm', img: 'photo-1599351431202-1e0f0137899a', accent: '#dce6e8', coords: [6.7191, 79.8992], services: 'skin fade taper haircut', verified: false, years: 3, phone: '038 224 9023', address: '15 Susantha Mawatha, Panadura', offer: 'Student skin fade Rs. 1,000 Mon–Thu' },
  { name: 'Gentleman’s Den', category: 'Barber shops', rating: '4.7', reviews: 78, place: 'Panadura · 2.0 km', score: 84, rank: 4, open: 'Open until 7:30 pm', img: 'photo-1622287162716-f311baa1a2b8', accent: '#e8e1d9', coords: [6.7025, 79.9051], services: 'beard trim haircut shave', verified: true, years: 5, phone: '038 223 1190', address: '93 Galle Road, Panadura', offer: '' },
  { name: 'Kings & Clippers', category: 'Barber shops', rating: '4.6', reviews: 71, place: 'Panadura · 2.3 km', score: 82, rank: 5, open: 'Open until 8:00 pm', img: 'photo-1622286342621-4bd786c2447c', accent: '#dfe7df', coords: [6.7264, 79.9048], services: 'haircut beard styling', verified: false, years: 4, phone: '038 224 6120', address: '120 Keselwatta Road, Panadura', offer: '' },
  { name: 'Southside Groom Room', category: 'Barber shops', rating: '4.6', reviews: 59, place: 'Panadura · 2.6 km', score: 79, rank: 7, open: 'Open until 7:00 pm', img: 'photo-1512690459411-b9245aed614b', accent: '#e4e0e8', coords: [6.6983, 79.911], services: 'grooming haircut shave', verified: false, years: 3, phone: '038 223 8074', address: '8 Hirana Road, Panadura', offer: '' },
  { name: 'Palm Avenue Barbers', category: 'Barber shops', rating: '4.5', reviews: 48, place: 'Panadura · 3.1 km', score: 75, rank: 8, open: 'Open until 8:00 pm', img: 'photo-1517832606299-7ae9b720a186', accent: '#e8e3da', coords: [6.7311, 79.8971], services: 'haircut beard trim', verified: false, years: 2, phone: '038 224 3099', address: '44 Palm Avenue, Panadura', offer: '' },
  { name: 'Colombo Craft Barber', category: 'Barber shops', rating: '4.9', reviews: 152, place: 'Colombo · 1.1 km', score: 94, rank: 1, open: 'Open until 9:00 pm', img: 'photo-1621605815971-fbc98d665033', accent: '#e0e9df', coords: [6.9147, 79.8629], services: 'haircut fade beard trim', verified: true, years: 9, phone: '011 269 4412', address: '22 Park Street, Colombo 02', offer: '10% off first booking via Kohomada.lk' },
  { name: 'Galle Fort Kitchen', category: 'Restaurants', rating: '4.8', reviews: 103, place: 'Galle · 0.9 km', score: 91, rank: 1, open: 'Open until 10:00 pm', img: 'photo-1414235077428-338989a2e8c0', accent: '#f5e8d1', coords: [6.0278, 80.2168], services: 'seafood rice curry cafe', verified: true, years: 10, phone: '091 224 5109', address: '14 Pedlar Street, Galle Fort', offer: 'Complimentary wattalapam on dinner tables of 4+' },
  { name: 'Kandy Hill Pharmacy', category: 'Pharmacies', rating: '4.7', reviews: 68, place: 'Kandy · 1.3 km', score: 86, rank: 1, open: 'Open until 9:30 pm', img: 'photo-1576602976047-174e57a47881', accent: '#dcebe5', coords: [7.2875, 80.6327], services: 'medicine pharmacy health', verified: true, years: 14, phone: '081 222 3910', address: '81 Peradeniya Road, Kandy', offer: 'WhatsApp prescription refill ready in 15 mins' },
  { name: 'Moratuwa Motor Works', category: 'Vehicle services', rating: '4.6', reviews: 57, place: 'Moratuwa · 1.8 km', score: 82, rank: 1, open: 'Open until 6:30 pm', img: 'photo-1486262715619-67b85e0b08d3', accent: '#d7e2eb', coords: [6.7788, 79.8834], services: 'car repair vehicle service mechanic', verified: true, years: 13, phone: '011 264 7821', address: '152 Galle Road, Rawathawatta, Moratuwa', offer: 'Free battery health test with oil change' },
  { name: 'Kalutara Thread House', category: 'Clothing', rating: '4.7', reviews: 44, place: 'Kalutara · 1.4 km', score: 81, rank: 1, open: 'Open until 7:00 pm', img: 'photo-1441986300917-64674bd600d8', accent: '#e9e2d5', coords: [6.5902, 79.9581], services: 'clothing fashion saree', verified: true, years: 7, phone: '034 222 4519', address: '39 Galle Road, Kalutara North', offer: 'Free same-day tailoring on saree blouses' },
  { name: 'Galle Bloom Beauty', category: 'Beauty salons', rating: '4.8', reviews: 62, place: 'Galle · 1.5 km', score: 88, rank: 1, open: 'Open until 7:00 pm', img: 'photo-1560066984-138dadb4c035', accent: '#f1dfe7', coords: [6.0413, 80.2224], services: 'beauty salon facial hair', verified: true, years: 6, phone: '091 223 8804', address: '50 Wakwella Road, Galle', offer: '20% off organic hair spa on Tuesdays' },
  { name: 'Kandy Green Grocer', category: 'Grocery stores', rating: '4.6', reviews: 39, place: 'Kandy · 2.0 km', score: 79, rank: 1, open: 'Open until 8:00 pm', img: 'photo-1542838132-92c53300491e', accent: '#d7ebd4', coords: [7.3013, 80.6382], services: 'grocery vegetables market', verified: false, years: 6, phone: '081 223 1140', address: '19 Colombo Street, Kandy', offer: '' },
  { name: 'Colombo Eight Fitness', category: 'Fitness', rating: '4.8', reviews: 95, place: 'Colombo · 2.2 km', score: 90, rank: 1, open: 'Open until 10:00 pm', img: 'photo-1534438327276-14e5300c3a48', accent: '#e5deef', coords: [6.9235, 79.8758], services: 'gym fitness training workout', verified: true, years: 8, phone: '011 268 9033', address: '77 Baseline Road, Colombo 08', offer: 'Zero registration fee on quarterly plans' },
  { name: 'Colombo Cotton & Co.', category: 'Clothing', rating: '4.7', reviews: 77, place: 'Colombo · 1.8 km', score: 86, rank: 1, open: 'Open until 8:00 pm', img: 'photo-1441986300917-64674bd600d8', accent: '#eee4d8', coords: [6.9319, 79.8554], services: 'clothing fashion outfits', verified: true, years: 5, phone: '011 257 6201', address: '108 Galle Road, Colombo 03', offer: '15% off weekend handloom collection' },
  { name: 'Ocean Breeze Hotel Panadura', category: 'Hotels', rating: '4.8', reviews: 112, place: 'Panadura · 1.5 km', score: 91, rank: 1, open: '24-hour check-in', img: 'photo-1566073771259-6a8506099945', accent: '#dcebf2', coords: [6.7115, 79.8995], services: 'hotel rooms stay beach resort accommodation', verified: true, years: 9, phone: '038 224 8800', address: '12 Marine Drive, Panadura', offer: 'Free breakfast upgrade on weekend bookings' },
  { name: 'Fort Heritage Villa', category: 'Hotels', rating: '4.9', reviews: 138, place: 'Galle · 0.6 km', score: 94, rank: 1, open: '24-hour check-in', img: 'photo-1582719478250-c89cae4dc85b', accent: '#f0e7da', coords: [6.0265, 80.2175], services: 'boutique hotel rooms villa stay accommodation', verified: true, years: 11, phone: '091 223 7740', address: '28 Church Street, Galle Fort', offer: '10% off 2+ night stays booked on Kohomada.lk' }
];

const catalogueByCategory = {
  'Barber shops': [
    { name: 'Classic Haircut & Styling', price: 'Rs. 1,200', note: '30 mins · Wash included' },
    { name: 'Skin Fade / Taper Cut', price: 'Rs. 1,500', note: '40 mins · Precision finish' },
    { name: 'Beard Trim & Hot Towel', price: 'Rs. 850', note: '20 mins · Conditioning oil' },
    { name: 'Full Grooming Package', price: 'Rs. 2,400', note: 'Haircut, beard & express facial' }
  ],
  'Restaurants': [
    { name: 'Signature Rice & Curry', price: 'Rs. 950', note: '5 curries, papadam & sambol' },
    { name: 'Chicken Cheese Kottu', price: 'Rs. 1,450', note: 'Freshly made on iron griddle' },
    { name: 'Seafood Fried Rice', price: 'Rs. 1,800', note: 'Serves 2 · Prawns & cuttlefish' },
    { name: 'Ceylon Iced Tea / Lime', price: 'Rs. 450', note: 'Locally brewed' }
  ],
  'Beauty salons': [
    { name: 'Herbal Glow Facial', price: 'Rs. 3,800', note: '50 mins · Natural botanicals' },
    { name: 'Haircut & Blow Dry', price: 'Rs. 2,500', note: 'Tailored styling' },
    { name: 'Keratin Hair Spa', price: 'Rs. 5,500', note: 'Deep repair treatment' },
    { name: 'Bridal & Event Dressing', price: 'From Rs. 12,000', note: 'Advance booking recommended' }
  ],
  'Clothing': [
    { name: 'Handloom Linen Shirts', price: 'Rs. 4,200', note: 'Breathable Sri Lankan cotton' },
    { name: 'Casual Resort Dresses', price: 'Rs. 5,400', note: 'Sizes XS – XXL' },
    { name: 'Custom Tailoring', price: 'From Rs. 2,000', note: '3-day turnaround' }
  ],
  'Vehicle services': [
    { name: 'Full Car Service & Wash', price: 'Rs. 14,500', note: 'Oil, filters & 15-point check' },
    { name: 'Engine Diagnostics Scan', price: 'Rs. 3,500', note: 'OBD-II full report' },
    { name: 'Motorbike Tune-Up', price: 'Rs. 2,800', note: 'Same-day service' }
  ],
  'Grocery stores': [
    { name: 'Fresh Local Produce Pack', price: 'Rs. 1,600', note: 'Daily farm-sourced vegetables' },
    { name: 'Organic Spice & Rice Bundle', price: 'Rs. 2,900', note: 'Red kekulu, cinnamon & pepper' },
    { name: 'Same-Day Doorstep Delivery', price: 'Rs. 350', note: 'Free over Rs. 5,000' }
  ],
  'Fitness': [
    { name: 'Monthly Gym Membership', price: 'Rs. 6,500', note: 'Full weights & cardio access' },
    { name: 'Personal Training Session', price: 'Rs. 2,500', note: '1-on-1 certified coach' },
    { name: 'Quarterly Transformation Plan', price: 'Rs. 17,500', note: 'Includes nutrition guide' }
  ],
  'Pharmacies': [
    { name: 'Prescription Dispensing', price: 'Standard MRP', note: 'Licensed pharmacist on duty' },
    { name: 'Blood Pressure & Sugar Check', price: 'Rs. 400', note: 'Walk-in · Results in 2 mins' },
    { name: 'WhatsApp Refill & Pickup', price: 'Free service', note: 'Ready in 15 minutes' }
  ],
  'Hotels': [
    { name: 'Standard Double Room', price: 'Rs. 14,500 / night', note: 'AC · Wi-Fi · Queen bed' },
    { name: 'Deluxe Sea / Garden View', price: 'Rs. 21,000 / night', note: 'Balcony · Breakfast included' },
    { name: 'Family Suite', price: 'Rs. 32,000 / night', note: 'Sleeps 4 · Late checkout' }
  ]
};

export const businesses = rawBusinesses.map(b => ({
  ...b,
  whatsapp: b.phone.replace(/\s+/g, '').replace(/^0/, '94'),
  payments: ['Cash', 'Card', 'LankaQR', 'Bank Transfer'],
  about: `${b.name} is a trusted neighbourhood ${b.category.toLowerCase().replace(/s$/, '')} serving ${b.place.split(' · ')[0]} for ${b.years} years, known for friendly service, fair local pricing, and consistent quality.`,
  catalogue: catalogueByCategory[b.category] || [
    { name: 'Standard Local Service', price: 'On enquiry', note: 'Call or WhatsApp for a quick quote' }
  ],
  gallery: [b.img, 'photo-1556740738-b6a63e27c526', 'photo-1521737604893-d14cc237f11d'],
  sampleReviews: [
    { author: 'Kasun Perera', rating: 5, date: '2 days ago', text: `Really clean place and super friendly staff. Easily one of the best ${b.category.toLowerCase()} around ${b.place.split(' · ')[0]}.` },
    { author: 'Dilini Fernando', rating: 4, date: '1 week ago', text: 'Quick service and transparent prices. Convenient parking right outside too.' }
  ]
}));
