/**
 * Seeds demo data into the shared database: two owners, live listings across Chennai
 * and a few pending ones in the admin approval queue. Safe to run more than once.
 *
 *   npm run seed
 */
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { ensureAdminAccount } from './auth.js';
import { config } from './config.js';
import { db, one, run } from './db.js';

ensureAdminAccount();

if (one("SELECT id FROM users WHERE email = 'owner@madrasveedu.com'")) {
  console.log('Demo data already present — nothing to do.');
  process.exit(0);
}

// ---------- illustrated placeholder photos (SVG, brand colours) ----------
type Kind = 'apartment' | 'house' | 'plot' | 'office';

function svg(kind: Kind, label: string, variant: number): string {
  const sky = ['#FDE8EA', '#FCE4E7', '#FFF1F2', '#FBE0E4'][variant % 4];
  const accent = ['#B5121B', '#C8232C', '#9E0F17', '#D6343D'][variant % 4];
  let building = '';
  if (kind === 'apartment') {
    const windows: string[] = [];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) {
      windows.push(`<rect x="${312 + c * 46}" y="${120 + r * 34}" width="28" height="20" rx="3" fill="${(r + c + variant) % 3 ? '#FFF7F8' : '#F9D5D9'}"/>`);
    }
    building = `<rect x="290" y="96" width="220" height="344" rx="8" fill="${accent}"/>
      <rect x="520" y="200" width="120" height="240" rx="6" fill="#E88A91"/>
      ${windows.join('')}
      <rect x="378" y="400" width="44" height="40" fill="#FFF7F8"/>`;
  } else if (kind === 'house') {
    building = `<polygon points="230,250 400,130 570,250" fill="${accent}"/>
      <rect x="260" y="248" width="280" height="192" fill="#FFF7F8" stroke="${accent}" stroke-width="6"/>
      <rect x="370" y="330" width="60" height="110" fill="${accent}"/>
      <rect x="290" y="290" width="54" height="46" fill="#F9D5D9" stroke="${accent}" stroke-width="4"/>
      <rect x="456" y="290" width="54" height="46" fill="#F9D5D9" stroke="${accent}" stroke-width="4"/>
      <circle cx="160" cy="400" r="44" fill="#7BAE7F"/><rect x="154" y="400" width="12" height="40" fill="#6B4F3A"/>
      <circle cx="650" cy="392" r="52" fill="#86B98A"/><rect x="644" y="392" width="12" height="48" fill="#6B4F3A"/>`;
  } else if (kind === 'plot') {
    const posts: string[] = [];
    for (let i = 0; i < 14; i++) posts.push(`<rect x="${110 + i * 44}" y="350" width="8" height="60" fill="${accent}"/>`);
    building = `<rect x="0" y="380" width="800" height="140" fill="#C9DDB0"/>
      <rect x="110" y="362" width="580" height="6" fill="${accent}"/><rect x="110" y="388" width="580" height="6" fill="${accent}"/>
      ${posts.join('')}
      <rect x="360" y="230" width="150" height="80" rx="6" fill="#FFF7F8" stroke="${accent}" stroke-width="5"/>
      <rect x="430" y="308" width="10" height="60" fill="${accent}"/>
      <text x="435" y="280" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="${accent}" text-anchor="middle">FOR SALE</text>`;
  } else {
    const panes: string[] = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) {
      panes.push(`<rect x="${262 + c * 46}" y="${130 + r * 42}" width="38" height="34" fill="${(r * c + variant) % 4 ? '#F9D5D9' : '#FFF7F8'}"/>`);
    }
    building = `<rect x="250" y="116" width="290" height="324" fill="${accent}"/>${panes.join('')}
      <rect x="360" y="390" width="70" height="50" fill="#FFF7F8"/>`;
  }
  const safe = label.replace(/[<&>"]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient></defs>
  <rect width="800" height="520" fill="url(#g)"/>
  <circle cx="660" cy="100" r="46" fill="#F6B3BA" opacity="0.7"/>
  <rect x="0" y="440" width="800" height="80" fill="#F3C6CB"/>
  ${building}
  <rect x="24" y="460" width="${Math.max(170, safe.length * 15 + 40)}" height="40" rx="20" fill="#FFFFFF" opacity="0.92"/>
  <text x="44" y="487" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="${accent}">${safe}</text>
</svg>`;
}

function writeImages(id: string, kind: Kind, label: string, count: number): string[] {
  fs.mkdirSync(config.uploadDir, { recursive: true });
  return Array.from({ length: count }, (_, i) => {
    const file = `seed-${id}-${i + 1}.svg`;
    fs.writeFileSync(path.join(config.uploadDir, file), svg(kind, label, i));
    return `/uploads/${file}`;
  });
}

// ---------- users ----------
const pw = bcrypt.hashSync('Demo@123', 10);
const ownerId = Number(
  run("INSERT INTO users (name, email, phone, password_hash) VALUES ('Karthik Raman', 'owner@madrasveedu.com', '9840012345', ?)", pw).lastInsertRowid,
);
const owner2Id = Number(
  run("INSERT INTO users (name, email, phone, password_hash) VALUES ('Lakshmi Narayanan', 'lakshmi@madrasveedu.com', '9884098840', ?)", pw).lastInsertRowid,
);

// ---------- properties ----------
interface Seed {
  title: string;
  listingType: 'sale' | 'rent';
  propertyType: string;
  bhk: number | null;
  bathrooms: number | null;
  area: number;
  price: number;
  locality: string;
  address: string;
  furnishing: string;
  amenities: string[];
  description: string;
  status: 'approved' | 'pending';
  featured?: boolean;
  source: 'website' | 'app';
  owner: number;
  postedBy?: 'owner' | 'agent' | 'builder';
}

const kindOf = (t: string): Kind =>
  t === 'apartment' ? 'apartment' : t === 'plot' ? 'plot' : t.startsWith('commercial') ? 'office' : 'house';

const seeds: Seed[] = [
  { title: '3 BHK Sea-facing Apartment in Besant Nagar', listingType: 'sale', propertyType: 'apartment', bhk: 3, bathrooms: 3, area: 1650, price: 24500000, locality: 'Besant Nagar', address: '4th Avenue, near Elliots Beach', furnishing: 'semi_furnished', amenities: ['Lift', 'Power Backup', 'Car Parking', 'Security', 'Sea View'], description: 'Spacious east-facing flat a short walk from Elliots Beach. Large balcony with sea breeze, Italian marble flooring, modular kitchen and covered car park.', status: 'approved', featured: true, source: 'website', owner: ownerId },
  { title: '2 BHK Flat for Rent near Anna Nagar Tower Park', listingType: 'rent', propertyType: 'apartment', bhk: 2, bathrooms: 2, area: 1100, price: 32000, locality: 'Anna Nagar', address: '2nd Main Road, Anna Nagar West', furnishing: 'fully_furnished', amenities: ['Lift', 'Gym', 'Power Backup', 'Car Parking', 'Water Supply 24x7'], description: 'Fully furnished flat with ACs in both bedrooms, washing machine and fridge. Walking distance to Tower Park and metro.', status: 'approved', featured: true, source: 'app', owner: owner2Id },
  { title: 'Independent House with Garden in Adyar', listingType: 'sale', propertyType: 'independent_house', bhk: 4, bathrooms: 4, area: 2800, price: 52000000, locality: 'Adyar', address: 'Gandhi Nagar, Adyar', furnishing: 'unfurnished', amenities: ['Garden', 'Car Parking', 'Borewell', 'Security'], description: 'G+1 independent house on a 3,200 sq.ft plot in a quiet tree-lined street. Ideal for a large family.', status: 'approved', featured: true, source: 'website', owner: ownerId },
  { title: 'Luxury Villa in Gated Community on ECR', listingType: 'sale', propertyType: 'villa', bhk: 4, bathrooms: 5, area: 3600, price: 38500000, locality: 'ECR', address: 'Injambakkam, East Coast Road', furnishing: 'semi_furnished', amenities: ['Swimming Pool', 'Clubhouse', 'Gym', 'Garden', 'Security', 'Power Backup'], description: 'Premium villa with private garden in a gated community. Clubhouse, pool and 24x7 security. 5 minutes from the beach.', status: 'approved', featured: true, source: 'website', owner: owner2Id, postedBy: 'builder' },
  { title: '1 BHK Compact Flat for Rent in Velachery', listingType: 'rent', propertyType: 'apartment', bhk: 1, bathrooms: 1, area: 600, price: 14000, locality: 'Velachery', address: 'Vijaya Nagar, Velachery', furnishing: 'semi_furnished', amenities: ['Lift', 'Water Supply 24x7', 'Two Wheeler Parking'], description: 'Ideal for working professionals. Close to Phoenix Mall and Velachery MRTS station.', status: 'approved', source: 'app', owner: ownerId },
  { title: '2 BHK Apartment on OMR near IT Parks', listingType: 'sale', propertyType: 'apartment', bhk: 2, bathrooms: 2, area: 1080, price: 7200000, locality: 'Sholinganallur', address: 'OMR, Sholinganallur', furnishing: 'unfurnished', amenities: ['Lift', 'Gym', 'Swimming Pool', 'Children Play Area', 'Power Backup'], description: 'New project with all amenities, 10 minutes to major IT parks on OMR. Ready to move.', status: 'approved', source: 'website', owner: owner2Id, postedBy: 'builder' },
  { title: 'DTCP Approved Residential Plot in Tambaram', listingType: 'sale', propertyType: 'plot', bhk: null, bathrooms: null, area: 1200, price: 4800000, locality: 'Tambaram', address: 'Selaiyur, East Tambaram', furnishing: 'unfurnished', amenities: ['Corner Plot', 'Gated Layout', 'Road Access'], description: 'DTCP approved corner plot in a gated layout with 30 ft roads. Clear title, ready for registration.', status: 'approved', source: 'website', owner: ownerId },
  { title: 'Office Space for Rent in Guindy', listingType: 'rent', propertyType: 'commercial_office', bhk: null, bathrooms: 2, area: 2200, price: 165000, locality: 'Guindy', address: 'Mount Road, Guindy', furnishing: 'fully_furnished', amenities: ['Lift', 'Power Backup', 'Car Parking', 'Central AC', 'Security'], description: 'Plug-and-play office with 30 workstations, 2 cabins and a conference room. Near Guindy metro.', status: 'approved', source: 'website', owner: owner2Id, postedBy: 'agent' },
  { title: '3 BHK Flat in T. Nagar close to Pondy Bazaar', listingType: 'sale', propertyType: 'apartment', bhk: 3, bathrooms: 2, area: 1400, price: 18500000, locality: 'T. Nagar', address: 'Thyagaraya Road, T. Nagar', furnishing: 'semi_furnished', amenities: ['Lift', 'Car Parking', 'Security', 'Power Backup'], description: 'Prime location flat, walking distance to Pondy Bazaar and Panagal Park. Well maintained building.', status: 'approved', source: 'app', owner: ownerId },
  { title: 'Retail Shop for Rent in Mylapore', listingType: 'rent', propertyType: 'commercial_shop', bhk: null, bathrooms: 1, area: 450, price: 55000, locality: 'Mylapore', address: 'Luz Church Road, Mylapore', furnishing: 'unfurnished', amenities: ['Main Road Facing', 'Power Backup'], description: 'Ground floor shop with high footfall near Kapaleeshwarar Temple. Suitable for showroom or clinic.', status: 'approved', source: 'website', owner: owner2Id },
  { title: '2 BHK Independent House for Rent in Porur', listingType: 'rent', propertyType: 'independent_house', bhk: 2, bathrooms: 2, area: 1000, price: 18000, locality: 'Porur', address: 'Mugalivakkam, Porur', furnishing: 'unfurnished', amenities: ['Car Parking', 'Borewell', 'Terrace'], description: 'Ground floor portion of an independent house with separate entrance and car park.', status: 'approved', source: 'app', owner: ownerId },
  { title: '3 BHK Premium Flat in Nungambakkam', listingType: 'sale', propertyType: 'apartment', bhk: 3, bathrooms: 3, area: 1850, price: 32000000, locality: 'Nungambakkam', address: 'Khader Nawaz Khan Road area', furnishing: 'fully_furnished', amenities: ['Lift', 'Gym', 'Clubhouse', 'Car Parking', 'Security', 'Power Backup'], description: 'Luxury apartment in the heart of the city with premium fittings and two covered car parks.', status: 'approved', source: 'website', owner: owner2Id },
  // Waiting for the admin team:
  { title: '2 BHK Flat for Sale in Medavakkam', listingType: 'sale', propertyType: 'apartment', bhk: 2, bathrooms: 2, area: 980, price: 6100000, locality: 'Medavakkam', address: 'Medavakkam Main Road', furnishing: 'semi_furnished', amenities: ['Lift', 'Power Backup', 'Car Parking'], description: 'Two-year-old flat in a well maintained complex, close to schools and the main road.', status: 'pending', source: 'app', owner: ownerId },
  { title: 'Commercial Plot on GST Road, Chromepet', listingType: 'sale', propertyType: 'plot', bhk: null, bathrooms: null, area: 2400, price: 21000000, locality: 'Chromepet', address: 'GST Road, Chromepet', furnishing: 'unfurnished', amenities: ['Main Road Facing', 'Road Access'], description: 'Main road facing plot suitable for showroom or commercial building.', status: 'pending', source: 'website', owner: owner2Id },
];

const insert = db.prepare(
  `INSERT INTO properties (user_id, title, description, listing_type, property_type, bhk, bathrooms, area_sqft, price,
     locality, city, address, furnishing, amenities, images, contact_name, contact_phone, posted_by, status, is_featured,
     source, views, reviewed_at, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Chennai', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?))`,
);

seeds.forEach((s, i) => {
  const images = writeImages(String(i + 1), kindOf(s.propertyType), s.locality, 3);
  const ago = `-${(seeds.length - i) * 7} hours`;
  const isOwner1 = s.owner === ownerId;
  insert.run(
    s.owner, s.title, s.description, s.listingType, s.propertyType, s.bhk, s.bathrooms, s.area, s.price,
    s.locality, s.address, s.furnishing, JSON.stringify(s.amenities), JSON.stringify(images),
    isOwner1 ? 'Karthik Raman' : 'Lakshmi Narayanan', isOwner1 ? '9840012345' : '9884098840',
    s.postedBy ?? 'owner', s.status, s.featured ? 1 : 0, s.source, s.status === 'approved' ? 20 + i * 13 : 0,
    s.status === 'approved' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null, ago, ago,
  );
});

console.log(`Seeded ${seeds.length} properties (${seeds.filter((s) => s.status === 'pending').length} pending).`);
console.log('Demo owner login: owner@madrasveedu.com / Demo@123');
