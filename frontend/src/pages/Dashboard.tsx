import { useEffect, useState } from 'react'
import AnimatedNumber from '../components/AnimatedNumber'
import { Link } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { PROPERTY_TYPE_LABEL, formatDate, formatPrice, headline, timeAgo } from '../lib/format'
import type { DashboardStats } from '../lib/types'

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [error, setError] = useState('')
  const { admin } = useAuth()
  const [now] = useState(() => new Date())

  useEffect(() => {
    api<DashboardStats>('/stats').then(setStats).catch((e: Error) => setError(e.message))
  }, [])

  if (error) return <div className="alert alert-error">{error}</div>
  if (!stats) {
    return (
      <div className="page">
        <div className="stat-grid stat-grid-4">
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="stat-card skeleton-block" aria-hidden />)}
        </div>
      </div>
    )
  }

  const max = Math.max(1, ...stats.last7Days.map((d) => d.count))
  const cards = [
    { label: 'Total Properties', value: stats.properties.total, to: '/properties?status=all', tone: 'pink', icon: '🏠' },
    { label: 'Pending Review', value: stats.properties.pending, to: '/properties?status=pending', tone: 'amber', icon: '⏳' },
    { label: 'Live & Published', value: stats.properties.approved, to: '/properties?status=approved', tone: 'green', icon: '✅' },
    { label: 'Rejected', value: stats.properties.rejected, to: '/properties?status=rejected', tone: 'red', icon: '🗄️' },
    { label: 'Community Posts',   value: stats.community?.total ?? 0,   to: '/properties?status=all&mode=community',     tone: 'pink', icon: '🤝' },
    { label: 'Community Pending', value: stats.community?.pending ?? 0, to: '/properties?status=pending&mode=community', tone: 'amber', icon: '💬' },
    { label: 'Registered Users', value: stats.users, to: '/users', tone: 'pink', icon: '👥' },
    { label: 'Leads & Enquiries', value: stats.enquiries, to: '/enquiries', tone: 'green', icon: '✉️' },
  ]
  const sourceTotal = Math.max(1, stats.bySource.website + stats.bySource.app)
  const maxType = Math.max(1, ...stats.byType.map((t) => t.count))
  const maxLoc = Math.max(1, ...stats.byLocality.map((l) => l.count))
  const totalPending = stats.properties.pending + (stats.community?.pending ?? 0)
  const hour = now.getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const firstName = admin?.name.split(' ')[0] ?? ''
  const today = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="page">
      <div className="dash-hero">
        <div className="dash-hero-text">
          <span className="dash-hero-eyebrow">👋 {greeting}{firstName ? `, ${firstName}` : ''} · {today}</span>
          <h1>Dashboard</h1>
          <p>
            {totalPending > 0
              ? `${totalPending} item${totalPending === 1 ? '' : 's'} waiting for review. Properties, users, leads & analytics across the website and mobile app.`
              : 'All caught up. Properties, users, leads & analytics across the MadrasVeedu website and mobile app.'}
          </p>
        </div>
        {totalPending > 0 && (
          <div className="dash-hero-actions">
            {stats.properties.pending > 0 && (
              <Link to="/properties?status=pending" className="btn btn-hero">Review {stats.properties.pending} properties →</Link>
            )}
            {(stats.community?.pending ?? 0) > 0 && (
              <Link to="/properties?status=pending&mode=community" className="btn btn-hero-outline">
                Review {stats.community?.pending} posts →
              </Link>
            )}
          </div>
        )}
      </div>


      <div className="stat-grid stat-grid-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className={`stat-card tone-${c.tone}`}>
            <i className="stat-icon" aria-hidden>{c.icon}</i>
            <span>{c.label}</span>
            <strong><AnimatedNumber value={c.value} /></strong>
          </Link>
        ))}
      </div>

      <div className="dash-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Oldest in the approval queue</h2>
            <Link to="/properties?status=pending">See all</Link>
          </div>
          {stats.oldestPending.length === 0 ? (
            <p className="muted">Nothing waiting. All submissions have been reviewed.</p>
          ) : (
            <ul className="queue-list">
              {stats.oldestPending.map((p) => (
                <li key={p.id}>
                  <Link to={`/properties/${p.id}`}>
                    <div>
                      <strong>{p.title}</strong>
                      <small className="muted">
                        {headline(p)} · {p.locality} · {formatPrice(p.price, p.listingType)}
                      </small>
                    </div>
                    <div className="queue-meta">
                      <span className={`source source-${p.source}`}>{p.source === 'app' ? 'App' : 'Website'}</span>
                      <small className="muted">{timeAgo(p.createdAt)}</small>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Submissions — last 7 days</h2>
          <div className="bars" role="img" aria-label="Submissions per day">
            {stats.last7Days.map((d) => (
              <div className="bar-col" key={d.day} title={`${d.day}: ${d.count}`}>
                <span className="bar-val">{d.count}</span>
                <div className="bar" style={{ height: `${(d.count / max) * 100}%` }} />
                <small>{new Date(d.day + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })}</small>
              </div>
            ))}
          </div>
          <h3 className="mt">Where listings come from</h3>
          <div className="split-bar">
            <div className="split-web" style={{ width: `${(stats.bySource.website / sourceTotal) * 100}%` }} />
            <div className="split-app" style={{ width: `${(stats.bySource.app / sourceTotal) * 100}%` }} />
          </div>
          <div className="legend">
            <span><i className="dot dot-web" /> Website {stats.bySource.website}</span>
            <span><i className="dot dot-app" /> App {stats.bySource.app}</span>
          </div>
        </section>
      </div>

      {/* Property Types & Top Localities Breakdown */}
      <div className="dash-grid mt">
        <section className="panel">
          <div className="panel-head">
            <h2>By property type</h2>
            <Link to="/properties?status=all">View properties</Link>
          </div>
          <ul className="breakdown-list">
            {stats.byType.map((t) => (
              <li key={t.propertyType}>
                <div className="breakdown-head">
                  <span>{PROPERTY_TYPE_LABEL[t.propertyType] ?? t.propertyType}</span>
                  <strong>{t.count}</strong>
                </div>
                <div className="breakdown-track">
                  <div className="breakdown-fill" style={{ width: `${(t.count / maxType) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Top localities</h2>
            <Link to="/properties?status=approved">Live listings</Link>
          </div>
          <ul className="breakdown-list">
            {stats.byLocality.map((l) => (
              <li key={l.locality}>
                <div className="breakdown-head">
                  <span>{l.locality}</span>
                  <strong>{l.count}</strong>
                </div>
                <div className="breakdown-track">
                  <div className="breakdown-fill alt" style={{ width: `${(l.count / maxLoc) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Recent Users, Recent Submissions & Recent Enquiries */}
      <div className="dash-grid-3 mt">
        <section className="panel">
          <div className="panel-head">
            <h2>Recent users</h2>
            <Link to="/users">View all</Link>
          </div>
          <ul className="queue-list">
            {stats.recentUsers.map((u) => (
              <li key={u.id}>
                <div className="recent-row">
                  <div>
                    <strong>{u.name}</strong>
                    <small className="muted">{u.email}</small>
                  </div>
                  <small className="muted">{formatDate(u.createdAt)}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Recent properties</h2>
            <Link to="/properties?status=all">View all</Link>
          </div>
          <ul className="queue-list">
            {stats.recentProperties.map((p) => (
              <li key={p.id}>
                <Link to={`/properties/${p.id}`}>
                  <div>
                    <strong>{p.title}</strong>
                    <small className="muted">{p.locality} · {formatPrice(p.price, p.listingType)}</small>
                  </div>
                  <StatusBadge status={p.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Recent enquiries</h2>
            <Link to="/enquiries">View all</Link>
          </div>
          <ul className="queue-list">
            {stats.recentEnquiries.length === 0 ? (
              <p className="muted">No enquiries yet.</p>
            ) : (
              stats.recentEnquiries.map((e) => (
                <li key={e.id}>
                  <Link to={e.propertyId ? `/properties/${e.propertyId}` : '/enquiries'}>
                    <div>
                      <strong>{e.name}</strong>
                      <small className="muted">{e.propertyTitle}</small>
                    </div>
                    <small className="muted">{timeAgo(e.createdAt)}</small>
                  </Link>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  )
}
