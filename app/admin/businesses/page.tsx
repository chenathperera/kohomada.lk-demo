import Link from 'next/link';
import AdminHeader from '@/components/admin/AdminHeader';
import StatusActions from '@/components/admin/StatusActions';
import StatusBadge from '@/components/admin/StatusBadge';
import { formatDate } from '@/components/admin/format';
import { requireAdmin } from '@/lib/auth';
import { listForAdmin, parsePage, parseStatus } from '@/lib/businesses';
import { BUSINESS_STATUSES, type BusinessStatus } from '@/models/Business';

export const dynamic = 'force-dynamic';

const label = (status: string) => status[0].toUpperCase() + status.slice(1);

function listUrl(status: BusinessStatus | undefined, page = 1) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (page > 1) params.set('page', String(page));
  return params.size ? `/admin/businesses?${params}` : '/admin/businesses';
}

export default async function BusinessesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const status = parseStatus(query.status);
  const { businesses, total, page, pages } = await listForAdmin(status, parsePage(query.page));

  return (
    <>
      <AdminHeader email={admin.email} current="businesses" />
      <main className="admin-main">
        <h1>Businesses</h1>
        <nav className="filters" aria-label="Filter by status">
          {[undefined, ...BUSINESS_STATUSES].map(option => (
            <Link key={option ?? 'all'} href={listUrl(option)} aria-current={option === status ? 'page' : undefined}>
              {option ? label(option) : 'All'}
            </Link>
          ))}
        </nav>
        <div className="panel">
          {businesses.length === 0 ? (
            <p className="empty">{status ? `No ${status} businesses.` : 'No businesses have registered yet.'}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Business</th><th>Category</th><th>Town</th><th>Submitted</th><th>Status</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {businesses.map(business => (
                    <tr key={business.id}>
                      <td>{business.name}</td>
                      <td>{business.category}</td>
                      <td>{business.town}</td>
                      <td>{formatDate(business.createdAt)}</td>
                      <td><StatusBadge status={business.status} /></td>
                      <td>
                        <div className="row-actions">
                          <Link href={`/admin/businesses/${business.id}`}>View details</Link>
                          <StatusActions id={business.id} name={business.name} status={business.status} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="pages">
          <span className="muted">{total} in this list{pages > 1 ? `, page ${page} of ${pages}` : ''}</span>
          <span className="row-actions">
            {page > 1 && <Link href={listUrl(status, page - 1)}>Previous</Link>}
            {page < pages && <Link href={listUrl(status, page + 1)}>Next</Link>}
          </span>
        </div>
      </main>
    </>
  );
}
