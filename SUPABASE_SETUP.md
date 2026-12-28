# Tomasky Gadgets — Supabase conversion

Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the frontend. Supabase Auth Google OAuth must be enabled and callback URLs configured in Supabase and Google Cloud.

The existing customer/admin/order/installment/catalog override workflows now use the Supabase data adapter in src/lib/supabase-data.ts, preserving legacy collection paths. The adapter expects an app_records table with collection_name, record_id, parent_id, and JSONB data; optional setup SQL is supplied at supabase/schema.sql.

IMPORTANT: Owner says the developer already has a Supabase schema/admin system. Map the adapter to that existing schema and role checks instead of creating duplicate tables. Do not overwrite or duplicate existing records. The SQL is optional test scaffold only.

Storage helper uses first path segment as Supabase bucket (payment-receipts, swap-uploads). Create buckets and policies in Supabase; private bucket usage should use signed URLs.

Admin checks must be enforced by the existing Supabase admin role/RLS and server-side endpoints, not the frontend bootstrap email alone. The included SQL policy is permissive for test only and is not production safe.

CredPal and Paystack secret keys remain server-only Express environment variables; never put live keys in VITE_ variables or source ZIP. Test payment webhooks and persist status changes against the developer's real Supabase schema before production.
