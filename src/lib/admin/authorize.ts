import { cache } from 'react';
import { serverSupabase } from '../supabase/server';

export const adminAccess = cache(async () => {
  const db = await serverSupabase();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) return { status: 401 } as const;
  const membership = await db.from('admin_memberships').select('active').eq('user_id', user.id).maybeSingle();
  if (membership.error) throw new Error('Could not verify admin membership');
  if (!membership.data?.active) return { status: 403 } as const;
  return { status: 200, user, db } as const;
});
