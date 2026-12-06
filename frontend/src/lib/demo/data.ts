/**
 * Dummy data for demo mode. Everything here is made up: names, phone numbers and
 * emails (all @example.com) are placeholders. Dates are relative to "now" so the
 * dashboard charts always look current.
 */
import type { AdminAccount, AdminProperty, EnquirySource, PropertyStatus } from '../types'
import { DEMO_EMAIL, DEMO_NAME } from './config'

/* ── helpers ─────────────────────────────────────────────────────── */

/** SQLite-style UTC timestamp, like the real API returns. */
export function stamp(d: Date): string {
  return d.toISOString().slice(0, 19).replace('T', ' ')
}
export function ago(days: number, hours = 0): string {
  return stamp(new Date(Date.now() - (days * 24 + hours) * 3_600_000))
}

const svg = (body: string, w = 800, h = 520) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${body}</svg>`,
  )}`

const SKIES = [
  ['#ffd3c4', '#fbe8e0'], ['#c9e4ff', '#eef6ff'], ['#ffe2a8', '#fff5dc'], ['#d9ccff', '#f1ecff'],
  ['#b8ead8', '#e8f8f1'], ['#ffc4cf', '#ffeef1'],
]
const WALLS = ['#b5121b', '#8e0e15', '#3d2529', '#c8232c', '#6b4cd8', '#1a7a42']

/** Simple illustrated property photo (no network needed). */
export function propertyImage(seed: number, kind: string): string {
  const [sky1, sky2] = SKIES[seed % SKIES.length]
  const wall = WALLS[(seed * 7) % WALLS.length]
  const ground = '#e9dcdc'
  let building: string
  if (kind === 'plot') {
    building = `<rect x="120" y="330" width="560" height="120" fill="#cfe3b4" stroke="#8aa86a" stroke-width="4" stroke-dasharray="14 10"/>
      <rect x="380" y="250" width="8" height="90" fill="#6b4c2a"/><rect x="388" y="252" width="90" height="46" rx="4" fill="${wall}"/>
      <text x="433" y="282" font-family="Poppins,Arial" font-size="20" font-weight="700" fill="#fff" text-anchor="middle">PLOT</text>`
  } else if (kind === 'apartment' || kind.startsWith('commercial')) {
    const floors = kind === 'apartment' ? 7 : 5
    let windows = ''
    for (let f = 0; f < floors; f++)
      for (let c = 0; c < 4; c++)
        windows += `<rect x="${292 + c * 56}" y="${118 + f * 44}" width="34" height="26" rx="3" fill="${(f + c + seed) % 3 ? '#fff7d6' : '#ffffff'}" opacity=".92"/>`
    building = `<rect x="270" y="${100}" width="260" height="${floors * 44 + 30}" rx="8" fill="${wall}"/>${windows}
      <rect x="380" y="${100 + floors * 44 - 6}" width="40" height="36" fill="#fff" opacity=".9"/>
      <rect x="150" y="260" width="110" height="${floors * 44 - 130}" rx="6" fill="${wall}" opacity=".55"/>
      <rect x="540" y="230" width="120" height="${floors * 44 - 100}" rx="6" fill="${wall}" opacity=".45"/>`
  } else {
    building = `<polygon points="230,250 400,130 570,250" fill="${wall}"/>
      <rect x="250" y="248" width="300" height="182" fill="#fff8f2"/>
      <rect x="370" y="330" width="60" height="100" rx="4" fill="${wall}"/>
      <rect x="282" y="290" width="62" height="52" rx="4" fill="#bfe0ff"/><rect x="456" y="290" width="62" height="52" rx="4" fill="#bfe0ff"/>
      ${kind === 'villa' ? `<rect x="560" y="300" width="130" height="130" fill="#fff3ea"/><rect x="590" y="330" width="70" height="50" rx="4" fill="#bfe0ff"/>` : ''}`
  }
  return svg(`<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs>
    <rect width="800" height="520" fill="url(#s)"/><circle cx="${640 - (seed % 4) * 90}" cy="90" r="42" fill="#fff" opacity=".7"/>
    <rect y="430" width="800" height="90" fill="${ground}"/>
    <circle cx="110" cy="400" r="46" fill="#7fb77e"/><rect x="104" y="400" width="12" height="40" fill="#6b4c2a"/>
    <circle cx="715" cy="405" r="38" fill="#8cc68b"/><rect x="709" y="405" width="12" height="34" fill="#6b4c2a"/>
    ${building}`)
}

