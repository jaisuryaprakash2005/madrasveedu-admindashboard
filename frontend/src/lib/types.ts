export type ListingType = 'sale' | 'rent'
export type PropertyStatus = 'pending' | 'approved' | 'rejected'

export interface User {
  id: number
  name: string
  email: string
  phone: string
  role: 'user' | 'admin' | 'super_admin'
  createdAt: string
}

export interface AdminAccount {
  id: number
  name: string
  email: string
  phone: string
  role: 'admin' | 'super_admin'
  status: 'active' | 'blocked'
  createdAt: string
}

export interface Property {
  id: number
  userId: number
  title: string
  description: string
  listingType: ListingType
  propertyType: string
  bhk: number | null
  bathrooms: number | null
  areaSqft: number
  price: number
  locality: string
  city: string
  address: string
  furnishing: string
  amenities: string[]
  images: string[]
  contactName: string
  contactPhone: string | null
  postedBy: string
  status: PropertyStatus
  rejectionReason: string | null
  isFeatured: boolean
  source: string
  views: number
  reviewedAt: string | null
  extraDetails?: Record<string, unknown>
  createdAt: string
  updatedAt: string
  isOwner?: boolean
  isShortlisted?: boolean
}

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pages: number
}

export interface Enquiry {
  id: number
  name: string
  email: string
  phone: string
  message: string
  createdAt: string
  propertyId: number
  propertyTitle: string
}

/** Property as the admin API returns it — includes the owner and reviewer. */
export interface AdminProperty extends Property {
  owner: { id: number; name: string | null; email: string | null; phone: string | null }
  reviewedBy: string | null
  enquiries?: number
}

export interface AdminUser extends User {
  status: 'active' | 'blocked'
  totalListings: number
  liveListings: number
  pendingListings: number
}

export type EnquirySource = 'property' | 'contact' | 'career' | 'community'

export interface AdminEnquiry {
  id: number
  name: string
  email: string
  phone: string
  message: string
  createdAt: string
  source?: EnquirySource
  /** null for Contact Us and community-callback leads */
  propertyId: number | null
  propertyTitle: string
  propertyLocality: string
  ownerName: string | null
  ownerPhone: string | null
}

export interface CommunityPostItem {
  id: number
  userId: number
  authorName: string
  authorEmail: string
  title: string
  description: string
  imageUrl: string
  propertyId: number | null
  propertyTitle: string | null
  propertyLocality: string | null
  propertyCity: string | null
  status: PropertyStatus
  rejectionReason: string | null
  createdAt: string
  updatedAt: string
}

export interface DashboardStats {
  properties: { pending: number; approved: number; rejected: number; total: number }
  community?: { pending: number; approved: number; rejected: number; total: number }
  bySource: { website: number; app: number; admin: number }
  byType: { propertyType: string; count: number }[]
  byLocality: { locality: string; count: number }[]
  users: number
  blockedUsers: number
  enquiries: number
  featured: number
  last7Days: { day: string; count: number }[]
  oldestPending: Property[]
  recentProperties: Property[]
  recentUsers: { id: number; name: string; email: string; phone: string; status: string; createdAt: string }[]
  recentEnquiries: { id: number; name: string; phone: string; propertyId: number | null; propertyTitle: string; createdAt: string }[]
}
