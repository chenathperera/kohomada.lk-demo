import { redirect } from 'next/navigation';
import LoginForm from '@/components/admin/LoginForm';
import { getAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  // If the database is down, still show the form; signing in will report the problem.
  const admin = await getAdmin().catch(() => null);
  if (admin) redirect('/admin/dashboard');
  return (
    <main className="login">
      <LoginForm />
    </main>
  );
}