function logoImage(initials: string, color: string): string {
  return svg(
    `<rect width="200" height="200" rx="40" fill="${color}"/><text x="100" y="124" font-family="Poppins,Arial" font-size="72" font-weight="700" fill="#fff" text-anchor="middle">${initials}</text>`,
    200,
    200,
  )
}

function bannerImage(title: string, from: string, to: string): string {
  return svg(
    `<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
     <rect width="1200" height="420" fill="url(#b)"/><circle cx="1050" cy="60" r="180" fill="#fff" opacity=".08"/>
     <circle cx="980" cy="380" r="120" fill="#fff" opacity=".06"/>
     <text x="80" y="220" font-family="Poppins,Arial" font-size="58" font-weight="700" fill="#fff">${title}</text>`,
    1200,
    420,
  )
}

/* ── users & admins ──────────────────────────────────────────────── */

export interface DemoUser {
  id: number
  name: string
  email: string
  phone: string
  role: 'user' | 'admin' | 'super_admin'
  status: 'active' | 'blocked'
  createdAt: string
}

const PEOPLE: [string, string, number, 'active' | 'blocked'][] = [
  ['Karthik Raman', 'karthik.raman', 2, 'active'],
  ['Priya Sundaram', 'priya.s', 4, 'active'],
  ['Arun Kumar', 'arun.kumar', 6, 'active'],
  ['Divya Krishnan', 'divya.k', 9, 'active'],
  ['Senthil Murugan', 'senthil.m', 12, 'active'],
  ['Lakshmi Narayanan', 'lakshmi.n', 15, 'active'],
  ['Vignesh Babu', 'vignesh.b', 19, 'blocked'],
  ['Meena Rajesh', 'meena.r', 23, 'active'],
  ['Rahul Venkat', 'rahul.v', 28, 'active'],
  ['Anitha Selvam', 'anitha.s', 34, 'active'],
  ['Suresh Balaji', 'suresh.b', 41, 'active'],
  ['Kavya Iyer', 'kavya.i', 48, 'active'],
  ['Mohammed Irfan', 'irfan.m', 55, 'active'],
  ['Deepa Chandran', 'deepa.c', 63, 'active'],
]

export function makeUsers(): DemoUser[] {
  const admins: DemoUser[] = [
    { id: 1, name: DEMO_NAME, email: DEMO_EMAIL, phone: '90000 00001', role: 'super_admin', status: 'active', createdAt: ago(120) },
    { id: 2, name: 'Ramya Ganesh', email: 'ramya.admin@example.com', phone: '90000 00002', role: 'admin', status: 'active', createdAt: ago(90) },
    { id: 3, name: 'Hari Prasad', email: 'hari.admin@example.com', phone: '90000 00003', role: 'admin', status: 'blocked', createdAt: ago(70) },
  ]
  const users = PEOPLE.map<DemoUser>(([name, handle, days, status], i) => ({
    id: 10 + i,
    name,
    email: `${handle}@example.com`,
    phone: `98${String(40000000 + i * 1373).padStart(8, '0')}`.replace(/(\d{5})(\d{5})/, '$1 $2'),
    role: 'user',
    status,
    createdAt: ago(days, i),
  }))
  return [...admins, ...users]
}

export const toAdminAccount = (u: DemoUser): AdminAccount => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone,
  role: u.role === 'super_admin' ? 'super_admin' : 'admin', status: u.status, createdAt: u.createdAt,
})

/* ── properties ──────────────────────────────────────────────────── */

type Row = [
  title: string, listing: 'sale' | 'rent', type: string, bhk: number | null, baths: number | null,
  area: number, price: number, locality: string, furnishing: string, status: PropertyStatus,
  source: string, owner: number, daysAgo: number, featured: boolean, views: number,
]

