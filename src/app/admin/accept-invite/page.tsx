'use client';

import { createBrowserClient } from '@supabase/ssr';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';

const invalidInvite = 'This invitation or recovery link is invalid or has expired. Ask your administrator for a new link.';

export default function AcceptInvite() {
  const client = useRef<ReturnType<typeof createBrowserClient> | null>(null);
  const initialization = useRef<Promise<string | null> | null>(null);
  const [status, setStatus] = useState<'checking' | 'ready' | 'invalid'>('checking');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    // Reuse initialization when Strict Mode replays effects: the fragment is consumed only once.
    initialization.current ??= (async () => {
      const fragment = window.location.hash.slice(1);
      if (fragment) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      const params = new URLSearchParams(fragment);
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      const type = params.get('type');
      if (fragment && (params.has('error') || params.has('error_code') || !accessToken || !refreshToken || (type !== 'invite' && type !== 'recovery'))) return invalidInvite;

      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key) return 'Password setup is unavailable. Contact your administrator.';
      try {
        const db = createBrowserClient(url, key, { auth: { detectSessionInUrl: false } });
        client.current = db;
        if (accessToken && refreshToken) {
          const { data, error } = await db.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          return error || !data.session ? invalidInvite : null;
        }
        const { data, error } = await db.auth.getUser();
        return error || !data.user ? invalidInvite : null;
      } catch {
        return invalidInvite;
      }
    })();
    void initialization.current.then(message => {
      if (!active) return;
      setError(message);
      setStatus(message ? 'invalid' : 'ready');
    });
    return () => { active = false; };
  }, []);

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== 'ready' || saving || !client.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = String(fields.get('password') ?? '');
    if (password.length < 12) { setError('Use at least 12 characters.'); return; }
    if (password !== fields.get('confirmation')) { setError('Passwords do not match.'); return; }
    setError(null);
    setSaving(true);
    try {
      const { error } = await client.current.auth.updateUser({ password });
      if (error) {
        if (error.status === 401 || error.status === 403 || error.code === 'session_not_found' || error.code === 'refresh_token_not_found') {
          setStatus('invalid');
          setError(invalidInvite);
        } else {
          setError('Could not save your password. Try a different password or ask your administrator for a new link.');
        }
        return;
      }
      form.reset();
      // A full navigation ensures server-rendered admin pages read the new session cookies.
      window.location.replace('/admin/platforms');
    } catch {
      setError('Could not save your password. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return <main className="admin-main">
    <form className="admin-card" onSubmit={savePassword}>
      <h1>Set your password</h1>
      <p>SHUK admin is invitation-only. Use your invitation or recovery email to choose a password.</p>
      {status === 'checking' && <p role="status">Checking your invitation…</p>}
      {status === 'ready' && <>
        <p id="password-help">Use at least 12 characters.</p>
        <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" minLength={12} autoComplete="new-password" aria-describedby="password-help" required disabled={saving} /></div>
        <div className="field"><label htmlFor="confirmation">Confirm password</label><input id="confirmation" name="confirmation" type="password" minLength={12} autoComplete="new-password" required disabled={saving} /></div>
      </>}
      {error && <p className="field-error" role="alert">{error}</p>}
      {status === 'ready' && <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save password'}</button>}
      <Link href="/admin/sign-in">Back to sign in</Link>
    </form>
  </main>;
}
