/**
 * In-browser stand-in for MV-Admin/backend, used only in demo mode.
 * It answers the same paths with the same response shapes, keeps changes in memory
 * (approve, reject, delete, add… all work) and resets when the page is reloaded.
 */
import { ApiError, getToken } from '../api'
import type { AdminProperty, AdminUser, DashboardStats, PropertyStatus } from '../types'
import { DEMO_EMAIL, DEMO_PASSWORD, DEMO_TOKEN } from './config'
import {
  makeBuilders, makeCommunity, makeContent, makeEnquiries, makeProperties, makeUsers, makeYoutube,
  propertyImage, stamp, toAdminAccount,
  type DemoBuilder, type DemoComment, type DemoContent, type DemoEnquiry, type DemoPost, type DemoUser, type DemoYoutube,
} from './data'

interface Store {
  users: DemoUser[]
  properties: AdminProperty[]
  enquiries: DemoEnquiry[]
  posts: DemoPost[]
  comments: DemoComment[]
  builders: DemoBuilder[]
  youtube: DemoYoutube[]
  content: DemoContent[]
  nextId: number
}

let store: Store | null = null
function db(): Store {
  if (!store) {
    const users = makeUsers()
    const { posts, comments } = makeCommunity()
    store = {
      users,
      properties: makeProperties(users),
      enquiries: makeEnquiries(),
      posts,
      comments,
      builders: makeBuilders(),
      youtube: makeYoutube(),
      content: makeContent(),
      nextId: 1000,
    }
  }
  return store
}

const now = () => stamp(new Date())
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
type Body = Record<string, unknown>

function page<T>(all: T[], qs: URLSearchParams, defLimit: number) {
  const limit = Math.max(1, Number(qs.get('limit')) || defLimit)
  const p = Math.max(1, Number(qs.get('page')) || 1)
  return { items: all.slice((p - 1) * limit, p * limit), total: all.length, page: p, pages: Math.max(1, Math.ceil(all.length / limit)) }
}
const has = (q: string, ...fields: (string | null | undefined)[]) =>
  fields.some((f) => (f ?? '').toLowerCase().includes(q.toLowerCase()))
const byNewest = <T extends { createdAt: string; id: number | string }>(a: T, b: T) =>
  b.createdAt.localeCompare(a.createdAt) || String(b.id).localeCompare(String(a.id))

function notFound(what: string): never {
  throw new ApiError(404, `${what} not found`)
}
function bad(message: string): never {
  throw new ApiError(400, message)
}

/* ── lookups ─────────────────────────────────────────────────────── */
const me = () => db().users.find((u) => u.email === DEMO_EMAIL)!
const userById = (id: number) => db().users.find((u) => u.id === id)
const propById = (id: number) => db().properties.find((p) => p.id === id) ?? notFound('Property')
const postById = (id: number) => db().posts.find((p) => p.id === id) ?? notFound('Community post')

const publicUser = (u: DemoUser) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, createdAt: u.createdAt })

function propOut(p: AdminProperty): AdminProperty {
  const o = userById(p.userId)
  return {
    ...p,
    owner: { id: p.userId, name: o?.name ?? null, email: o?.email ?? null, phone: o?.phone ?? null },
    enquiries: db().enquiries.filter((e) => e.propertyId === p.id).length,
  }
}

function postOut(c: DemoPost) {
  const u = userById(c.userId)
  const p = c.propertyId ? db().properties.find((x) => x.id === c.propertyId) : undefined
  return {
    ...c,
    authorName: u?.name ?? 'User',
    authorEmail: u?.email ?? '',
    propertyTitle: p?.title ?? null,
    propertyLocality: p?.locality ?? null,
    propertyCity: p?.city ?? null,
    commentCount: db().comments.filter((x) => x.postId === c.id).length,
  }
}

function commentOut(c: DemoComment) {
  const u = userById(c.userId)
  const post = db().posts.find((p) => p.id === c.postId)
  return {
    ...c,
    postTitle: post?.title ?? `Post #${c.postId}`,
    postImageUrl: post?.imageUrl ?? '',
    authorName: u?.name ?? 'User',
    authorUsername: u ? u.email.split('@')[0] : '',
    authorEmail: u?.email ?? '',
    authorStatus: u?.status ?? 'active',
  }
}

