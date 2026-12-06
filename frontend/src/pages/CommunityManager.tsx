import { useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import UndoToast from '../components/UndoToast'
import { api } from '../lib/api'

interface CommunityPost {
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
  commentCount?: number
  status: 'pending' | 'approved' | 'rejected'
  rejectionReason: string | null
  createdAt: string
}

interface EnquiryComment {
  id: number
  postId: number
  postTitle: string
  postImageUrl: string
  userId: number
  parentId: number | null
  authorName: string
  authorUsername: string
  authorEmail: string
  authorStatus: string
  message: string
  createdAt: string
}

interface Paged<T = CommunityPost> {
  items: T[]
  total: number
  pages: number
  page: number
}

interface ConfirmState {
  title: string
  message: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
}

interface UndoState {
  message: string
  onUndo: () => void
}

const STATUS_TABS = ['pending', 'approved', 'rejected', 'all'] as const
type StatusTab = typeof STATUS_TABS[number]
type ViewMode = 'feed' | 'queue' | 'comments'

export default function CommunityManager() {
  const [viewMode, setViewMode]           = useState<ViewMode>('feed')
  const [tab, setTab]                     = useState<StatusTab>('pending')
  const [search, setSearch]               = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [posts, setPosts]                 = useState<CommunityPost[]>([])
  const [total, setTotal]                 = useState(0)
  const [page, setPage]                   = useState(1)
  const [pages, setPages]                 = useState(1)
  const [loading, setLoading]             = useState(true)

  const [rejectId, setRejectId]           = useState<number | null>(null)
  const [rejectTitle, setRejectTitle]     = useState('')
  const [rejectReason, setRejectReason]   = useState('')

  const [editing, setEditing]             = useState<CommunityPost | null>(null)
  const [editTitle, setEditTitle]         = useState('')
  const [editDesc, setEditDesc]           = useState('')
  const [editPropId, setEditPropId]       = useState('')

  const [reporting, setReporting]         = useState<CommunityPost | null>(null)
  const [reportReason, setReportReason]   = useState('')
  const [reportRemove, setReportRemove]   = useState(true)

  const [comments, setComments]           = useState<EnquiryComment[]>([])
  const [commentPostId, setCommentPostId] = useState<number | null>(null)
  const [reportingComment, setReportingComment] = useState<EnquiryComment | null>(null)
  const [commentReportReason, setCommentReportReason] = useState('')
  const [commentReportDelete, setCommentReportDelete] = useState(true)
  const [commentReportBlock, setCommentReportBlock]   = useState(false)

  const [viewingPost, setViewingPost]               = useState<CommunityPost | null>(null)
  const [postComments, setPostComments]             = useState<EnquiryComment[]>([])
  const [postCommentsLoading, setPostCommentsLoading] = useState(false)
  const [adminReplyText, setAdminReplyText]         = useState('')
  const [replyTarget, setReplyTarget]               = useState<EnquiryComment | null>(null)

  const [actionLoading, setActionLoading] = useState(false)
  const [toast, setToast]                 = useState('')
  const [confirm, setConfirm]             = useState<ConfirmState | null>(null)
  const [undo, setUndo]                   = useState<UndoState | null>(null)

  const effectiveStatus = viewMode === 'feed' ? 'approved' : tab

  const load = () => {
    setLoading(true)
    if (viewMode === 'comments') {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '25',
      })
      if (commentPostId) qs.set('postId', String(commentPostId))
      if (appliedSearch) qs.set('q', appliedSearch)

      api<Paged<EnquiryComment>>(`/community/enquiries?${qs}`)
        .then(r => { setComments(r.items ?? []); setTotal(r.total ?? 0); setPages(r.pages ?? 1) })
        .catch(() => setComments([]))
        .finally(() => setLoading(false))
      return
    }

    const qs = new URLSearchParams({
      status: effectiveStatus,
      page: String(page),
      limit: '20',
    })
    if (appliedSearch) qs.set('q', appliedSearch)

    api<Paged<CommunityPost>>(`/community?${qs}`)
      .then(r => { setPosts(r.items ?? []); setTotal(r.total ?? 0); setPages(r.pages ?? 1) })
      .catch(() => setPosts([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => { setPage(1) }, [viewMode, tab, appliedSearch, commentPostId])
  useEffect(() => { load() }, [viewMode, tab, page, appliedSearch, commentPostId]) // eslint-disable-line

  function showFlash(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  function askConfirm(state: ConfirmState) {
    setConfirm(state)
  }

  function showUndo(state: UndoState) {
    setUndo(state)
  }

  /* ── Approve ─────────────────────────────────────────── */
  function handleApprove(post: CommunityPost) {
    askConfirm({
      title: 'Approve community post?',
      message: `"${post.title}" will be published on the Community page.`,
      confirmLabel: 'Yes, Approve',
      onConfirm: () => {
        setConfirm(null)
        doApprove(post)
      },
    })
  }

  async function doApprove(post: CommunityPost) {
    setActionLoading(true)
    try {
      await api(`/community/${post.id}/approve`, { method: 'PATCH' })
      showFlash(`✔ "${post.title}" approved`)
      load()
      showUndo({
        message: `✔ "${post.title}" approved`,
        onUndo: () => doUndo(post.id, `"${post.title}" reset to pending`),
      })
    } catch (e) {
      showFlash((e as Error).message)
    } finally {
      setActionLoading(false)
    }
  }

  /* ── Reject ──────────────────────────────────────────── */
  function handleRejectOpen(post: CommunityPost) {
    setRejectId(post.id)
    setRejectTitle(post.title)
    setRejectReason('')
  }

  async function doReject() {
    if (!rejectId || !rejectReason.trim()) return
    const id = rejectId
    const title = rejectTitle
    setActionLoading(true)
    try {
      await api(`/community/${id}/reject`, { method: 'PATCH', body: { reason: rejectReason } })
      showFlash(`✖ "${title}" rejected`)
      setRejectId(null)
      setRejectReason('')
      load()
      showUndo({
        message: `✖ "${title}" rejected`,
        onUndo: () => doUndo(id, `"${title}" reset to pending`),
      })
    } catch (e) {
      showFlash((e as Error).message)
    } finally {
      setActionLoading(false)
    }
  }

  /* ── Edit ────────────────────────────────────────────── */
  function handleEditOpen(post: CommunityPost) {
    setEditing(post)
    setEditTitle(post.title)
    setEditDesc(post.description)
    setEditPropId(post.propertyId ? String(post.propertyId) : '')
  }

  async function doEditSave() {
    if (!editing || editTitle.trim().length < 3) return
    setActionLoading(true)
    try {
      await api(`/community/${editing.id}`, {
        method: 'PATCH',
        body: {
          title: editTitle.trim(),
          description: editDesc.trim(),
          propertyId: editPropId.trim() ? Number(editPropId.trim()) : null,
        },
      })
      showFlash(`✎ "${editTitle.trim()}" updated`)
      setEditing(null)
      load()
    } catch (e) {
      showFlash((e as Error).message)
    } finally {
      setActionLoading(false)
    }
  }

  /* ── Report / Remove Content ─────────────────────────── */
  function handleReportOpen(post: CommunityPost) {
    setReporting(post)
    setReportReason('')
    setReportRemove(true)
  }

  async function doReport() {
    if (!reporting || reportReason.trim().length < 5) return
    const id = reporting.id
    const title = reporting.title
    setActionLoading(true)
    try {
      const res = await api<{ message: string }>(`/community/${id}/report`, {
        method: 'PATCH',
        body: { reason: reportReason.trim(), removeFromFeed: reportRemove },
      })
      showFlash(`⚑ ${res.message}`)
      setReporting(null)
      load()
      if (reportRemove) {
        showUndo({
          message: `⚑ "${title}" removed from feed`,
          onUndo: () => doUndo(id, `"${title}" reset to pending`),
        })
      }
    } catch (e) {
      showFlash((e as Error).message)
    } finally {
      setActionLoading(false)
    }
  }

  /* ── Delete ──────────────────────────────────────────── */
  function handleDelete(post: CommunityPost) {
    askConfirm({
      title: 'Delete community post?',
      message: `"${post.title}" will be permanently removed and cannot be recovered.`,
      confirmLabel: 'Yes, Delete',
      danger: true,
      onConfirm: () => {
        setConfirm(null)
        doDelete(post)
      },
    })
  }

  async function doDelete(post: CommunityPost) {
    setActionLoading(true)
    try {
      await api(`/community/${post.id}`, { method: 'DELETE' })
      showFlash(`🗑 "${post.title}" deleted`)
      load()
    } catch (e) {
      showFlash((e as Error).message)
    } finally {
      setActionLoading(false)
    }
  }

  /* ── Enquiry Comment Delete & Report ─────────────────── */
  function handleCommentDelete(c: EnquiryComment) {
    askConfirm({
      title: 'Delete enquiry comment?',
      message: `Comment by ${c.authorName} (ID #${c.userId}) and any replies will be permanently deleted.`,
      confirmLabel: 'Yes, Delete',
      danger: true,
      onConfirm: () => {
        setConfirm(null)
        doCommentDelete(c)
      },
    })
  }

  async function doCommentDelete(c: EnquiryComment) {
    setActionLoading(true)
    try {
      await api(`/community/enquiries/${c.id}`, { method: 'DELETE' })
      showFlash(`🗑 Comment #${c.id} deleted`)
      load()
      if (viewingPost) loadPostComments(viewingPost.id)
    } catch (e) {
      showFlash((e as Error).message)
    } finally {
      setActionLoading(false)
    }
  }

  function handleCommentReportOpen(c: EnquiryComment) {
    setReportingComment(c)
    setCommentReportReason('')
    setCommentReportDelete(true)
    setCommentReportBlock(false)
  }

  async function doCommentReport() {
    if (!reportingComment || commentReportReason.trim().length < 5) return
    setActionLoading(true)
    try {
      const res = await api<{ message: string }>(`/community/enquiries/${reportingComment.id}/report`, {
        method: 'PATCH',
        body: {
          reason: commentReportReason.trim(),
          deleteComment: commentReportDelete,
          blockUser: commentReportBlock,
        },
      })
      showFlash(`⚑ ${res.message}`)
      setReportingComment(null)
      load()
      if (viewingPost) loadPostComments(viewingPost.id)
    } catch (e) {
      showFlash((e as Error).message)
    } finally {
      setActionLoading(false)
    }
  }

  /* ── Website-Style Post + Comments Modal ─────────────── */
  function loadPostComments(postId: number) {
    setPostCommentsLoading(true)
    api<Paged<EnquiryComment>>(`/community/enquiries?postId=${postId}&limit=100`)
      .then(r => setPostComments(r.items ?? []))
      .catch((e: Error) => {
        setPostComments([])
        showFlash(e.message || 'Failed to load comments')
      })
      .finally(() => setPostCommentsLoading(false))
  }

  function openPostDrawer(post: CommunityPost) {
    setViewingPost(post)
    setReplyTarget(null)
    setAdminReplyText('')
    loadPostComments(post.id)
  }

  async function doPostAdminComment() {
    if (!viewingPost || !adminReplyText.trim()) return
    setActionLoading(true)
    try {
      await api(`/community/${viewingPost.id}/enquiries`, {
        method: 'POST',
        body: {
          message: adminReplyText.trim(),
          parentId: replyTarget?.id,
        },
      })
      setAdminReplyText('')
      setReplyTarget(null)
      showFlash('💬 Comment posted')
      loadPostComments(viewingPost.id)
      load()
    } catch (e) {
      showFlash((e as Error).message)
    } finally {
      setActionLoading(false)
    }
  }

  /* ── Undo (reset to pending) ─────────────────────────── */
  async function doUndo(id: number, msg: string) {
    setUndo(null)
    try {
      await api(`/community/${id}/reset`, { method: 'PATCH' })
      showFlash(`↩ ${msg}`)
      load()
    } catch (e) {
      showFlash((e as Error).message)
    }
  }

  const statusColor: Record<string, string> = {
    pending:  '#f59e0b',
    approved: '#16a34a',
    rejected: '#dc2626',
  }

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div>
          <h1 className="page-title">Community Management</h1>
          <p className="muted" style={{ marginTop: '4px' }}>
            {viewMode === 'feed'
              ? 'Live Community feed as shown on the website — edit, report, or delete posts directly.'
              : viewMode === 'comments'
              ? 'Enquiry comments and replies — delete comments or report/block a commenter User ID.'
              : 'Review, approve, edit, report, or remove community submissions.'}
          </p>
        </div>
        <span className="page-count">
          {total} {viewMode === 'comments' ? 'comment' : 'post'}{total !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Section Switcher: Website Community Feed vs Moderation Queue vs Enquiry Comments */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            className={`btn btn-sm ${viewMode === 'feed' ? 'btn-primary' : 'btn-ghost'}`}
            style={viewMode === 'feed' ? {} : { border: '1.5px solid var(--border)' }}
            onClick={() => { setCommentPostId(null); setViewMode('feed') }}
          >
            🌐 Website Community Feed
          </button>
          <button
            className={`btn btn-sm ${viewMode === 'queue' ? 'btn-primary' : 'btn-ghost'}`}
            style={viewMode === 'queue' ? {} : { border: '1.5px solid var(--border)' }}
            onClick={() => { setCommentPostId(null); setViewMode('queue') }}
          >
            🛡️ Moderation Queue
          </button>
          <button
            className={`btn btn-sm ${viewMode === 'comments' ? 'btn-primary' : 'btn-ghost'}`}
            style={viewMode === 'comments' ? {} : { border: '1.5px solid var(--border)' }}
            onClick={() => setViewMode('comments')}
          >
            💬 Enquiry Comments
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            className="toolbar-search"
            placeholder={viewMode === 'comments' ? 'Search comment, @id, user ID...' : 'Search title or author...'}
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && setAppliedSearch(search.trim())}
            style={{ minWidth: '220px' }}
          />
          <button className="btn btn-sm btn-ghost" onClick={() => setAppliedSearch(search.trim())}>
            Search
          </button>
          {appliedSearch && (
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => { setSearch(''); setAppliedSearch('') }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Moderation Status Tabs (only in Queue mode) */}
      {viewMode === 'queue' && (
        <div className="tab-bar" style={{ marginBottom: '20px' }}>
          {STATUS_TABS.map(t => (
            <button
              key={t}
              className={`tab-btn ${tab === t ? 'active' : ''}`}
              onClick={() => setTab(t)}
            >
              {t === 'approved' ? 'Live' : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      )}

      {/* Flash Toast */}
      {toast && (
        <div className="toast-bar" style={{ background: '#16a34a', color: '#fff', padding: '10px 18px', borderRadius: '8px', marginBottom: '16px', fontWeight: 600 }}>
          {toast}
        </div>
      )}

      {/* Content */}
      {viewMode === 'comments' && commentPostId && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
          <span className="comm-admin-linked" style={{ margin: 0 }}>
            Showing enquiry comments for Post #{commentPostId}
          </span>
          <button className="btn btn-sm btn-ghost" onClick={() => setCommentPostId(null)}>
            Show All Comments
          </button>
        </div>
      )}

      {loading ? (
        <div className="page-loading">Loading…</div>
      ) : viewMode === 'comments' ? (
        comments.length === 0 ? (
          <div className="empty-state"><p>No enquiry comments found.</p></div>
        ) : (
          <div className="comm-admin-list">
            {comments.map(c => (
              <div key={c.id} className="comm-admin-card">
                <div className="comm-admin-body">
                  <div className="comm-admin-meta">
                    <span className="comm-admin-author">👤 {c.authorName}</span>
                    {c.authorUsername && (
                      <span style={{ fontWeight: 700, color: 'var(--red-dark)' }}>@{c.authorUsername}</span>
                    )}
                    <span style={{ fontWeight: 700, color: 'var(--ink)' }}>User ID #{c.userId}</span>
                    {c.authorEmail && <span className="comm-admin-email">&lt;{c.authorEmail}&gt;</span>}
                    <span
                      style={{
                        fontWeight: 700,
                        color: c.authorStatus === 'blocked' ? '#dc2626' : '#16a34a',
                      }}
                    >
                      ● {c.authorStatus === 'blocked' ? 'BLOCKED' : 'ACTIVE'}
                    </span>
                    <span className="comm-admin-date">{new Date(c.createdAt).toLocaleString('en-IN')}</span>
                    {c.parentId && (
                      <span className="comm-admin-linked" style={{ margin: 0, padding: '2px 8px' }}>
                        Owner Reply
                      </span>
                    )}
                  </div>

                  <p className="comm-admin-desc" style={{ marginBottom: '10px', color: 'var(--ink)' }}>
                    “{c.message}”
                  </p>

                  <div className="comm-admin-actions">
                    <button
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => handleCommentReportOpen(c)}
                      disabled={actionLoading}
                    >
                      ⚑ Report ID / Comment
                    </button>
                    <button
                      className="btn btn-sm btn-ghost"
                      style={{ color: '#dc2626' }}
                      onClick={() => handleCommentDelete(c)}
                      disabled={actionLoading}
                    >
                      🗑 Delete Comment
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : posts.length === 0 ? (
        <div className="empty-state">
          <p>
            {viewMode === 'feed'
              ? 'No live community posts found.'
              : `No ${tab === 'all' ? '' : tab} posts found.`}
          </p>
        </div>
      ) : viewMode === 'feed' ? (
        /* ── Website-style Community Feed Grid ───────────── */
        <div className="comm-feed-grid">
          {posts.map(post => (
            <article key={post.id} className="comm-feed-card">
              {post.imageUrl && (
                <div className="comm-feed-media">
                  <img src={post.imageUrl} alt={post.title} />
                  <span className="comm-feed-badge" style={{ color: '#16a34a' }}>
                    ● LIVE
                  </span>
                </div>
              )}
              <div className="comm-feed-body">
                <div className="comm-feed-author">
                  <div className="comm-feed-avatar">
                    {(post.authorName || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '.88rem', color: 'var(--ink)' }}>
                      {post.authorName}
                    </div>
                    <div className="muted" style={{ fontSize: '.75rem' }}>
                      {new Date(post.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      {post.authorEmail ? ` · ${post.authorEmail}` : ''}
                    </div>
                  </div>
                </div>

                <h3 className="comm-admin-title" style={{ margin: '2px 0 0' }}>{post.title}</h3>
                <p className="comm-admin-desc" style={{ margin: 0 }}>
                  {post.description.slice(0, 180)}{post.description.length > 180 ? '…' : ''}
                </p>

                {post.propertyTitle && (
                  <div className="comm-admin-linked" style={{ margin: 0 }}>
                    🏠 {post.propertyTitle}
                    {post.propertyLocality && ` · ${post.propertyLocality}`}
                  </div>
                )}

                <div className="comm-feed-actions">
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => handleEditOpen(post)}
                    disabled={actionLoading}
                  >
                    ✎ Edit
                  </button>
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => openPostDrawer(post)}
                    disabled={actionLoading}
                  >
                    💬 Comments ({post.commentCount ?? 0})
                  </button>
                  <button
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => handleReportOpen(post)}
                    disabled={actionLoading}
                  >
                    ⚑ Report / Remove
                  </button>
                  <button
                    className="btn btn-sm btn-ghost"
                    style={{ color: '#dc2626' }}
                    onClick={() => handleDelete(post)}
                    disabled={actionLoading}
                  >
                    🗑 Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        /* ── Moderation Queue List ──────────────────────── */
        <div className="comm-admin-list">
          {posts.map(post => (
            <div key={post.id} className="comm-admin-card">
              {post.imageUrl && (
                <div className="comm-admin-img-wrap">
                  <img src={post.imageUrl} alt={post.title} className="comm-admin-img" />
                </div>
              )}
              <div className="comm-admin-body">
                <div className="comm-admin-meta">
                  <span className="comm-admin-author">👤 {post.authorName}</span>
                  {post.authorEmail && <span className="comm-admin-email">&lt;{post.authorEmail}&gt;</span>}
                  <span className="comm-admin-date">{new Date(post.createdAt).toLocaleDateString()}</span>
                  <span className="comm-admin-status" style={{ color: statusColor[post.status] ?? '#888', fontWeight: 700 }}>
                    ● {post.status.toUpperCase()}
                  </span>
                </div>

                <h3 className="comm-admin-title">{post.title}</h3>
                <p className="comm-admin-desc">{post.description.slice(0, 200)}{post.description.length > 200 ? '…' : ''}</p>

                {post.propertyTitle && (
                  <div className="comm-admin-linked">
                    🏠 Linked Property: <strong>{post.propertyTitle}</strong>
                    {post.propertyLocality && ` · ${post.propertyLocality}, ${post.propertyCity}`}
                  </div>
                )}
                {post.rejectionReason && (
                  <div className="comm-admin-rejection">❌ {post.rejectionReason}</div>
                )}

                <div className="comm-admin-actions">
                  {post.status !== 'approved' && (
                    <button
                      className="btn btn-sm"
                      style={{ background: '#16a34a', color: '#fff' }}
                      onClick={() => handleApprove(post)}
                      disabled={actionLoading}
                    >
                      ✓ Approve
                    </button>
                  )}
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => handleEditOpen(post)}
                    disabled={actionLoading}
                  >
                    ✎ Edit
                  </button>
                  {post.status !== 'rejected' && (
                    <button
                      className="btn btn-sm"
                      style={{ background: '#dc2626', color: '#fff' }}
                      onClick={() => handleRejectOpen(post)}
                      disabled={actionLoading}
                    >
                      ✗ Reject
                    </button>
                  )}
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => openPostDrawer(post)}
                    disabled={actionLoading}
                  >
                    💬 Comments ({post.commentCount ?? 0})
                  </button>
                  <button
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => handleReportOpen(post)}
                    disabled={actionLoading}
                  >
                    ⚑ Report
                  </button>
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => handleDelete(post)}
                    disabled={actionLoading}
                  >
                    🗑 Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pages > 1 && (
        <div className="pagination" style={{ marginTop: '24px', display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
          <span>{page} / {pages}</span>
          <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Next →</button>
        </div>
      )}

      {/* Edit Post Modal */}
      {editing && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setEditing(null) }}>
          <div className="modal" style={{ maxWidth: '520px' }}>
            <h3 style={{ marginBottom: '12px' }}>Edit Community Post #{editing.id}</h3>
            <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Title</label>
            <input
              className="form-input"
              value={editTitle}
              onChange={e => setEditTitle(e.target.value)}
              maxLength={150}
              style={{ width: '100%', marginBottom: '12px' }}
              autoFocus
            />
            <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Description</label>
            <textarea
              className="form-input"
              value={editDesc}
              onChange={e => setEditDesc(e.target.value)}
              rows={5}
              maxLength={4000}
              style={{ width: '100%', marginBottom: '12px' }}
            />
            <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>
              Linked Property ID <span className="muted">(optional)</span>
            </label>
            <input
              className="form-input"
              type="number"
              min={1}
              placeholder="Leave blank for none"
              value={editPropId}
              onChange={e => setEditPropId(e.target.value)}
              style={{ width: '100%', marginBottom: '16px' }}
            />
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={doEditSave}
                disabled={actionLoading || editTitle.trim().length < 3}
              >
                {actionLoading ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report / Remove Content Modal */}
      {reporting && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setReporting(null) }}>
          <div className="modal" style={{ maxWidth: '480px' }}>
            <h3 style={{ marginBottom: '8px' }}>Report / Remove Content</h3>
            <p className="muted small" style={{ marginBottom: '12px' }}>
              "{reporting.title}" by {reporting.authorName} — the author will receive a notification.
            </p>
            <textarea
              className="form-input"
              placeholder="Report reason (e.g. spam, misleading listing, inappropriate content — min 5 chars)"
              value={reportReason}
              onChange={e => setReportReason(e.target.value)}
              rows={4}
              style={{ width: '100%', marginBottom: '12px' }}
              autoFocus
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '.86rem', marginBottom: '16px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={reportRemove}
                onChange={e => setReportRemove(e.target.checked)}
              />
              Remove post from public Community feed immediately
            </label>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setReporting(null)}>Cancel</button>
              <button
                className="btn"
                style={{ background: '#dc2626', color: '#fff' }}
                onClick={doReport}
                disabled={actionLoading || reportReason.trim().length < 5}
              >
                {actionLoading ? 'Submitting…' : reportRemove ? 'Report & Remove' : 'Flag Content'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Website-style Post & Enquiry Comments Modal */}
      {viewingPost && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setViewingPost(null) }}>
          <div className="modal" style={{ maxWidth: '820px', maxHeight: '90vh', overflowY: 'auto', padding: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
              <div>
                <h3 style={{ margin: 0 }}>{viewingPost.title}</h3>
                <span className="muted small">
                  Posted by <strong>{viewingPost.authorName}</strong> · Post #{viewingPost.id}
                </span>
              </div>
              <button className="btn btn-sm btn-ghost" onClick={() => setViewingPost(null)}>✕ Close</button>
            </div>

            <div style={{ padding: '18px 20px', display: 'grid', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '0 0 12px', gap: '8px', flexWrap: 'wrap' }}>
                  <h4 style={{ margin: 0, fontSize: '.95rem' }}>
                    💬 Enquiry Comments ({postComments.length})
                  </h4>
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => {
                      setViewingPost(null)
                      setCommentPostId(null)
                      setViewMode('comments')
                    }}
                  >
                    View All Comments Across Posts →
                  </button>
                </div>

                {postCommentsLoading ? (
                  <div className="muted small">Loading comments…</div>
                ) : postComments.length === 0 ? (
                  <div className="muted small" style={{ padding: '12px 0' }}>No enquiry comments yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {postComments
                      .filter(c => !c.parentId || !postComments.some(p => p.id === c.parentId))
                      .map(c => {
                        const replies = postComments.filter(r => r.parentId === c.id)
                        return (
                          <div key={c.id} style={{ background: 'var(--pink-50)', border: '1px solid var(--border)', borderRadius: '10px', padding: '12px 14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <div className="comm-feed-avatar" style={{ width: '28px', height: '28px', fontSize: '.76rem' }}>
                                  {(c.authorName || 'U').charAt(0).toUpperCase()}
                                </div>
                                <strong style={{ fontSize: '.88rem' }}>{c.authorName}</strong>
                                {c.authorUsername && (
                                  <span style={{ fontSize: '.8rem', fontWeight: 700, color: 'var(--red-dark)' }}>@{c.authorUsername}</span>
                                )}
                                <span className="muted" style={{ fontSize: '.76rem' }}>ID #{c.userId}</span>
                                <span style={{ fontSize: '.72rem', fontWeight: 700, color: c.authorStatus === 'blocked' ? '#dc2626' : '#16a34a' }}>
                                  ● {c.authorStatus === 'blocked' ? 'BLOCKED' : 'ACTIVE'}
                                </span>
                              </div>
                              <span className="muted" style={{ fontSize: '.75rem' }}>
                                {new Date(c.createdAt).toLocaleString('en-IN')}
                              </span>
                            </div>

                            <p style={{ margin: '0 0 8px', fontSize: '.88rem', color: 'var(--ink)' }}>{c.message}</p>

                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              <button className="btn btn-sm btn-ghost" onClick={() => setReplyTarget(c)}>
                                ↩ Reply
                              </button>
                              <button className="btn btn-sm btn-outline-danger" onClick={() => handleCommentReportOpen(c)}>
                                ⚑ Report ID
                              </button>
                              <button className="btn btn-sm btn-ghost" style={{ color: '#dc2626' }} onClick={() => handleCommentDelete(c)}>
                                🗑 Delete
                              </button>
                            </div>

                            {replies.length > 0 && (
                              <div style={{ marginTop: '10px', paddingLeft: '14px', borderLeft: '2px solid var(--red)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {replies.map(rep => (
                                  <div key={rep.id} style={{ background: 'var(--white)', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 10px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '4px', fontSize: '.8rem' }}>
                                      <div>
                                        <strong>{rep.authorName}</strong>
                                        {rep.authorUsername && <span style={{ color: 'var(--red-dark)', fontWeight: 700 }}> @{rep.authorUsername}</span>}
                                        <span className="muted"> · ID #{rep.userId}</span>
                                      </div>
                                      <span className="muted">{new Date(rep.createdAt).toLocaleString('en-IN')}</span>
                                    </div>
                                    <p style={{ margin: '0 0 6px', fontSize: '.84rem' }}>{rep.message}</p>
                                    <div style={{ display: 'flex', gap: '6px' }}>
                                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleCommentReportOpen(rep)}>
                                        ⚑ Report ID
                                      </button>
                                      <button className="btn btn-sm btn-ghost" style={{ color: '#dc2626' }} onClick={() => handleCommentDelete(rep)}>
                                        🗑 Delete
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                  </div>
                )}

                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
                  {replyTarget && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--pink-50)', padding: '6px 10px', borderRadius: '6px', marginBottom: '8px', fontSize: '.82rem' }}>
                      <span>Replying to <strong>{replyTarget.authorName}</strong> (ID #{replyTarget.userId})</span>
                      <button className="btn btn-sm btn-ghost" onClick={() => setReplyTarget(null)}>Cancel</button>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      className="form-input"
                      placeholder={replyTarget ? `Write an Admin reply to ${replyTarget.authorName}...` : 'Write an Admin comment on this post...'}
                      value={adminReplyText}
                      onChange={e => setAdminReplyText(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && doPostAdminComment()}
                      style={{ flex: 1 }}
                    />
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={doPostAdminComment}
                      disabled={actionLoading || !adminReplyText.trim()}
                    >
                      Post
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Report / Remove Enquiry Comment or User ID Modal */}
      {reportingComment && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setReportingComment(null) }}>
          <div className="modal" style={{ maxWidth: '500px' }}>
            <h3 style={{ marginBottom: '8px' }}>Report Enquiry Comment / User ID</h3>
            <p className="muted small" style={{ marginBottom: '12px' }}>
              {reportingComment.authorName}
              {reportingComment.authorUsername ? ` (@${reportingComment.authorUsername})` : ''} · User ID #{reportingComment.userId}
            </p>
            <div style={{ background: 'var(--pink-50)', border: '1px solid var(--border)', borderRadius: '8px', padding: '10px 12px', fontSize: '.85rem', marginBottom: '12px' }}>
              “{reportingComment.message}”
            </div>
            <textarea
              className="form-input"
              placeholder="Reason for reporting this comment / user ID (min 5 chars)"
              value={commentReportReason}
              onChange={e => setCommentReportReason(e.target.value)}
              rows={3}
              style={{ width: '100%', marginBottom: '12px' }}
              autoFocus
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '.86rem', marginBottom: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={commentReportDelete}
                onChange={e => setCommentReportDelete(e.target.checked)}
              />
              Delete this enquiry comment (and any replies)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '.86rem', marginBottom: '16px', cursor: 'pointer', color: '#dc2626', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={commentReportBlock}
                onChange={e => setCommentReportBlock(e.target.checked)}
              />
              Block / suspend User ID #{reportingComment.userId}
            </label>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setReportingComment(null)}>Cancel</button>
              <button
                className="btn"
                style={{ background: '#dc2626', color: '#fff' }}
                onClick={doCommentReport}
                disabled={actionLoading || commentReportReason.trim().length < 5}
              >
                {actionLoading ? 'Submitting…' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectId !== null && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setRejectId(null) }}>
          <div className="modal" style={{ maxWidth: '480px' }}>
            <h3 style={{ marginBottom: '8px' }}>Reject Post</h3>
            <p className="muted small" style={{ marginBottom: '12px' }}>"{rejectTitle}" — the user will see this reason.</p>
            <textarea
              className="form-input"
              placeholder="Reason for rejection (required, min 5 chars)"
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              rows={4}
              style={{ width: '100%', marginBottom: '16px' }}
              autoFocus
            />
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setRejectId(null)}>No, Cancel</button>
              <button
                className="btn"
                style={{ background: '#dc2626', color: '#fff' }}
                onClick={doReject}
                disabled={actionLoading || !rejectReason.trim() || rejectReason.trim().length < 5}
              >
                {actionLoading ? 'Rejecting…' : 'Yes, Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Dialog */}
      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          cancelLabel="No, Cancel"
          danger={confirm.danger}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}

      {/* Undo Toast */}
      {undo && (
        <UndoToast
          message={undo.message}
          onUndo={undo.onUndo}
          onDismiss={() => setUndo(null)}
        />
      )}
    </div>
  )
}
