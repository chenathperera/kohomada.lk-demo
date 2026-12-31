import Link from 'next/link';
import AdminHeader from '@/components/admin/AdminHeader';
import { requireAdmin } from '@/lib/auth';
import { countByStatus } from '@/lib/businesses';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const admin = await requireAdmin();
  const counts = await countByStatus();
  const cards = [
    { label: 'Total businesses', value: counts.total, href: '/admin/businesses' },
    { label: 'Pending', value: counts.pending, href: '/admin/businesses?status=pending' },
    { label: 'Approved', value: counts.approved, href: '/admin/businesses?status=approved' },
    { label: 'Rejected', value: counts.rejected, href: '/admin/businesses?status=rejected' },
  ];
  return (
    <>
      <AdminHeader email={admin.email} current="dashboard" />
      <main className="admin-main">
        <h1>Dashboard</h1>
        <div className="counts">
          {cards.map(card => (
            <Link key={card.label} href={card.href}>
              <strong>{card.value}</strong>
              {card.label}
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
