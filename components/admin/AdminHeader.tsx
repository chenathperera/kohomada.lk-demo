import Link from 'next/link';
import LogoutButton from './LogoutButton';

export default function AdminHeader({ email, current }: { email: string; current: 'dashboard' | 'businesses' | 'locations' }) {
  return (
    <header className="admin-header">
      <div>
        <Link className="admin-brand" href="/admin/dashboard">kohomada<b>.lk</b> admin</Link>
        <nav className="admin-nav" aria-label="Admin">
          <Link href="/admin/dashboard" aria-current={current === 'dashboard' ? 'page' : undefined}>Dashboard</Link>
          <Link href="/admin/businesses" aria-current={current === 'businesses' ? 'page' : undefined}>Businesses</Link>
          <Link href="/admin/locations" aria-current={current === 'locations' ? 'page' : undefined}>Locations</Link>
        </nav>
        <span className="admin-user">{email}</span>
        <LogoutButton />
      </div>
    </header>
  );
}
