import type { PropertyStatus } from '../lib/types'

const LABEL: Record<PropertyStatus, string> = {
  pending: 'Pending approval',
  approved: 'Live',
  rejected: 'Rejected',
}

export default function StatusBadge({ status }: { status: PropertyStatus }) {
  return <span className={`status status-${status}`}>{LABEL[status]}</span>
}
