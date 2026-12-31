import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdminHeader from '@/components/admin/AdminHeader';
import CategoryForm from '@/components/admin/CategoryForm';
import StatusActions from '@/components/admin/StatusActions';
import StatusBadge from '@/components/admin/StatusBadge';
import { formatDate } from '@/components/admin/format';
import { requireAdmin } from '@/lib/auth';
import { getForAdmin } from '@/lib/businesses';
import { formatHours } from '@/lib/hours';
import { formatPhone } from '@/lib/phone';
import { objectIdSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const NOT_GIVEN = 'Not given';
// Businesses from the first registration form have no owner account.
const NO_ACCOUNT = 'No owner account';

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
          <dt>Category</dt><dd><CategoryForm id={business.id} saved={business.category} /></dd>
          {business.healthProviderType && (
            <>
              <dt>Health provider type</dt><dd>{business.healthProviderType}</dd>
            </>
          )}
          {business.healthProviderType === 'Doctor / Medical Practitioner' && (
            <>
              <dt>SLMC license number</dt><dd><strong>{business.slmcNumber ?? NOT_GIVEN}</strong></dd>
              <dt>Medical specialty</dt><dd>{business.doctorSpecialty ?? NOT_GIVEN}</dd>
              <dt>Qualifications</dt><dd>{business.doctorQualifications ?? NOT_GIVEN}</dd>
              <dt>Channeling fee</dt><dd>{business.channelingFee ? `LKR ${business.channelingFee.toLocaleString()}` : NOT_GIVEN}</dd>
              <dt>Conditions treated</dt><dd>{business.doctorTreats ?? NOT_GIVEN}</dd>
              <dt>Hospital / clinic attachment</dt><dd>{business.doctorHospital ?? NOT_GIVEN}</dd>
            </>
          )}
          <dt>Business type</dt><dd>{business.businessType ?? NOT_GIVEN}</dd>
          <dt>BR number</dt><dd>{business.brNumber ?? NOT_GIVEN}</dd>
          <dt>Year established</dt><dd>{business.yearEstablished ?? NOT_GIVEN}</dd>
          <dt>Operating hours</dt><dd>{business.hours ? formatHours(business.hours) : NOT_GIVEN}</dd>
          <dt>Payment methods</dt><dd>{business.payments.join(', ') || NOT_GIVEN}</dd>
          <dt>Description</dt><dd>{business.description || NOT_GIVEN}</dd>
          <dt>Logo</dt>
          <dd>
            {/* eslint-disable-next-line @next/next/no-img-element -- already small, and served by the Blob store */}
            {business.logoUrl ? <img className="logo" src={business.logoUrl} alt={`${business.name} logo`} /> : NOT_GIVEN}
          </dd>
          <dt>Owner</dt><dd>{business.owner?.name ?? NO_ACCOUNT}</dd>
          <dt>Owner email</dt><dd>{business.owner?.email ?? NO_ACCOUNT}</dd>
          <dt>Phone / WhatsApp</dt><dd>{formatPhone(business.phone)}</dd>
          <dt>Street address</dt><dd>{business.address}</dd>
          <dt>Town</dt><dd>{business.district ? `${business.town}, ${business.district} District` : business.town}</dd>
          <dt>Website / social link</dt>
          <dd>{business.website ? <a href={business.website} target="_blank" rel="noopener noreferrer nofollow">{business.website}</a> : NOT_GIVEN}</dd>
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
