# ইমেইল, গুগল ও ফেসবুক লগইন চালু করার নির্দেশিকা

সবকিছু বিনামূল্যে। কোনো key বা পাসওয়ার্ড `.env` ফাইলে বা GitHub-এ রাখার দরকার নেই।

| কী | কোথায় বসাবেন |
| --- | --- |
| Resend API key (সদস্যদের ইমেইল) | **নিজের ওয়েবসাইটে** → ড্যাশবোর্ড → ওয়েবসাইট ও যোগাযোগ → স্বয়ংক্রিয় ইমেইল |
| সাইন-আপ/পাসওয়ার্ড-রিসেট ইমেইল (SMTP) | Supabase ড্যাশবোর্ড → Authentication → Emails → SMTP Settings |
| Google Client ID / Secret | Supabase ড্যাশবোর্ড → Authentication → Sign In / Providers → Google |
| Facebook App ID / Secret | Supabase ড্যাশবোর্ড → Authentication → Sign In / Providers → Facebook |
| Supabase URL ও anon key | এখন `web/.env.local`-এ আছে; Vercel-এ তুললে Project → Settings → Environment Variables-এ একই দুটো |

> গুগল/ফেসবুকের key ওয়েবসাইট থেকে বসানো যায় না, কারণ সেগুলো Supabase-এর নিজের সেটিংস — ওয়েবসাইট থেকে বদলাতে হলে পুরো Supabase অ্যাকাউন্টের চাবি সাইটে রাখতে হতো, যা বিপজ্জনক। একবার বসালেই চিরকাল চলবে।

Supabase-এর callback ঠিকানা (নিচে কয়েক জায়গায় লাগবে):

```
https://akbtfpewucnncvoodpcq.supabase.co/auth/v1/callback
```

---

## ১. ইমেইল (Resend) — ফ্রিতে মাসে ৩০০০টি, দিনে ১০০টি

**নিজের ডোমেইন লাগবেই।** ডোমেইন যাচাই না করলে Resend শুধু আপনার নিজের ইমেইলে পাঠায়, সদস্যদের কাছে যায় না। আপনার `manikhossain.in` আছে — তার একটা সাব-ডোমেইন ব্যবহার করুন (যেমন `alif.manikhossain.in`), তাতে মূল সাইটের ইমেইলে কোনো প্রভাব পড়বে না।

1. **resend.com**-এ ফ্রি অ্যাকাউন্ট খুলুন।
2. **Domains → Add Domain** → `alif.manikhossain.in` লিখুন, Region যেকোনো একটা (যেমন Tokyo / Singapore)।
3. Resend যে ৩–৪টি DNS রেকর্ড দেখাবে (MX, TXT/SPF, DKIM), সেগুলো আপনার ডোমেইন যেখান থেকে কেনা (Namecheap / Hostinger / Cloudflare…) সেখানের **DNS** সেটিংসে হুবহু যোগ করুন। ৫ মিনিট থেকে কয়েক ঘণ্টায় **Verified** দেখাবে।
4. **API Keys → Create API Key** → Permission: *Sending access*, Domain: ওই ডোমেইন → key কপি করুন (`re_` দিয়ে শুরু; এটা একবারই দেখায়)।
5. `web/.env.local` ফাইলে এই লাইনগুলো যোগ করুন (এই ফাইল GitHub-এ যায় না):
   ```
   SUPABASE_SERVICE_ROLE_KEY=Supabase → Project Settings → API Keys → service_role (secret)
   RESEND_API_KEY=re_...
   EMAIL_FROM="আলিফ ছাত্রাবাস <noreply@manikhossain.in>"
   NEXT_PUBLIC_SITE_URL=https://alif-chatrabas.manikhossain.in
   ```
6. `web` ফোল্ডারে টার্মিনালে চালান: `npm run email:sync` → সব ✓ দেখালে হয়ে গেল।
7. ড্যাশবোর্ড → ওয়েবসাইট ও যোগাযোগ → **টেস্ট ইমেইল পাঠান** → কয়েক সেকেন্ড পর **হালনাগাদ**। “পৌঁছেছে” দেখালে কাজ শেষ।

ইমেইল পাঠায় ডাটাবেস নিজে (প্রতি মিনিটে), তাই key-টা `email:sync` দিয়ে ডাটাবেসের Vault-এ কপি হয়। key বদলালে আবার `npm run email:sync` চালাবেন — Vercel-এ এই key বসানোর দরকার নেই।

key টি ডাটাবেসের Vault-এ এনক্রিপ্ট হয়ে থাকে; সাইটে আর কখনো পুরোটা দেখায় না (শুধু শেষ ৪ অক্ষর)।

**কে কখন ইমেইল পান:** জরিমানা বসলে · মাস বন্ধ হওয়ার পর বকেয়া থাকলে · অ্যাকাউন্ট মেসের খাতার সঙ্গে যুক্ত হলে (স্বাগতম)। সদস্যের ইমেইল না থাকলে তিনি পান না — তাই সবাইকে নিজের ইমেইল দিয়ে রেজিস্টার করতে বলুন।

