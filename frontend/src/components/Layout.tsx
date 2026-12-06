import { useEffect, useState, type ReactNode } from 'react'
import { useTheme } from '../lib/theme'
import { NavLink, useLocation } from 'react-router-dom'
import logoWhite from '../assets/logo-white.png'
import { api, QUEUE_CHANGED } from '../lib/api'
import { useAuth } from '../lib/auth'
import { PUBLIC_SITE_URL } from '../lib/demo/config'
import { useDemoMode } from '../lib/demo/useDemoMode'
import type { DashboardStats } from '../lib/types'

type NavItem = { to: string; label: string; icon: string; end?: boolean; badge?: number | null }
type NavSection = { section?: string; items: NavItem[] }

export default function Layout({ children }: { children: ReactNode }) {
  const { admin, logout } = useAuth()
  const [theme, toggleTheme] = useTheme()
  const location = useLocation()
  const [pending, setPending] = useState<number | null>(null)
  const [commPending, setCommPending] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const demo = useDemoMode()

  useEffect(() => {
    const load = () =>
      api<DashboardStats>('/stats')
        .then((s) => {
          const cp = s.community?.pending ?? 0
          setPending(s.properties.pending + cp)
          setCommPending(cp > 0 ? cp : null)
        })
        .catch(() => {})
    load()
    setOpen(false)
    const t = setInterval(load, 30_000)
    window.addEventListener(QUEUE_CHANGED, load)
    return () => { clearInterval(t); window.removeEventListener(QUEUE_CHANGED, load) }
  }, [location])

  // Mobile drawer: lock page scroll while open and close it with Escape.
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open])

  const isSuperAdmin = admin?.role === 'super_admin'
  const current = location.pathname + location.search

  const navSections: NavSection[] = [
    {
      section: 'Overview',
      items: [
        { to: '/', label: 'Dashboard', icon: '📊', end: true },
      ],
    },
    {
      section: 'Users',
      items: [
        { to: '/users', label: 'User Management', icon: '👥' },
        ...(isSuperAdmin ? [{ to: '/admins', label: 'Admin Management', icon: '🛡️' }] : []),
      ],
    },
    {
      section: 'Properties',
      items: [
        { to: '/properties?status=all',      label: 'All Properties',   icon: '🏠' },
        { to: '/properties?status=approved', label: 'Live Properties',  icon: '🟢' },
        { to: '/properties?status=pending',  label: 'Pending Approvals',icon: '⏳', badge: pending },
        { to: '/properties?status=rejected', label: 'Archive',          icon: '🗄️' },
        { to: '/properties/new',             label: 'Add Property',     icon: '➕' },
        { to: '/enquiries',                  label: 'Leads & Enquiries',icon: '✉️' },
      ],
    },
    {
      section: 'Community',
      items: [
        { to: '/community', label: 'Community Posts', icon: '🤝', badge: commPending },
      ],
    },
    {
      section: 'Content',
      items: [
        { to: '/ads',           label: 'Ads Management',      icon: '📢' },
        { to: '/builders',      label: 'Builders & Developers',icon: '🏗️' },
        { to: '/careers',       label: 'Careers',             icon: '💼' },
        { to: '/youtube-links', label: 'YouTube Links',       icon: '🎬' },
        { to: '/blogs',         label: 'Blogs & Articles',    icon: '📰' },
        { to: '/guide',         label: 'MadrasVeedu Guide',   icon: '🧭' },
      ],
    },
  ]

  function isActive(to: string, end?: boolean): boolean {
    if (to.includes('?')) return current === to || (to.endsWith('all') && location.pathname.startsWith('/properties/'))
    if (end) return location.pathname === to.split('?')[0]
    return location.pathname.startsWith(to.split('?')[0])
  }

  return (
    <div className="admin-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`} id="admin-sidebar">
        <div className="sidebar-brand">
          <img src={logoWhite} alt="MadrasVeedu.com" />
          <span>Admin Panel</span>
          <button type="button" className="sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu">✕</button>
        </div>

        <nav>
          {navSections.map((sec) => (
            <div key={sec.section ?? 'root'}>
              {sec.section && <div className="nav-section-label">{sec.section}</div>}
              {sec.items.map((n) => (
                <NavLink
                  key={n.label}
                  to={n.to}
                  end={n.end}
                  className={() => isActive(n.to, n.end) ? 'active' : ''}
                >
                  <span className="nav-icon">{n.icon}</span>
                  <span className="nav-label">{n.label}</span>
                  {!!n.badge && <span className="nav-badge">{n.badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          {PUBLIC_SITE_URL && (
            <a href={PUBLIC_SITE_URL} target="_blank" rel="noreferrer">
              ↗ Open public website
            </a>
          )}
          <button type="button" className="sidebar-logout" onClick={logout}>⎋ Log out</button>
        </div>
      </aside>

      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}

      <div className="admin-main">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setOpen(true)} aria-label="Open menu" aria-controls="admin-sidebar" aria-expanded={open}>☰</button>
          <div className="topbar-title">MadrasVeedu Admin</div>
          {demo && (
            <span className="demo-badge" title="No backend connected. Showing dummy data; changes reset on reload.">Demo</span>
          )}

          <div className="topbar-user">
            <span className="avatar">{admin?.name.charAt(0).toUpperCase()}</span>
            <div className="topbar-user-text">
              <strong>
                {admin?.name}{' '}
                <span className="role-tag">{isSuperAdmin ? 'Super Admin' : 'Admin'}</span>
              </strong>
              <small>{admin?.email}</small>
            </div>
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
            <button className="btn btn-ghost btn-sm topbar-logout" onClick={logout}>Log out</button>
          </div>
        </header>

        <div className="admin-content">{children}</div>
      </div>

      {/* Mobile-only quick navigation (hidden above 820px) */}
      <nav className="bottom-nav" aria-label="Quick navigation">
        <NavLink to="/" end className={() => isActive('/', true) ? 'active' : ''}>
          <span className="bn-icon">📊</span>Home
        </NavLink>
        <NavLink to="/properties?status=pending" className={() => isActive('/properties?status=pending') ? 'active' : ''}>
          <span className="bn-icon">⏳</span>Pending
          {!!pending && <span className="bn-badge">{pending > 99 ? '99+' : pending}</span>}
        </NavLink>
        <NavLink to="/properties/new" className={() => `bn-add ${location.pathname === '/properties/new' ? 'active' : ''}`} aria-label="Add property">
          <span className="bn-icon">＋</span>Add
        </NavLink>
        <NavLink to="/enquiries" className={() => isActive('/enquiries') ? 'active' : ''}>
          <span className="bn-icon">✉️</span>Leads
        </NavLink>
        <button type="button" onClick={() => setOpen(true)} aria-controls="admin-sidebar" aria-expanded={open}>
          <span className="bn-icon">☰</span>Menu
        </button>
      </nav>
    </div>
  )
}
