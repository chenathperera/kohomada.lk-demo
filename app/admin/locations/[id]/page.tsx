import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdminHeader from '@/components/admin/AdminHeader';
import LocationForm from '@/components/admin/LocationForm';
import { requireAdmin } from '@/lib/auth';
import { listLocations } from '@/lib/locations';

export const dynamic = 'force-dynamic';

export default async function EditLocationPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const locations = await listLocations();
  const location = locations.find(item => item.id === id);
  if (!location) notFound();
  return (
    <>
      <AdminHeader email={admin.email} current="locations" />
      <main className="admin-main">
        <p><Link href="/admin/locations">Back to locations</Link></p>
        <h1>Edit {location.town}</h1>
        <LocationForm location={location} taken={locations.filter(item => item !== location).map(item => item.town)} />
      </main>
    </>
  );
}
