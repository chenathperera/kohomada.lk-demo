import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdminHeader from '@/components/admin/AdminHeader';
import StatusActions from '@/components/admin/StatusActions';
import StatusBadge from '@/components/admin/StatusBadge';
import { formatDate } from '@/components/admin/format';
import { requireAdmin } from '@/lib/auth';
import { getForAdmin } from '@/lib/businesses';
import { formatPhone } from '@/lib/phone';
import { objectIdSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export default async function BusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const business = objectIdSchema.safeParse(id).success ? await getForAdmin(id) : null;
  if (!business) notFound();

  const pin = business.location && `${business.location.lat.toFixed(5)}, ${business.location.lng.toFixed(5)}`;
  return (
    <>
      <AdminHeader email={admin.email} current="businesses" />
      <main className="admin-main">
        <p><Link href="/admin/businesses">Back to businesses</Link></p>
        <div className="title-row">
          <h1>{business.name}</h1>
          <StatusBadge status={business.status} />
        </div>
        <dl className="panel details">
          <dt>Business name</dt><dd>{business.name}</dd>
          <dt>Category</dt><dd>{business.category}</dd>
          <dt>Phone / WhatsApp</dt><dd>{formatPhone(business.phone)}</dd>
          <dt>Street address</dt><dd>{business.address}</dd>
          <dt>Town</dt><dd>{business.town}</dd>
          <dt>Map location</dt>
          <dd>
            {pin
              ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pin)}`} target="_blank" rel="noopener">{pin}</a>
              : 'No pin given'}
          </dd>
          <dt>Submitted</dt><dd>{formatDate(business.createdAt)}</dd>
          <dt>Last changed</dt><dd>{formatDate(business.updatedAt)}</dd>
        </dl>
        <div className="row-actions">
          <StatusActions id={business.id} name={business.name} status={business.status} />
        </div>
      </main>
    </>
  );
}