function counts<T extends { status: PropertyStatus }>(list: T[]) {
  const c = { pending: 0, approved: 0, rejected: 0, total: list.length }
  for (const x of list) c[x.status]++
  return c
}

/* ── handlers ────────────────────────────────────────────────────── */

function stats(): DashboardStats {
  const s = db()
  const props = s.properties
  const bySource = { website: 0, app: 0, admin: 0 }
  for (const p of props) if (p.source in bySource) bySource[p.source as keyof typeof bySource]++
  const tally = (key: (p: AdminProperty) => string) => {
    const m = new Map<string, number>()
    for (const p of props) m.set(key(p), (m.get(key(p)) ?? 0) + 1)
    return [...m].sort((a, b) => b[1] - a[1])
  }
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.now() - (6 - i) * 86_400_000).toISOString().slice(0, 10)
    return { day, count: props.filter((p) => p.createdAt.startsWith(day)).length }
  })
  const users = s.users.filter((u) => u.role === 'user')
  return {
    properties: counts(props),
    community: counts(s.posts),
    bySource,
    byType: tally((p) => p.propertyType).map(([propertyType, count]) => ({ propertyType, count })),
    byLocality: tally((p) => p.locality).slice(0, 6).map(([locality, count]) => ({ locality, count })),
    users: users.length,
    blockedUsers: users.filter((u) => u.status === 'blocked').length,
    enquiries: s.enquiries.length,
    featured: props.filter((p) => p.isFeatured).length,
    last7Days,
    oldestPending: props.filter((p) => p.status === 'pending').sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 5).map(propOut),
    recentProperties: [...props].sort(byNewest).slice(0, 5).map(propOut),
    recentUsers: [...users].sort(byNewest).slice(0, 5).map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, status: u.status, createdAt: u.createdAt })),
    recentEnquiries: [...s.enquiries].sort(byNewest).slice(0, 5).map((e) => ({
      id: e.id, name: e.name, phone: e.phone, propertyId: e.propertyId,
      propertyTitle: e.propertyId ? (s.properties.find((p) => p.id === e.propertyId)?.title ?? 'Property') : e.title,
      createdAt: e.createdAt,
    })),
  }
}

async function filesToUrls(body: unknown, field: string): Promise<string[]> {
  if (!(body instanceof FormData)) return []
  return body.getAll(field).filter((f): f is File => f instanceof File).map((f) => URL.createObjectURL(f))
}

