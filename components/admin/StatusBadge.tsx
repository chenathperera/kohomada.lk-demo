import type { BusinessStatus } from '@/models/Business';

export default function StatusBadge({ status }: { status: BusinessStatus }) {
  return <span className={`status status-${status}`}>{status[0].toUpperCase() + status.slice(1)}</span>;
}