**কীভাবে নিশ্চিত হয়:** প্রতি মিনিটে জমে থাকা ইমেইল দুটো-দুটো করে যায় (Resend-এর ফ্রি সীমা সেকেন্ডে ২টি)। Resend “পেয়েছি” না বললে ৫, ১০, ১৫… মিনিট পরপর ৫ বার পর্যন্ত আবার চেষ্টা হয়। কী হলো তা সেটিংস পাতার তালিকায় বাংলায় দেখায় (যেমন “ডোমেইন এখনো যাচাই হয়নি”)।

### ১ক. সাইন-আপ নিশ্চিতকরণ ও পাসওয়ার্ড-রিসেট ইমেইলও Resend দিয়ে

Supabase নিজে যে ইমেইল পাঠায় তা ঘণ্টায় মাত্র কয়েকটি — একসঙ্গে কয়েকজন রেজিস্টার করলে আটকে যাবে। তাই:

1. Supabase ড্যাশবোর্ড → **Authentication → Emails → SMTP Settings** → *Enable custom SMTP*
2. Sender email: `noreply@alif.manikhossain.in`, Sender name: `আলিফ ছাত্রাবাস`
3. Host: `smtp.resend.com`, Port: `465`, Username: `resend`, Password: আপনার Resend API key
4. Save। তারপর **Authentication → Rate Limits**-এ “emails sent per hour” ৩০ বা তার বেশি করে দিন।

---

## ২. গুগল দিয়ে লগইন

1. **console.cloud.google.com** → উপরে প্রজেক্ট বাছাই → **New Project** → নাম `Alif Chatrabas`।
2. বাম মেনু **Google Auth Platform** (বা APIs & Services → OAuth consent screen) → **Get started**:
   - App name: `আলিফ ছাত্রাবাস`, Support email: আপনার ইমেইল
   - Audience: **External**
   - Contact: আপনার ইমেইল → Create
3. **Branding** → Authorized domains-এ যোগ করুন: `supabase.co` আর আপনার সাইটের ডোমেইন। App home page ও Privacy policy: `https://আপনার-সাইট/privacy`।
4. **Clients → Create client** → Application type: **Web application**
   - Authorized JavaScript origins: `http://localhost:3000` এবং `https://আপনার-সাইট`
   - Authorized redirect URIs: উপরের Supabase callback ঠিকানা
   - Create → **Client ID** ও **Client secret** কপি করুন।
5. **Audience → Publish app** (In production) — নইলে শুধু টেস্ট ইউজাররা লগইন করতে পারবে।
6. Supabase → **Authentication → Sign In / Providers → Google** → Enable → Client ID ও Secret বসান → Save।

কয়েক মিনিটের মধ্যে লগইন পাতায় “Google দিয়ে” বাটন নিজে থেকেই দেখাবে (বন্ধ থাকলে বাটন লুকানো থাকে)।

---

## ৩. ফেসবুক দিয়ে লগইন

1. **developers.facebook.com** → My Apps → **Create App** → Use case: *Authenticate and request data from users with Facebook Login* → নাম `আলিফ ছাত্রাবাস`।
2. **Use cases → Facebook Login → Customize → Permissions**: `email` যোগ (Add) করুন।
3. **Facebook Login → Settings** → *Valid OAuth Redirect URIs*: উপরের Supabase callback ঠিকানা → Save।
4. **App settings → Basic**:
   - Privacy Policy URL: `https://আপনার-সাইট/privacy`
   - User data deletion: *Data deletion instructions URL* → `https://আপনার-সাইট/privacy`
   - App icon (লোগো) ও Category দিন → Save
   - **App ID** ও **App Secret** (Show চেপে) কপি করুন।
5. উপরের **App Mode: Development → Live** করুন (Publish)। Live না করলে শুধু আপনি লগইন করতে পারবেন।
6. Supabase → **Authentication → Sign In / Providers → Facebook** → Enable → App ID (Client ID) ও App Secret বসান → Save।

ফেসবুক অনেক সময় ইমেইল দেয় না (ফোন নম্বর দিয়ে খোলা অ্যাকাউন্ট)। তখন সদস্য “অপেক্ষমাণ” পাতায় তালিকা থেকে নিজের নাম বেছে অনুরোধ পাঠাবেন, মনিটর/ম্যানেজার অনুমোদন দিলে যুক্ত হবে।

---

## ৪. সাইট অনলাইনে তোলার পর (Vercel)

Supabase → **Authentication → URL Configuration**:
- Site URL: `https://আপনার-সাইট`
- Redirect URLs: `https://আপনার-সাইট/**` এবং `http://localhost:3000/**`

তারপর ওয়েবসাইটের সেটিংসে “ওয়েবসাইটের ঠিকানা” আসল ঠিকানায় বদলে দিন।

## ৫. নিরাপত্তা (একবার)

Supabase → **Authentication → Attack Protection** → *Leaked password protection* চালু করুন (ফাঁস হওয়া পাসওয়ার্ড দিয়ে অ্যাকাউন্ট খোলা যাবে না)।