function propertyRoutes(method: string, parts: string[], qs: URLSearchParams, body: Body) {
  const s = db()
  if (parts.length === 0 && method === 'GET') {
    const status = qs.get('status') ?? 'pending'
    const source = qs.get('source')
    const q = qs.get('q')
    let list = s.properties.filter((p) => (status === 'all' || p.status === status) && (!source || p.source === source))
    if (q) list = list.filter((p) => String(p.id) === q || has(q, p.title, p.locality, userById(p.userId)?.name, userById(p.userId)?.email))
    list = status === 'pending' ? [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id)
    const r = page(list, qs, 20)
    return { ...r, items: r.items.map(propOut) }
  }
  if (parts.length === 0 && method === 'POST') {
    const admin = me()
    const t = now()
    const images = (body.images as string[] | undefined) ?? []
    const p: AdminProperty = {
      id: s.nextId++,
      userId: admin.id,
      title: String(body.title ?? 'Untitled property'),
      description: String(body.description ?? ''),
      listingType: body.listingType === 'rent' ? 'rent' : 'sale',
      propertyType: String(body.propertyType ?? 'apartment'),
      bhk: body.bhk == null || body.bhk === '' ? null : Number(body.bhk),
      bathrooms: body.bathrooms == null || body.bathrooms === '' ? null : Number(body.bathrooms),
      areaSqft: Number(body.areaSqft) || 0,
      price: Number(body.price) || 0,
      locality: String(body.locality ?? ''),
      city: String(body.city ?? 'Chennai'),
      address: String(body.address ?? ''),
      furnishing: String(body.furnishing ?? 'unfurnished'),
      amenities: (body.amenities as string[] | undefined) ?? [],
      images: images.length ? images : [propertyImage(s.nextId, String(body.propertyType ?? 'apartment'))],
      contactName: String(body.contactName ?? admin.name),
      contactPhone: String(body.contactPhone ?? admin.phone),
      postedBy: String(body.postedBy ?? 'builder'),
      status: 'approved',
      rejectionReason: null,
      isFeatured: false,
      source: 'admin',
      views: 0,
      reviewedAt: t,
      extraDetails: (body.extraDetails as Record<string, unknown> | undefined) ?? {},
      createdAt: t,
      updatedAt: t,
      owner: { id: admin.id, name: admin.name, email: admin.email, phone: admin.phone },
      reviewedBy: admin.name,
    }
    s.properties.unshift(p)
    return { property: propOut(p), message: 'Property published live. (Demo mode — not saved to a database.)' }
  }
  const id = Number(parts[0])
  const p = propById(id)
  const action = parts[1]
  if (!action && method === 'GET') return { property: propOut(p) }
  if (!action && method === 'DELETE') {
    s.properties = s.properties.filter((x) => x.id !== id)
    return { message: 'Property deleted' }
  }
  const t = now()
  if (!action && method === 'PATCH') {
    const { owner: _o, id: _i, ...rest } = body as Partial<AdminProperty>
    Object.assign(p, rest, { updatedAt: t })
    return { property: propOut(p), message: 'Property details updated' }
  }
  if (action === 'approve') Object.assign(p, { status: 'approved', rejectionReason: null, reviewedAt: t, reviewedBy: me().name, updatedAt: t })
  else if (action === 'reject') {
    const reason = String(body.reason ?? '').trim()
    if (reason.length < 5) bad('Please give the owner a reason (at least 5 characters)')
    Object.assign(p, { status: 'rejected', rejectionReason: reason, isFeatured: false, reviewedAt: t, reviewedBy: me().name, updatedAt: t })
  } else if (action === 'feature') {
    if (body.isFeatured && p.status !== 'approved') bad('Only live (approved) properties can be featured')
    Object.assign(p, { isFeatured: !!body.isFeatured, updatedAt: t })
  } else if (action === 'reset') Object.assign(p, { status: 'pending', rejectionReason: null, reviewedAt: null, reviewedBy: null, updatedAt: t })
  else notFound('Route')
  const msg = { approve: 'Property approved and now live', reject: 'Property rejected', reset: 'Property reset to pending' }[action as string]
  return { property: propOut(p), ...(msg ? { message: msg } : {}) }
}

