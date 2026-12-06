import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { downloadCsv } from '../lib/csv'
import { timeAgo } from '../lib/format'
import type { AdminEnquiry, EnquirySource, Paged } from '../lib/types'

type EnquiryPage = Paged<AdminEnquiry> & { counts?: Record<'all' | EnquirySource, number> }

const SOURCES: { key: 'all' | EnquirySource; label: string }[] = [
  { key: 'all', label: 'All leads' },
  { key: 'property', label: 'Property enquiries' },
  { key: 'contact', label: 'Contact Us' },
  { key: 'career', label: 'Job applications' },
  { key: 'community', label: 'Community callbacks' },
]

const SOURCE_LABEL: Record<EnquirySource, string> = {
  property: 'Property',
  contact: 'Contact Us',
  career: 'Careers',
  community: 'Community',
}

export default function Enquiries() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const source = (params.get('source') as 'all' | EnquirySource | null) ?? 'all'
  const q = params.get('q') ?? ''
  const [data, setData] = useState<EnquiryPage | null>(null)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    let alive = true
    const qs = new URLSearchParams({ page: String(page), source })
    if (q) qs.set('q', q)
    api<EnquiryPage>(`/enquiries?${qs}`)
      .then((d) => alive && (setData(d), setError('')))
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [page, source, q])

  function update(next: Record<string, string>) {
    const sp = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== 'all') sp.set(k, v)
      else sp.delete(k)
    }
    if (!('page' in next)) sp.delete('page')
    setParams(sp)
  }

  /** Exports every enquiry matching the current filter (not just this page). */
  async function exportCsv() {
    setExporting(true)
    try {
      const rows: AdminEnquiry[] = []
      for (let p = 1; p < 200; p++) {
        const qs = new URLSearchParams({ page: String(p), limit: '500', source })
        if (q) qs.set('q', q)
        const d = await api<EnquiryPage>(`/enquiries?${qs}`)
        rows.push(...d.items)
        if (p >= d.pages) break
      }
      downloadCsv(
        `madrasveedu-enquiries-${new Date().toISOString().slice(0, 10)}.csv`,
        ['ID', 'Date', 'Source', 'Name', 'Phone', 'Email', 'Message', 'Property ID', 'Property / Lead', 'Locality', 'Owner', 'Owner phone'],
        rows.map((e) => [
          e.id, e.createdAt, SOURCE_LABEL[e.source ?? 'property'], e.name, e.phone, e.email, e.message,
          e.propertyId ?? '', e.propertyTitle, e.propertyLocality, e.ownerName, e.ownerPhone,
        ]),
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Enquiries & leads</h1>
          <p className="muted">Every lead from property pages, Contact Us, Careers applications and community callbacks.</p>
        </div>
        <button className="btn btn-ghost" onClick={exportCsv} disabled={exporting || !data || data.total === 0}>
          {exporting ? 'Preparing…' : '⬇ Export CSV'}
        </button>
      </div>

      <div className="tabs" role="tablist">
        {SOURCES.map((s) => (
          <button
            key={s.key}
            role="tab"
            aria-selected={source === s.key}
            className={source === s.key ? 'active' : ''}
            onClick={() => update({ source: s.key })}
          >
            {s.label}
            {data?.counts ? <span className="tab-count">{data.counts[s.key]}</span> : null}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <input
          className="toolbar-search"
          type="search"
          placeholder="Search name, phone, email, message or property — press Enter"
          defaultValue={q}
          key={q}
          onKeyDown={(e) => e.key === 'Enter' && update({ q: (e.target as HTMLInputElement).value.trim() })}
          aria-label="Search enquiries"
        />
        {q && <button className="btn btn-ghost btn-sm" onClick={() => update({ q: '' })}>Clear search</button>}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {!data ? (
        <div className="table-wrap">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton-line" />)}
        </div>
      ) : data.items.length === 0 ? (
        <div className="empty-state">{q || source !== 'all' ? 'No enquiries match these filters.' : 'No enquiries yet.'}</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>From</th>
                <th>Message</th>
                <th>Lead for</th>
                <th>Owner / recipient</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id}>
                  <td>
                    <div className="stack">
                      <strong>{e.name}</strong>
                      <small><a href={`tel:${e.phone}`}>{e.phone}</a></small>
                      {e.email && <small className="muted">{e.email}</small>}
                    </div>
                  </td>
                  <td className="msg-cell">{e.message || <span className="muted">—</span>}</td>
                  <td>
                    <span className={`status source-${e.source ?? 'property'}`}>{SOURCE_LABEL[e.source ?? 'property']}</span>
                    {e.propertyId ? (
                      <Link to={`/properties/${e.propertyId}`} className="stack">
                        <span>#{e.propertyId} {e.propertyTitle}</span>
                        <small className="muted">{e.propertyLocality}</small>
                      </Link>
                    ) : (
                      <div className="stack"><span>{e.propertyTitle}</span></div>
                    )}
                  </td>
                  <td>
                    {e.ownerName ? (
                      <div className="stack">
                        <span>{e.ownerName}</span>
                        <small className="muted">{e.ownerPhone}</small>
                      </div>
                    ) : (
                      <span className="muted">MadrasVeedu team</span>
                    )}
                  </td>
                  <td className="nowrap" title={e.createdAt}>{timeAgo(e.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="pagination">
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>← Prev</button>
          <span>Page {data.page} of {data.pages} · {data.total} leads</span>
          <button className="btn btn-ghost btn-sm" disabled={page >= data.pages} onClick={() => update({ page: String(page + 1) })}>Next →</button>
        </div>
      )}
    </div>
  )
}