const ROWS: Row[] = [
  ['Sea-facing 3 BHK apartment near Besant Nagar beach', 'sale', 'apartment', 3, 3, 1650, 18500000, 'Besant Nagar', 'semi_furnished', 'pending', 'website', 10, 0, false, 0],
  ['Spacious 2 BHK flat in gated community', 'sale', 'apartment', 2, 2, 1120, 8900000, 'Velachery', 'unfurnished', 'pending', 'app', 11, 1, false, 0],
  ['Independent house with car parking', 'sale', 'independent_house', 4, 3, 2400, 24000000, 'Anna Nagar', 'semi_furnished', 'pending', 'website', 12, 2, false, 0],
  ['Fully furnished 1 BHK for working professionals', 'rent', 'apartment', 1, 1, 620, 18000, 'Perungudi', 'fully_furnished', 'pending', 'app', 13, 3, false, 0],
  ['DTCP approved residential plot', 'sale', 'plot', null, null, 2400, 4800000, 'Tambaram', 'unfurnished', 'pending', 'website', 14, 5, false, 0],
  ['Luxury villa with private garden on ECR', 'sale', 'villa', 4, 5, 3800, 52000000, 'ECR Injambakkam', 'fully_furnished', 'approved', 'website', 10, 1, true, 842],
  ['Ready to move 3 BHK near metro', 'sale', 'apartment', 3, 2, 1480, 13200000, 'Guindy', 'semi_furnished', 'approved', 'app', 15, 2, true, 611],
  ['2 BHK for rent close to IT corridor', 'rent', 'apartment', 2, 2, 1050, 32000, 'Sholinganallur', 'semi_furnished', 'approved', 'website', 16, 2, false, 394],
  ['Premium office space, plug and play', 'rent', 'commercial_office', null, 2, 2200, 165000, 'Nungambakkam', 'fully_furnished', 'approved', 'admin', 1, 3, true, 287],
  ['Corner showroom on main road', 'rent', 'commercial_shop', null, 1, 900, 95000, 'T. Nagar', 'unfurnished', 'approved', 'website', 17, 4, false, 215],
  ['Heritage-style independent house', 'sale', 'independent_house', 3, 3, 2100, 31000000, 'Mylapore', 'semi_furnished', 'approved', 'website', 18, 5, false, 532],
  ['Budget 2 BHK near railway station', 'sale', 'apartment', 2, 2, 940, 5600000, 'Tambaram', 'unfurnished', 'approved', 'app', 19, 6, false, 176],
  ['Villa plot in gated layout', 'sale', 'plot', null, null, 1800, 3600000, 'Medavakkam', 'unfurnished', 'approved', 'website', 20, 8, false, 143],
  ['3 BHK duplex with terrace', 'sale', 'villa', 3, 4, 2600, 21500000, 'Porur', 'semi_furnished', 'approved', 'app', 21, 10, false, 305],
  ['Family 3 BHK for rent near schools', 'rent', 'apartment', 3, 3, 1550, 45000, 'Adyar', 'semi_furnished', 'approved', 'website', 22, 12, false, 268],
  ['Compact studio for students', 'rent', 'apartment', 1, 1, 450, 12000, 'Guindy', 'fully_furnished', 'approved', 'app', 23, 14, false, 98],
  ['Lake-view 2 BHK in Thoraipakkam', 'sale', 'apartment', 2, 2, 1180, 9400000, 'Thoraipakkam', 'unfurnished', 'approved', 'website', 11, 18, false, 221],
  ['Independent house near Kilpauk Garden', 'rent', 'independent_house', 3, 2, 1900, 55000, 'Kilpauk', 'unfurnished', 'approved', 'website', 12, 22, false, 187],
  ['Retail space in busy market', 'sale', 'commercial_shop', null, 1, 650, 11000000, 'T. Nagar', 'unfurnished', 'approved', 'admin', 1, 26, false, 156],
  ['Gated villa community 4 BHK', 'sale', 'villa', 4, 4, 3200, 38000000, 'Sholinganallur', 'semi_furnished', 'approved', 'app', 15, 31, true, 477],
  ['Old building — unclear ownership papers', 'sale', 'independent_house', 2, 1, 1100, 9000000, 'Washermanpet', 'unfurnished', 'rejected', 'website', 16, 9, false, 0],
  ['Plot listing with wrong price', 'sale', 'plot', null, null, 1200, 1000, 'Avadi', 'unfurnished', 'rejected', 'app', 19, 13, false, 0],
  ['Duplicate 2 BHK post', 'rent', 'apartment', 2, 2, 980, 22000, 'Velachery', 'unfurnished', 'rejected', 'website', 23, 16, false, 0],
]