function communityRoutes(method: string, parts: string[], qs: URLSearchParams, body: Body) {
  const s = db()
  if (parts[0] === 'stats') return counts(s.posts)
  if (parts[0] === 'enquiries') {
    if (parts.length === 1 && method === 'GET') {
      const postId = Number(qs.get('postId')) || null
      const q = qs.get('q')
      let list = s.comments.filter((c) => !postId || c.postId === postId).map(commentOut)
      if (q) list = list.filter((c) => has(q, c.message, c.authorName, c.authorEmail, c.postTitle))
      return page(list.sort(byNewest), qs, 25)
    }
    const cid = Number(parts[1])
    const c = s.comments.find((x) => x.id === cid) ?? notFound('Comment')
    if (method === 'DELETE') {
      s.comments = s.comments.filter((x) => x.id !== cid && x.parentId !== cid)
      return { message: 'Comment deleted' }
    }
    if (parts[2] === 'report') {
      const out = ['Comment reported']
      if (body.deleteComment !== false) {
        s.comments = s.comments.filter((x) => x.id !== cid && x.parentId !== cid)
        out.push('deleted')
      }
      if (body.blockUser) {
        const u = userById(c.userId)
        if (u) u.status = 'blocked'
        out.push(`User ID #${c.userId} blocked`)
      }
      return { message: out.join(' & ') }
    }
    notFound('Route')
  }
  if (parts.length === 0 && method === 'GET') {
    const status = qs.get('status') ?? 'pending'
    const q = qs.get('q')
    let list = s.posts.filter((p) => status === 'all' || p.status === status).map(postOut)
    if (q) list = list.filter((p) => has(q, p.title, p.authorName, p.authorEmail))
    list = status === 'pending' ? list.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : list.sort(byNewest)
    return page(list, qs, 20)
  }
  const id = Number(parts[0])
  const post = postById(id)
  const action = parts[1]
  const t = now()
  if (!action && method === 'DELETE') {
    s.posts = s.posts.filter((p) => p.id !== id)
    s.comments = s.comments.filter((c) => c.postId !== id)
    return { message: 'Post deleted' }
  }
  if (!action && method === 'PATCH') {
    const title = String(body.title ?? '').trim()
    if (title.length < 3) bad('Title must be at least 3 characters')
    Object.assign(post, { title, description: String(body.description ?? ''), propertyId: body.propertyId ? Number(body.propertyId) : null, updatedAt: t })
    return { post: postOut(post), message: 'Community post updated' }
  }
  if (action === 'enquiries' && method === 'POST') {
    const message = String(body.message ?? '').trim()
    if (!message) bad('Please enter a comment or reply')
    const c: DemoComment = { id: s.nextId++, postId: id, userId: me().id, parentId: body.parentId ? Number(body.parentId) : null, message, createdAt: t }
    s.comments.push(c)
    return { item: commentOut(c), message: 'Reply posted' }
  }
  if (action === 'approve') {
    Object.assign(post, { status: 'approved', rejectionReason: null, updatedAt: t })
    return { message: 'Post approved' }
  }
  if (action === 'reject') {
    const reason = String(body.reason ?? '').trim()
    if (reason.length < 5) bad('Reason must be at least 5 characters')
    Object.assign(post, { status: 'rejected', rejectionReason: reason, updatedAt: t })
    return { message: 'Post rejected' }
  }
  if (action === 'report') {
    const reason = String(body.reason ?? '').trim()
    if (reason.length < 5) bad('Reason must be at least 5 characters')
    const remove = body.removeFromFeed !== false
    Object.assign(post, { status: remove ? 'rejected' : post.status, rejectionReason: `Reported: ${reason}`, updatedAt: t })
    return { post: postOut(post), message: remove ? 'Post reported and removed from Community feed' : 'Post flagged for review' }
  }
  if (action === 'reset') {
    Object.assign(post, { status: 'pending', rejectionReason: null, updatedAt: t })
    return { message: 'Post reset to pending' }
  }
  notFound('Route')
}

function userRoutes(method: string, parts: string[], qs: URLSearchParams, body: Body) {
  const s = db()
  if (parts.length === 0 && method === 'GET') {
    const q = qs.get('q')
    let list = [...s.users].sort(byNewest)
    if (q) list = list.filter((u) => has(q, u.name, u.email, u.phone))
    const r = page(list, qs, 25)
    return {
      ...r,
      items: r.items.map<AdminUser>((u) => {
        const mine = s.properties.filter((p) => p.userId === u.id)
        return {
          ...publicUser(u), status: u.status, totalListings: mine.length,
          liveListings: mine.filter((p) => p.status === 'approved').length,
          pendingListings: mine.filter((p) => p.status === 'pending').length,
        }
      }),
    }
  }
  const u = userById(Number(parts[0])) ?? notFound('User')
  if (u.id === me().id) bad("You can't block your own account")
  if (u.role !== 'user') bad("Admin accounts can't be blocked here")
  u.status = body.status === 'blocked' ? 'blocked' : 'active'
  return { message: u.status === 'blocked' ? 'User blocked' : 'User unblocked' }
}

