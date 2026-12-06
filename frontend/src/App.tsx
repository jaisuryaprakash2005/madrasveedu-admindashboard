import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import { useAuth } from './lib/auth'
import Login from './pages/Login'

// Each admin page is code-split; Mapbox only loads on the add/review property pages.
const CommunityManager = lazy(() => import('./pages/CommunityManager'))
const AddProperty = lazy(() => import('./pages/AddProperty'))
const Admins = lazy(() => import('./pages/Admins'))
const AdsManager = lazy(() => import('./pages/AdsManager'))
const BuildersManager = lazy(() => import('./pages/BuildersManager'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Enquiries = lazy(() => import('./pages/Enquiries'))
const Properties = lazy(() => import('./pages/Properties'))
const PropertyReview = lazy(() => import('./pages/PropertyReview'))
const SectionManager = lazy(() => import('./pages/SectionManager'))
const Users = lazy(() => import('./pages/Users'))
const YoutubeManager = lazy(() => import('./pages/YoutubeManager'))

export default function App() {
  const { admin, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="page-loading">Loading…</div>
  if (!admin) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    )
  }
  return (
    <Layout>
      <div className="page-transition" key={location.pathname}>
      <Suspense fallback={<div className="page-loading" role="status"><span className="spinner" /></div>}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/properties" element={<Properties />} />
        <Route path="/properties/new" element={<AddProperty />} />
        <Route path="/properties/:id" element={<PropertyReview />} />
        <Route path="/users" element={<Users />} />
        <Route path="/admins" element={<Admins />} />
        <Route path="/enquiries" element={<Enquiries />} />
        <Route path="/ads" element={<AdsManager />} />
        <Route path="/builders" element={<BuildersManager />} />
        <Route path="/careers" element={<SectionManager sectionKey="careers" />} />
        <Route path="/youtube-links" element={<YoutubeManager />} />
        <Route path="/blogs" element={<SectionManager sectionKey="blogs" />} />
        <Route path="/guide" element={<SectionManager sectionKey="guide" />} />
        <Route path="/community" element={<CommunityManager />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      </div>
    </Layout>
  )
}