const AMENITIES = ['Lift', 'Power Backup', 'Car Parking', 'Security', 'CCTV', 'Gym', 'Swimming Pool', 'Children Play Area', 'Water Supply', 'Club House']
const REJECT_REASONS = [
  'Ownership documents are missing. Please upload a patta or sale deed copy.',
  'The price looks incorrect. Please enter the full amount in rupees.',
  'This looks like a duplicate of an existing listing.',
]

export function makeProperties(users: DemoUser[]): AdminProperty[] {
  return ROWS.map((r, i) => {
    const [title, listingType, propertyType, bhk, bathrooms, areaSqft, price, locality, furnishing, status, source, ownerId, daysAgo, isFeatured, views] = r
    const owner = users.find((u) => u.id === ownerId) ?? users[0]
    const id = 101 + i
    const created = ago(daysAgo, (i * 5) % 11)
    const reviewed = status === 'pending' ? null : ago(Math.max(0, daysAgo - 1))
    return {
      id,
      userId: owner.id,
      title,
      description: `${title} in ${locality}, Chennai. Well-connected to schools, hospitals and shopping. ${
        listingType === 'rent' ? 'Available for immediate occupancy. Family preferred.' : 'Clear title, bank loan available.'
      }\n\nThis is a sample listing shown in demo mode.`,
      listingType,
      propertyType,
      bhk,
      bathrooms,
      areaSqft,
      price,
      locality,
      city: 'Chennai',
      address: `${(i % 40) + 1}, ${['2nd Main Road', 'Gandhi Street', 'Lake View Road', 'Temple Street', 'Beach Road'][i % 5]}, ${locality}`,
      furnishing,
      amenities: propertyType === 'plot' ? ['Water Supply', 'Security'] : AMENITIES.filter((_, k) => (k + i) % 3 !== 0).slice(0, 6),
      images: [0, 1, 2].map((k) => propertyImage(i + k * 3, propertyType)),
      contactName: owner.name,
      contactPhone: owner.phone,
      postedBy: source === 'admin' ? 'builder' : ['owner', 'agent', 'owner'][i % 3],
      status,
      rejectionReason: status === 'rejected' ? REJECT_REASONS[i % REJECT_REASONS.length] : null,
      isFeatured,
      source,
      views,
      reviewedAt: reviewed,
      extraDetails: {},
      createdAt: created,
      updatedAt: reviewed ?? created,
      owner: { id: owner.id, name: owner.name, email: owner.email, phone: owner.phone },
      reviewedBy: status === 'pending' ? null : DEMO_NAME,
    }
  })
}

/* ── enquiries ───────────────────────────────────────────────────── */

export interface DemoEnquiry {
  id: number
  name: string
  email: string
  phone: string
  message: string
  createdAt: string
  source: EnquirySource
  propertyId: number | null
  /** For leads without a property (contact, career, community) */
  title: string
}

const LEADS: [string, EnquirySource, number | null, string, number][] = [
  ['Ganesh P', 'property', 106, 'Is the villa still available? I would like to visit this weekend.', 0],
  ['Nithya R', 'property', 107, 'Please share the floor plan and the final price.', 0],
  ['Sanjay M', 'property', 108, 'Is the rent negotiable for a 2-year lease?', 1],
  ['Revathi K', 'contact', null, 'I want to list five flats from our new project. Who should I talk to?', 1],
  ['Bharath S', 'property', 110, 'Can I get the showroom from next month?', 2],
  ['Farida B', 'career', null, 'Applying for the Field Sales Executive role. Resume attached by email.', 2],
  ['Prakash T', 'community', null, 'Please call me back about the Adyar flat in the community post.', 3],
  ['Janani V', 'property', 111, 'Is the house Vastu compliant? Any pending property tax?', 4],
  ['Mani A', 'property', 115, 'Looking for a family rental. Is parking included?', 5],
  ['Swetha L', 'contact', null, 'Your site shows a wrong locality on my listing. Please fix it.', 6],
  ['Kumaravel D', 'property', 120, 'Interested in the gated villa. What is the maintenance charge?', 7],
  ['Aishwarya N', 'career', null, 'Applying for the Content Writer (Tamil + English) position.', 9],
  ['Ravi Shankar', 'property', 113, 'Is the plot DTCP approved? Need loan details.', 11],
  ['Pooja G', 'community', null, 'Want a call about the Velachery post — budget is 80 lakhs.', 13],
  ['Dinesh K', 'property', 106, 'Can we schedule a video tour of the ECR villa?', 16],
  ['Shalini M', 'property', 114, 'Is the duplex ready to move?', 20],
]