function adminRoutes(method: string, parts: string[], body: Body) {
  const s = db()
  if (parts.length === 0 && method === 'GET') {
    const admins = s.users.filter((u) => u.role !== 'user')
    admins.sort((a, b) => Number(b.role === 'super_admin') - Number(a.role === 'super_admin') || b.createdAt.localeCompare(a.createdAt))
    return { items: admins.map(toAdminAccount) }
  }
  if (parts.length === 0 && method === 'POST') {
    const email = String(body.email ?? '').trim().toLowerCase()
    if (String(body.name ?? '').trim().length < 2) bad('Name is required')
    if (!/^\S+@\S+\.\S+$/.test(email)) bad('Enter a valid email')
    if (String(body.password ?? '').length < 6) bad('Password must be at least 6 characters')
    if (s.users.some((u) => u.email === email)) throw new ApiError(409, 'An account with this email already exists')
    const u: DemoUser = {
      id: s.nextId++, name: String(body.name).trim(), email, phone: String(body.phone ?? ''),
      role: body.role === 'super_admin' ? 'super_admin' : 'admin', status: 'active', createdAt: now(),
    }
    s.users.push(u)
    return { item: toAdminAccount(u) }
  }
  const u = userById(Number(parts[0]))
  if (!u || u.role === 'user') notFound('Admin')
  if (u.id === me().id) bad("You can't change your own account")
  if (method === 'DELETE') {
    s.users = s.users.filter((x) => x.id !== u.id)
    return { deleted: true }
  }
  if (parts[1] === 'role') {
    u.role = body.role === 'super_admin' ? 'super_admin' : 'admin'
    return { role: u.role }
  }
  if (parts[1] === 'status') {
    u.status = body.status === 'blocked' ? 'blocked' : 'active'
    return { status: u.status }
  }
  notFound('Route')
}

function enquiryList(qs: URLSearchParams) {
  const s = db()
  const source = qs.get('source') ?? 'all'
  const q = qs.get('q')
  const c = { all: s.enquiries.length, property: 0, contact: 0, career: 0, community: 0 }
  for (const e of s.enquiries) c[e.source]++
  let list = s.enquiries.filter((e) => source === 'all' || e.source === source).map((e) => {
    const p = e.propertyId ? s.properties.find((x) => x.id === e.propertyId) : undefined
    const owner = p ? userById(p.userId) : undefined
    return {
      id: e.id, name: e.name, email: e.email, phone: e.phone, message: e.message, createdAt: e.createdAt, source: e.source,
      propertyId: p?.id ?? null, propertyTitle: p?.title ?? (e.title || 'Deleted property'), propertyLocality: p?.locality ?? '',
      ownerName: owner?.name ?? null, ownerPhone: owner?.phone ?? null,
    }
  })
  if (q) list = list.filter((e) => has(q, e.name, e.phone, e.email, e.message, e.propertyTitle))
  return { ...page(list.sort(byNewest), qs, 25), counts: c }
}

