import type { Property } from './types'

/** Indian style price: ₹85 Lac, ₹1.25 Cr, ₹32,000/month */
export function formatPrice(price: number, listingType?: string): string {
  let text: string
  if (price >= 1_00_00_000) text = `₹${trim(price / 1_00_00_000)} Cr`
  else if (price >= 1_00_000) text = `₹${trim(price / 1_00_000)} Lac`
  else text = `₹${price.toLocaleString('en-IN')}`
  return listingType === 'rent' ? `${text}/month` : text
}

const trim = (n: number) => (Math.round(n * 100) / 100).toString()

export const PROPERTY_TYPE_LABEL: Record<string, string> = {
  apartment: 'Apartment',
  independent_house: 'Independent House',
  villa: 'Villa',
  plot: 'Plot / Land',
  commercial_office: 'Office Space',
  commercial_shop: 'Shop / Showroom',
}

export const FURNISHING_LABEL: Record<string, string> = {
  unfurnished: 'Unfurnished',
  semi_furnished: 'Semi-Furnished',
  fully_furnished: 'Fully Furnished',
}

export const POSTED_BY_LABEL: Record<string, string> = {
  owner: 'Owner',
  agent: 'Agent',
  builder: 'Builder',
}

export function headline(p: Pick<Property, 'bhk' | 'propertyType' | 'listingType'>): string {
  const type = PROPERTY_TYPE_LABEL[p.propertyType] ?? p.propertyType
  const bhk = p.bhk ? `${p.bhk} BHK ` : ''
  return `${bhk}${type} for ${p.listingType === 'rent' ? 'Rent' : 'Sale'}`
}

export function pricePerSqft(p: Pick<Property, 'price' | 'areaSqft' | 'listingType'>): string | null {
  if (p.listingType === 'rent' || !p.areaSqft) return null
  return `₹${Math.round(p.price / p.areaSqft).toLocaleString('en-IN')}/sq.ft`
}

/** SQLite "YYYY-MM-DD HH:MM:SS" (UTC) → "12 Nov 2026" */
export function formatDate(value: string | null | undefined): string {
  if (!value) return ''
  const d = new Date(value.replace(' ', 'T') + (value.endsWith('Z') ? '' : 'Z'))
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function timeAgo(value: string): string {
  const d = new Date(value.replace(' ', 'T') + 'Z')
  const mins = Math.round((Date.now() - d.getTime()) / 60000)
  if (mins < 60) return `${Math.max(1, mins)} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`
  return formatDate(value)
}
