import Link from 'next/link';
import AdminHeader from '@/components/admin/AdminHeader';
import LocationForm from '@/components/admin/LocationForm';
import { requireAdmin } from '@/lib/auth';
import { listLocations } from '@/lib/locations';

export const dynamic = 'force-dynamic';

export default async function NewLocationPage() {
  const admin = await requireAdmin();
  const taken = (await listLocations()).map(location => location.town);
  return (
    <>
      <AdminHeader email={admin.email} current="locations" />
      <main className="admin-main">
        <p><Link href="/admin/locations">Back to locations</Link></p>
        <h1>Add location</h1>
        <LocationForm taken={taken} />
      </main>
    </>
  );
}