async function contentRoutes(method: string, parts: string[], body: unknown) {
  const s = db()
  const b = (body ?? {}) as Body
  const [section, a, c] = parts

  if (section === 'builders') {
    if (a === 'upload-logo') {
      const [url] = await filesToUrls(body, 'logo')
      return { url: url ?? '' }
    }
    if (!a && method === 'GET') return { items: [...s.builders].sort((x, y) => y.id - x.id) }
    if (!a && method === 'POST') {
      if (String(b.name ?? '').trim().length < 2) bad('Builder name is required')
      const item: DemoBuilder = {
        id: s.nextId++, name: String(b.name).trim(), logo: String(b.logo ?? ''), operatingAreas: String(b.operatingAreas ?? ''),
        totalProjects: 0, ongoingProjects: 0, link: String(b.link ?? ''), isActive: true, createdAt: now(),
      }
      s.builders.push(item)
      return { item }
    }
    const item = s.builders.find((x) => x.id === Number(a)) ?? notFound('Builder')
    if (method === 'DELETE') {
      s.builders = s.builders.filter((x) => x !== item)
      return { deleted: true }
    }
    if (c === 'status') {
      item.isActive = !!b.isActive
      return { isActive: item.isActive }
    }
    Object.assign(item, b)
    return { logo: item.logo }
  }

  if (section === 'youtube-links') {
    if (!a && method === 'GET') return { items: [...s.youtube].sort((x, y) => y.id - x.id) }
    if (!a && method === 'POST') {
      if (String(b.title ?? '').trim().length < 3) bad('Title is required')
      if (String(b.youtubeUrl ?? '').trim().length < 10) bad('YouTube URL is required')
      const item: DemoYoutube = {
        id: s.nextId++, title: String(b.title).trim(), youtubeUrl: String(b.youtubeUrl).trim(), description: String(b.description ?? ''),
        category: String(b.category || 'Virtual Tours'), isActive: true, createdAt: now(),
      }
      s.youtube.push(item)
      return { item }
    }
    const item = s.youtube.find((x) => x.id === Number(a)) ?? notFound('YouTube link')
    if (method === 'DELETE') {
      s.youtube = s.youtube.filter((x) => x !== item)
      return { deleted: true }
    }
    item.isActive = !!b.isActive
    return { isActive: item.isActive }
  }

  if (section === 'content' && a) {
    const out = (x: DemoContent) => ({ ...x, active: x.isActive })
    if (!c && method === 'GET') {
      return { items: s.content.filter((x) => x.sectionKey === a).sort((x, y) => x.sortOrder - y.sortOrder || y.createdAt.localeCompare(x.createdAt)).map(out) }
    }
    if (!c && method === 'POST') {
      if (String(b.title ?? '').trim().length < 2) bad('Title is required')
      const id = String(b.id || `${a}-${Date.now()}`)
      const existing = s.content.find((x) => x.id === id)
      const item: DemoContent = {
        id, sectionKey: a, title: String(b.title).trim(), subtitle: String(b.subtitle ?? ''), imageUrl: String(b.imageUrl ?? ''),
        link: String(b.link ?? ''), isActive: b.isActive !== false && b.active !== false,
        sortOrder: existing?.sortOrder ?? s.content.length, createdAt: existing?.createdAt ?? now(),
      }
      s.content = existing ? s.content.map((x) => (x.id === id ? item : x)) : [...s.content, item]
      return { item: out(item) }
    }
    if (method === 'DELETE') {
      s.content = s.content.filter((x) => x.id !== c)
      return { deleted: true }
    }
    const item = s.content.find((x) => x.id === c) ?? notFound('Item')
    item.isActive = !!b.isActive
    return { isActive: item.isActive, active: item.isActive }
  }
  return undefined
}

/** Entry point used by lib/api.ts when demo mode is active. */
export async function demoApi<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase()
  const url = new URL(path, 'http://demo.local')
  const qs = url.searchParams
  const parts = url.pathname.split('/').filter(Boolean)
  const body = (options.body && !(options.body instanceof FormData) ? options.body : {}) as Body

  await wait(method === 'GET' ? 220 : 160)

  if (parts[0] === 'auth' && parts[1] === 'login') {
    const email = String(body.email ?? '').trim().toLowerCase()
    if (email !== DEMO_EMAIL || String(body.password ?? '') !== DEMO_PASSWORD) {
      throw new ApiError(401, 'Incorrect admin email or password')
    }
    return { token: DEMO_TOKEN, user: publicUser(me()) } as T
  }

  if (getToken() !== DEMO_TOKEN) throw new ApiError(401, 'Please sign in again')

  const rest = parts.slice(1)
  let result: unknown
  switch (parts[0]) {
    case 'auth':
      result = { user: publicUser(me()) }
      break
    case 'stats':
      result = stats()
      break
    case 'enquiries':
      result = enquiryList(qs)
      break
    case 'properties':
      if (rest[0] === 'upload-images') result = { urls: await filesToUrls(options.body, 'images') }
      else result = propertyRoutes(method, rest, qs, body)
      break
    case 'community':
      result = communityRoutes(method, rest, qs, body)
      break
    case 'users':
      result = userRoutes(method, rest, qs, body)
      break
    case 'admins':
      result = adminRoutes(method, rest, body)
      break
    default:
      result = await contentRoutes(method, parts, options.body)
  }
  if (result === undefined) notFound('Route')
  return result as T
}

