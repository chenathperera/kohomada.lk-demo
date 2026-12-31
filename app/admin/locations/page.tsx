import Link from 'next/link';
import AdminHeader from '@/components/admin/AdminHeader';
import LocationList from '@/components/admin/LocationList';
import { formatDate } from '@/components/admin/format';
import { requireAdmin } from '@/lib/auth';
import { listLocations } from '@/lib/locations';

export const dynamic = 'force-dynamic';

export default async function LocationsPage() {
  const admin = await requireAdmin();
  const locations = (await listLocations()).map(location => ({ ...location, changed: formatDate(location.updatedAt) }));
  return (
    <>
      <AdminHeader email={admin.email} current="locations" />
      <main className="admin-main">
        <div className="title-row">
          <div>
            <h1>Locations</h1>
            <p className="muted">Choose the photos visitors see behind the home page search when they pick a town.</p>
          </div>
          <Link className="btn btn-primary" href="/admin/locations/new">Add location</Link>
        </div>
        <LocationList locations={locations} />
      </main>
    </>
  );
}
