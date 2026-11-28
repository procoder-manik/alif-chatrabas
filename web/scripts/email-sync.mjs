// Copies the e-mail settings from .env.local into the database's Vault, where the
// every-minute e-mail job reads them.  Run:  npm run email:sync
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const service = env.SUPABASE_SERVICE_ROLE_KEY;
const values = {
  resend_api_key: env.RESEND_API_KEY,
  email_from: env.EMAIL_FROM,
  // links in e-mails must open on members' phones: the live address, never localhost
  site_url: (env.EMAIL_SITE_URL || "https://alif-chatrabas.manikhossain.in").replace(/\/+$/, ""),
};

const fail = (m) => (console.error(`✗ ${m}`), process.exit(1));
if (!url) fail("NEXT_PUBLIC_SUPABASE_URL নেই");
if (!service) fail("SUPABASE_SERVICE_ROLE_KEY নেই — Supabase → Project Settings → API Keys থেকে service_role (secret) key দিন");
if (!/^[\x21-\x7e]+$/.test(service) || service.length < 30)
  fail("SUPABASE_SERVICE_ROLE_KEY ঠিক নয় — উদাহরণের লেখা নয়, Supabase থেকে কপি করা আসল key দিন (শুধু ইংরেজি অক্ষর/সংখ্যা, eyJ… বা sb_secret_… দিয়ে শুরু)");
if (!/^[\x21-\x7e]+$/.test(env.RESEND_API_KEY || "")) fail("RESEND_API_KEY-তে বাংলা বা ফাঁকা অক্ষর আছে — Resend থেকে কপি করা আসল key দিন");
if (!/^re_[\w-]{8,}$/.test(values.resend_api_key || "")) fail("RESEND_API_KEY নেই বা ভুল (re_ দিয়ে শুরু হয়)");
if (!/@/.test(values.email_from || "")) fail('EMAIL_FROM নেই — যেমন: EMAIL_FROM="আলিফ ছাত্রাবাস <noreply@manikhossain.in>"');

for (const [name, value] of Object.entries(values)) {
  if (!value) continue;
  const r = await fetch(`${url}/rest/v1/rpc/vault_put`, {
    method: "POST",
    headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_name: name, p_value: value }),
  });
  if (!r.ok) fail(`${name}: ${r.status} ${await r.text()}`);
  console.log(`✓ ${name}${name === "resend_api_key" ? ` (…${value.slice(-4)})` : `: ${value}`}`);
}
console.log("হয়ে গেছে — ১ মিনিটের মধ্যে জমে থাকা ইমেইল যেতে শুরু করবে।");
