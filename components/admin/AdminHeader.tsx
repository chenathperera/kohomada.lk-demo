import Link from 'next/link';
import LogoutButton from './LogoutButton';

export default function AdminHeader({ email, current }: { email: string; current: 'dashboard' | 'businesses' }) {
  return (
    <header className="admin-header">
      <div>
        <Link className="admin-brand" href="/admin/dashboard">kohomada<b>.lk</b> admin</Link>
        <nav className="admin-nav" aria-label="Admin">
          <Link href="/admin/dashboard" aria-current={current === 'dashboard' ? 'page' : undefined}>Dashboard</Link>
          <Link href="/admin/businesses" aria-current={current === 'businesses' ? 'page' : undefined}>Businesses</Link>
        </nav>
        <span className="admin-user">{email}</span>
        <LogoutButton />
      </div>
    </header>
  );
}
