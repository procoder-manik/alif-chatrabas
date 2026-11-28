# ডাটাবেসের ব্যাকআপ ও ফেরত আনা

Supabase-এর ফ্রি প্ল্যানে কোনো ব্যাকআপ থাকে না। তাই GitHub প্রতিদিন রাত ৩টায় (বাংলাদেশ সময়) পুরো ডাটাবেসের কপি নেয়, পাসওয়ার্ড দিয়ে **এনক্রিপ্ট** করে, আর **৯০ দিন** রেখে দেয়। repo পাবলিক হলেও এনক্রিপ্ট করা ফাইল পাসওয়ার্ড ছাড়া কেউ খুলতে পারবে না।

ব্যাকআপে যা থাকে:

| অংশ | কী |
| --- | --- |
| `public.dump` | মেসের সব টেবিল, হিসাব, মিল, বাজার, জরিমানা, ভাড়া, ফাংশন, নিরাপত্তার নিয়ম |
| `auth.dump` | লগইন অ্যাকাউন্ট (ইমেইল, Google, Facebook) — যাতে ফেরত আনার পর সবাই আগের মতো লগইন করতে পারে |
| `storage-objects.dump` | NID ও বিলের ছবির রেকর্ড |
| `cron-jobs.txt` | স্বয়ংক্রিয় কাজের তালিকা (জরিমানা, ভাড়া, ইমেইল) |

ব্যাকআপে **যা থাকে না**: Cloudinary-র ছবি (ওগুলো Cloudinary-তে আলাদা নিরাপদে থাকে), Supabase Storage-এর NID ও বিলের আসল ছবি (নিচে দেখুন), আর `.env.local`-এর key (নিজের কাছে রাখুন)।

---

## একবারের সেটআপ (৫ মিনিট)

### ১. ডাটাবেসের ঠিকানা আনুন
Supabase → প্রজেক্ট → উপরে **Connect** বাটন → **Connection String** → **Session pooler** বাছুন (Direct না)। দেখতে এরকম:

```
postgresql://postgres.akbtfpewucnncvoodpcq:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
```

`[YOUR-PASSWORD]`-এর জায়গায় ডাটাবেসের পাসওয়ার্ড বসান। পাসওয়ার্ড মনে না থাকলে: Project Settings → Database → **Reset database password** (সাইটের কিছু বদলাবে না, কারণ সাইট এই পাসওয়ার্ড ব্যবহার করে না)।

### ২. GitHub-এ দুটো Secret বসান
GitHub → `alif-chatrabas` repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Name | Secret |
| --- | --- |
| `SUPABASE_DB_URL` | উপরের পুরো ঠিকানা (পাসওয়ার্ডসহ) |
| `BACKUP_PASSPHRASE` | নিজের বানানো লম্বা একটা গোপন বাক্য, যেমন ৪–৫টা শব্দ |

> ⚠️ `BACKUP_PASSPHRASE` কাগজে লিখে বা পাসওয়ার্ড ম্যানেজারে রেখে দিন। এটা হারালে কোনো ব্যাকআপ আর খোলা যাবে না — GitHub থেকেও আর দেখা যায় না।

### ৩. প্রথম ব্যাকআপ চালিয়ে দেখুন
GitHub → **Actions → Daily database backup → Run workflow**। ১–২ মিনিটে সবুজ ✓ হলে নিচে **Artifacts**-এ `alif-db-তারিখ` ফাইল দেখাবে। এরপর থেকে প্রতিদিন নিজে থেকেই চলবে। কোনোদিন ব্যর্থ হলে GitHub আপনাকে ইমেইলে জানাবে।

---

## ব্যাকআপ নামানো ও খোলা

1. GitHub → **Actions** → যে দিনের ব্যাকআপ দরকার সেই run → নিচে **Artifacts** → নামান (zip)।
2. zip খুলে `alif-db-YYYY-MM-DD.tgz.gpg` বের করুন।
3. খুলুন (পাসওয়ার্ড চাইবে = `BACKUP_PASSPHRASE`):
   ```bash
   gpg -o backup.tgz -d alif-db-YYYY-MM-DD.tgz.gpg
   mkdir backup && tar -xzf backup.tgz -C backup
   ```
   Windows-এ `gpg` না থাকলে **Git Bash**-এ চালান (Git-এর সঙ্গে আসে), অথবা [Gpg4win](https://gpg4win.org) ইনস্টল করুন।

---

## ডাটাবেস ফেরত আনা

PostgreSQL 17-এর `pg_restore`/`psql` লাগবে (PostgreSQL ইনস্টল করলে আসে)।

### ক) একই প্রজেক্টে (ভুল করে ডেটা মুছে গেলে)
```bash
pg_restore --clean --if-exists --no-owner -d "$SUPABASE_DB_URL" backup/public.dump
```
সব টেবিল ব্যাকআপের দিনের অবস্থায় ফিরে আসবে (তার পরের এন্ট্রি হারাবে)। লগইন অ্যাকাউন্ট আগের মতোই থাকে, তাই `auth.dump` লাগবে না।

### খ) নতুন Supabase প্রজেক্টে (পুরোনোটা বন্ধ/ব্লক হলে)
1. Supabase-এ নতুন প্রজেক্ট খুলুন (Region: Singapore)। Database → Extensions থেকে **pg_cron** ও **pg_net** চালু করুন।
2. লগইন অ্যাকাউন্ট আগে:
   ```bash
   pg_restore --data-only --no-owner -d "$NEW_DB_URL" backup/auth.dump
   ```
3. মেসের সব ডেটা ও নিয়ম:
   ```bash
   pg_restore --clean --if-exists --no-owner -d "$NEW_DB_URL" backup/public.dump
   ```
4. `backup/cron-jobs.txt`-এর প্রতিটি কাজ আবার চালু করুন (SQL Editor-এ):
   ```sql
   select cron.schedule('alif-deposit-fines', '30 18 * * *', 'select public.auto_impose_deposit_fines()');
   select cron.schedule('alif-rent-daily',    '40 18 * * *', 'select public.rent_daily()');
   select cron.schedule('alif-send-emails',   '* * * * *',  'select public.send_pending_emails()');
   ```
   (ফাইলে যে সময়/কমান্ড আছে সেটাই দিন।)
5. নতুন প্রজেক্টে Storage bucket তৈরি করুন: `avatars`, `gallery` (public) আর `nid`, `bills` (private), তারপর `storage-objects.dump` ফেরত আনুন ও ছবিগুলো আবার আপলোড করুন (নিচে দেখুন)।
6. সাইটের ঠিকানা ও key বদলান:
   - `web/.env.local` ও Vercel → `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `.env.local`-এ `SUPABASE_SERVICE_ROLE_KEY` বদলে `npm run email:sync` চালান
   - Supabase-এ আবার Google/Facebook চালু করুন ও URL Configuration দিন (`docs/SETUP-EMAIL-LOGIN.md`)
   - Google ও Facebook অ্যাপের Redirect URI-তে নতুন প্রজেক্টের callback ঠিকানা দিন
   - GitHub secret `SUPABASE_DB_URL`-এ নতুন ঠিকানা দিন

---

## Supabase Storage-এর ছবি (NID ও বিল)
এগুলো ডাটাবেস নয়, ফাইল — তাই dump-এ শুধু রেকর্ড থাকে। মাসে একবার Supabase → **Storage** → `nid` ও `bills` bucket থেকে ফাইলগুলো নামিয়ে নিজের Google Drive-এ রেখে দিন। সংখ্যায় কম, তাই কয়েক মিনিটের কাজ।
