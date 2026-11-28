-- 0020 — The Resend key now comes from web/.env.local: `npm run email:sync` copies
-- RESEND_API_KEY / EMAIL_FROM / NEXT_PUBLIC_SITE_URL into Vault with the service-role key.
grant execute on function vault_put(text, text) to service_role;
