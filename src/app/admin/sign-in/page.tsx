import { redirect } from 'next/navigation';
import { serverSupabase } from '../../../lib/supabase/server';

async function signIn(formData: FormData) {
  'use server';
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  const db = await serverSupabase();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) redirect('/admin/sign-in?failed=1');
  redirect('/admin/platforms');
}

export default async function SignIn({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const { failed } = await searchParams;
  return <main className="admin-main">
    <form className="admin-card" action={signIn}>
      <div className="admin-brand"><strong>SHUK</strong><span>Admin</span></div>
      <h1>Sign in</h1>
      <p className="meta">Invitation only. Use the link your administrator sent to set a password.</p>
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      {failed && <p className="field-error" role="alert">Could not sign in.</p>}
      <button className="primary-button" type="submit">Sign in</button>
    </form>
  </main>;
}
