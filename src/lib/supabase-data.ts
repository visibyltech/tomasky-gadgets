import { supabase } from './supabase';

type Ref = { table: string; id?: string; parent?: string };
type Filter = { field: string; op: string; value: any };
type QueryRef = Ref & { filters?: Filter[]; sort?: { field: string; direction: 'asc'|'desc' }; take?: number };
const TABLE = import.meta.env.VITE_SUPABASE_RECORDS_TABLE || 'app_records';
const pathOf = (segments: string[]) => segments.filter(Boolean).join('/');
export const collection = (_db: unknown, ...segments: string[]): Ref => ({ table: pathOf(segments) });
export const doc = (_dbOrRef: unknown, ...segments: string[]): Ref => {
  const all = segments.length ? segments : [];
  const parent = pathOf(all.slice(0, -1));
  return { table: parent, id: all[all.length - 1] };
};
export const where = (field: string, op: string, value: any): Filter => ({ field, op, value });
export const orderBy = (field: string, direction: 'asc'|'desc' = 'asc') => ({ field, direction });
export const limit = (take: number) => ({ take });
export function query(ref: Ref, ...parts: any[]): QueryRef {
  return { ...ref, filters: parts.filter((p) => p?.field && p?.op).map((p) => p as Filter), sort: parts.find((p) => p?.field && p?.direction), take: parts.find((p) => p?.take)?.take };
}
const payload = (row: any) => row?.data ?? {};
const rowDoc = (row: any) => ({ id: row.record_id, data: () => payload(row), exists: () => Boolean(row), ...payload(row) });
async function read(ref: QueryRef) {
  let req = supabase.from(TABLE).select('*').eq('collection_name', ref.table);
  if (ref.id) req = req.eq('record_id', ref.id);
  if (ref.parent) req = req.eq('parent_id', ref.parent);
  for (const f of ref.filters || []) {
    const key = `data->>${f.field}`;
    if (f.op === '==') req = req.filter(key, 'eq', String(f.value));
    else if (f.op === '!=') req = req.filter(key, 'neq', String(f.value));
    else if (f.op === '>') req = req.filter(key, 'gt', String(f.value));
    else if (f.op === '>=') req = req.filter(key, 'gte', String(f.value));
    else if (f.op === '<') req = req.filter(key, 'lt', String(f.value));
    else if (f.op === '<=') req = req.filter(key, 'lte', String(f.value));
  }
  if (ref.sort) req = req.order(`data->>${ref.sort.field}`, { ascending: ref.sort.direction === 'asc' });
  if (ref.take) req = req.limit(ref.take);
  const { data, error } = await req;
  if (error) throw error;
  return data || [];
}
export async function getDoc(ref: Ref) {
  const { data, error } = await supabase.from(TABLE).select('*').eq('collection_name', ref.table).eq('record_id', ref.id || '').maybeSingle();
  if (error) throw error;
  return rowDoc(data);
}
export const getDocs = async (ref: QueryRef) => {
  const rows = await read(ref);
  return { docs: rows.map(rowDoc), size: rows.length, empty: !rows.length, forEach: (fn: (d: any) => void) => rows.forEach((r) => fn(rowDoc(r))) };
}
export async function addDoc(ref: Ref, data: any) {
  const id = crypto.randomUUID();
  const { error } = await supabase.from(TABLE).insert({ collection_name: ref.table, record_id: id, parent_id: ref.parent || null, data });
  if (error) throw error;
  return { id };
}
export async function setDoc(ref: Ref, data: any, options?: { merge?: boolean }) {
  let next = data;
  if (options?.merge) { const old = await getDoc(ref); next = { ...(old.exists() ? old.data() : {}), ...data }; }
  const { error } = await supabase.from(TABLE).upsert({ collection_name: ref.table, record_id: ref.id, parent_id: ref.parent || null, data: next }, { onConflict: 'collection_name,record_id' });
  if (error) throw error;
}
export async function updateDoc(ref: Ref, data: any) {
  const old = await getDoc(ref);
  if (!old.exists()) throw new Error(`Record ${ref.table}/${ref.id} not found`);
  const { error } = await supabase.from(TABLE).update({ data: { ...old.data(), ...data } }).eq('collection_name', ref.table).eq('record_id', ref.id || '');
  if (error) throw error;
}
export const serverTimestamp = () => new Date().toISOString();
export const deleteDoc = async (ref: Ref) => { const { error } = await supabase.from(TABLE).delete().eq('collection_name', ref.table).eq('record_id', ref.id || ''); if (error) throw error; };
