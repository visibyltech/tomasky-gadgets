import { createClient, type SupabaseClient, type User as SupabaseUser } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const supabase: SupabaseClient = createClient(url || 'https://placeholder.supabase.co', anonKey || 'placeholder-anon-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export type User = (SupabaseUser & { uid: string; emailVerified: boolean; displayName: string | null; providerData: { providerId: string; email: string | null }[] }) | null;
export const auth = {
  get currentUser(): User {
    const u = supabase.auth.getSession().then(({ data }) => data.session?.user ?? null);
    // Legacy page code reads currentUser synchronously; use the cached auth state below.
    return cachedUser;
  },
};
let cachedUser: User = null;
supabase.auth.getSession().then(({ data }) => { cachedUser = toUser(data.session?.user ?? null); });
supabase.auth.onAuthStateChange((_event, session) => { cachedUser = toUser(session?.user ?? null); });
function toUser(u: SupabaseUser | null): User {
  if (!u) return null;
  return Object.assign(u, {
    uid: u.id,
    emailVerified: Boolean(u.email_confirmed_at),
    displayName: (u.user_metadata?.full_name || u.user_metadata?.name || null) as string | null,
    providerData: [{ providerId: u.app_metadata?.provider || 'email', email: u.email || null }],
  });
}
export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
  if (error) throw error;
}
export async function signOutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
export function onAuthStateChanged(_auth: unknown, callback: (user: User) => void) {
  callback(cachedUser);
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(toUser(session?.user ?? null)));
  return () => data.subscription.unsubscribe();
}
export const googleProvider = {};
export const db = supabase;
export const storage = supabase.storage;
export const serverTimestamp = () => new Date().toISOString();
export enum OperationType { CREATE='create', UPDATE='update', DELETE='delete', LIST='list', GET='get', WRITE='write' }
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  console.error('Supabase data error', { error: error instanceof Error ? error.message : String(error), operationType, path });
  throw error instanceof Error ? error : new Error(String(error));
}
export async function testFirestoreConnection() {
  if (!url || !anonKey) console.warn('Supabase environment variables are missing. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
}
