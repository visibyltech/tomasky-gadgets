import { supabase } from './supabase';
type StorageRef = { path: string };
export const ref = (_storage: unknown, path: string): StorageRef => ({ path });
export async function uploadBytes(fileRef: StorageRef, file: Blob, options?: { contentType?: string }) {
  const parts = fileRef.path.split('/');
  const bucket = parts.shift() || 'uploads';
  const path = parts.join('/');
  const { data, error } = await supabase.storage.from(bucket).upload(path, file, { contentType: options?.contentType, upsert: true });
  if (error) throw error;
  return data;
}
export async function getDownloadURL(fileRef: StorageRef) {
  const parts = fileRef.path.split('/');
  const bucket = parts.shift() || 'uploads';
  const path = parts.join('/');
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