export function makeEnquiries(): DemoEnquiry[] {
  return LEADS.map(([name, source, propertyId, message, days], i) => ({
    id: 501 + i,
    name,
    email: `${name.split(' ')[0].toLowerCase()}${i}@example.com`,
    phone: `97${String(10000000 + i * 4471).padStart(8, '0')}`.replace(/(\d{5})(\d{5})/, '$1 $2'),
    message,
    createdAt: ago(days, (i * 3) % 9),
    source,
    propertyId,
    title: source === 'contact' ? 'Contact Us' : source === 'career' ? 'Job application' : source === 'community' ? 'Community callback' : '',
  }))
}

/* ── community ───────────────────────────────────────────────────── */

export interface DemoPost {
  id: number
  userId: number
  title: string
  description: string
  imageUrl: string
  propertyId: number | null
  status: PropertyStatus
  rejectionReason: string | null
  createdAt: string
  updatedAt: string
}

export interface DemoComment {
  id: number
  postId: number
  userId: number
  parentId: number | null
  message: string
  createdAt: string
}

const POSTS: [string, string, number, number | null, PropertyStatus, number, string][] = [
  ['Looking for a 2 BHK in Velachery under 80L', 'Family of four, need a place close to schools and the MRTS station. Any leads?', 11, null, 'pending', 0, 'apartment'],
  ['Selling my parents’ house in Mylapore', 'Well-maintained independent house near Kapaleeshwarar temple. Direct owner, no brokers.', 18, 111, 'pending', 1, 'independent_house'],
  ['Rental tips for OMR newcomers?', 'Moving from Bengaluru next month for work at Sholinganallur. Which areas are good for families?', 13, null, 'approved', 2, 'apartment'],
  ['ECR villa open house this Sunday', 'Come see the villa from 10 am to 1 pm. Refreshments provided.', 10, 106, 'approved', 4, 'villa'],
  ['How long does a DTCP approval take?', 'Bought a plot in Tambaram, the layout approval is still pending. Anyone with experience?', 14, null, 'approved', 6, 'plot'],
  ['Adyar 3 BHK — rent reduced', 'The owner has reduced the rent for quick occupancy. Family preferred.', 22, 115, 'approved', 9, 'apartment'],
  ['Cheap flats, call now!!!', 'Best rates guaranteed, contact agent. Limited offer.', 19, null, 'rejected', 7, 'apartment'],
]

export function makeCommunity(): { posts: DemoPost[]; comments: DemoComment[] } {
  const posts = POSTS.map<DemoPost>(([title, description, userId, propertyId, status, days, kind], i) => ({
    id: 301 + i,
    userId,
    title,
    description,
    imageUrl: propertyImage(i + 4, kind),
    propertyId,
    status,
    rejectionReason: status === 'rejected' ? 'Promotional spam is not allowed in the community feed.' : null,
    createdAt: ago(days, i),
    updatedAt: ago(days, i),
  }))
  const comments: DemoComment[] = [
    { id: 701, postId: 303, userId: 16, parentId: null, message: 'Perungudi and Thoraipakkam are good, rents are lower than Sholinganallur.', createdAt: ago(1, 4) },
    { id: 702, postId: 303, userId: 13, parentId: 701, message: 'Thanks! Is traffic bad there in the mornings?', createdAt: ago(1, 2) },
    { id: 703, postId: 303, userId: 21, parentId: null, message: 'Try Navalur too, lots of new gated communities.', createdAt: ago(0, 20) },
    { id: 704, postId: 304, userId: 12, parentId: null, message: 'Is the garden maintained by an association?', createdAt: ago(3, 6) },
    { id: 705, postId: 305, userId: 20, parentId: null, message: 'Took about 6 months for us in Medavakkam.', createdAt: ago(5, 1) },
    { id: 706, postId: 306, userId: 15, parentId: null, message: 'What is the new rent?', createdAt: ago(8, 3) },
    { id: 707, postId: 306, userId: 22, parentId: 706, message: '₹42,000 per month, maintenance included.', createdAt: ago(8, 1) },
  ]
  return { posts, comments }
}

/* ── site content ────────────────────────────────────────────────── */

export interface DemoBuilder {
  id: number
  name: string
  logo: string
  operatingAreas: string
  totalProjects: number
  ongoingProjects: number
  link: string
  isActive: boolean
  createdAt: string
}

