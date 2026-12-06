export const LISTING_TYPES = ['sale', 'rent'] as const;
export const PROPERTY_TYPES = [
  'apartment',
  'independent_house',
  'villa',
  'plot',
  'commercial_office',
  'commercial_shop',
] as const;
export const FURNISHING = ['unfurnished', 'semi_furnished', 'fully_furnished'] as const;
export const POSTED_BY = ['owner', 'agent', 'builder'] as const;

export type PropertyStatus = 'pending' | 'approved' | 'rejected';

export interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  role: 'user' | 'admin' | 'super_admin';
  status: 'active' | 'blocked';
  created_at: string;
}

export interface PropertyRow {
  id: number;
  user_id: number;
  title: string;
  description: string;
  listing_type: string;
  property_type: string;
  bhk: number | null;
  bathrooms: number | null;
  area_sqft: number;
  price: number;
  locality: string;
  city: string;
  address: string;
  furnishing: string;
  amenities: string;
  images: string;
  contact_name: string;
  contact_phone: string;
  posted_by: string;
  status: PropertyStatus;
  rejection_reason: string | null;
  is_featured: number;
  source: string;
  views: number;
  reviewed_by: number | null;
  reviewed_at: string | null;
  extra_details?: string;
  created_at: string;
  updated_at: string;
}

function parseList(json: string): string[] {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

function parseObject(json?: string): Record<string, unknown> {
  if (!json) return {};
  try {
    const v: unknown = JSON.parse(json);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function toPublicUser(u: Pick<UserRow, 'id' | 'name' | 'email' | 'phone' | 'role' | 'created_at'>) {
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, createdAt: u.created_at };
}

/** Maps a DB row to the API shape. Contact phone is only included when `withContact` is true. */
export function toProperty(r: PropertyRow, opts: { withContact?: boolean } = {}) {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    description: r.description,
    listingType: r.listing_type,
    propertyType: r.property_type,
    bhk: r.bhk,
    bathrooms: r.bathrooms,
    areaSqft: r.area_sqft,
    price: r.price,
    locality: r.locality,
    city: r.city,
    address: r.address,
    furnishing: r.furnishing,
    amenities: parseList(r.amenities),
    images: parseList(r.images),
    contactName: r.contact_name,
    contactPhone: opts.withContact ? r.contact_phone : null,
    postedBy: r.posted_by,
    status: r.status,
    rejectionReason: r.rejection_reason,
    isFeatured: r.is_featured === 1,
    source: r.source,
    views: r.views,
    reviewedAt: r.reviewed_at,
    extraDetails: parseObject(r.extra_details),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function imageList(r: Pick<PropertyRow, 'images'>): string[] {
  return parseList(r.images);
}