export function makeBuilders(): DemoBuilder[] {
  const list: [string, string, string, number, number][] = [
    ['Coromandel Homes', 'CH', 'OMR, ECR, Sholinganallur', 14, 3],
    ['Marina Constructions', 'MC', 'Adyar, Besant Nagar, Thiruvanmiyur', 9, 2],
    ['Kaveri Developers', 'KD', 'Porur, Valasaravakkam', 11, 4],
    ['Chola Realty', 'CR', 'Tambaram, Medavakkam, Pallikaranai', 7, 1],
    ['Anna Nagar Builders', 'AB', 'Anna Nagar, Kilpauk, Mogappair', 6, 2],
  ]
  return list.map(([name, ini, areas, total, ongoing], i) => ({
    id: 41 + i,
    name,
    logo: logoImage(ini, WALLS[i % WALLS.length]),
    operatingAreas: areas,
    totalProjects: total,
    ongoingProjects: ongoing,
    link: '',
    isActive: i !== 4,
    createdAt: ago(60 - i * 7),
  }))
}

export interface DemoYoutube {
  id: number
  title: string
  youtubeUrl: string
  description: string
  category: string
  isActive: boolean
  createdAt: string
}

export function makeYoutube(): DemoYoutube[] {
  return [
    { id: 61, title: 'ECR luxury villa — full walkthrough', youtubeUrl: 'https://www.youtube.com/watch?v=demo-video-1', description: 'Sample virtual tour shown in demo mode.', category: 'Virtual Tours', isActive: true, createdAt: ago(5) },
    { id: 62, title: 'Buying your first flat in Chennai', youtubeUrl: 'https://www.youtube.com/watch?v=demo-video-2', description: 'Tips on loans, registration and stamp duty.', category: 'Buyer Guides', isActive: true, createdAt: ago(12) },
    { id: 63, title: 'OMR locality review 2026', youtubeUrl: 'https://www.youtube.com/watch?v=demo-video-3', description: 'Rents, schools and traffic along the IT corridor.', category: 'Locality Reviews', isActive: false, createdAt: ago(20) },
  ]
}

export interface DemoContent {
  id: string
  sectionKey: string
  title: string
  subtitle: string
  imageUrl: string
  link: string
  isActive: boolean
  sortOrder: number
  createdAt: string
}

export function makeContent(): DemoContent[] {
  const item = (sectionKey: string, n: number, title: string, subtitle: string, link = '', imageUrl = '', isActive = true): DemoContent => ({
    id: `${sectionKey}-demo-${n}`, sectionKey, title, subtitle, imageUrl, link, isActive, sortOrder: n, createdAt: ago(n + 2),
  })
  return [
    item('top_banners', 1, 'Find your dream home in Chennai', 'Verified listings across 100+ localities', '/', bannerImage('Find your dream home', '#8e0e15', '#c8232c')),
    item('top_banners', 2, 'Sell faster with MadrasVeedu', 'Post your property free — reviewed within 24 hours', '/post', bannerImage('Sell faster, post free', '#3d2529', '#b5121b')),
    item('ads', 1, 'Luxury villa with private garden on ECR', '4 BHK · ₹5.2 Cr · ECR Injambakkam', '/property/106', propertyImage(5, 'villa')),
    item('ads', 2, 'Premium office space, plug and play', 'Office · ₹1.65 Lac/month · Nungambakkam', '/property/109', propertyImage(8, 'commercial_office')),
    item('careers', 1, 'Field Sales Executive', 'Chennai · Full time · 1–3 years experience', 'mailto:careers@example.com'),
    item('careers', 2, 'Content Writer (Tamil + English)', 'Remote / Chennai · Full time', 'mailto:careers@example.com'),
    item('blogs', 1, 'Stamp duty and registration charges in Tamil Nadu', 'A plain-language guide for first-time buyers', 'https://example.com/blog/stamp-duty'),
    item('blogs', 2, '5 fast-growing localities along OMR', 'Where prices are rising and why', 'https://example.com/blog/omr'),
    item('guide', 1, 'How to verify a patta', 'Check land records online in a few minutes', 'https://example.com/guide/patta'),
    item('guide', 2, 'Renting checklist', 'Agreement, deposit, and move-in inspection', 'https://example.com/guide/renting'),
  ]
}
