# Moslim Leader — Project Context for Claude

## Stack
- **Framework:** Next.js 14 (App Router, `force-dynamic` on all API routes)
- **Database:** MySQL via Prisma ORM
- **Auth:** JWT (httpOnly cookie, `sameSite: 'none'` in production) — `src/lib/jwt.ts`
- **Styling:** Tailwind CSS
- **Language:** TypeScript
- **Payments:** PayPal SDK (dual buttons: wallet gold + card black) + manual bank transfer
- **Email:** Nodemailer via Titan SMTP
- **OS:** CentOS/RHEL 9 — use `yum`/`dnf`, NOT `apt-get`

## Project Structure

```
src/
  app/
    page.tsx                        # Home — Server Component, fetches products from DB with overrides
    ShopPageClient.tsx              # Home client wrapper — hero slideshow, shop grid, library CTA
    shop/[slug]/                    # Product detail (applies product-overrides for source='static')
    cart/                           # Cart page (coupon auto-apply with 800ms debounce)
    checkout/                       # Checkout flow (PayPal dual buttons)
    wishlist/                       # Wishlist page
    about/                          # About page
    account/                        # User account (saved addresses)
    auth/                           # Login/register (email verification required)
    auth/reset-password/            # Password reset
    verify-email/                   # Email verification landing page
    invoice/[orderId]/              # Invoice page
    library/                        # Digital library
      page.tsx                      # Book listing
      [id]/page.tsx                 # Book reader (Turnstile + legal overlay + image viewer)
      [id]/buy/page.tsx             # Book purchase page (PayPal)
      series/[seriesId]/buy/        # Series purchase (PayPal)
    admin/                          # Admin panel (no auth middleware)
      dashboard/                    # Stats overview
      products/                     # Physical products CRUD
      orders/                       # Orders list + expandable invoice rows
      books/                        # Digital books CRUD + file upload
      series/                       # Book series management
      users/                        # User management + device reset
      coupons/                      # Coupon codes + banner toggle
      reviews/                      # Product reviews moderation
      shipping/                     # Egypt shipping zones
      intl-shipping/                # International shipping rates
      payment-methods/              # Payment methods config
      regional-pricing/             # Regional price overrides
      settings/                     # Site-wide settings
    api/                            # All API routes (force-dynamic)
      orders/guest-notify/          # Guest order email notification (no auth, rate-limited)
      admin/orders/resend-emails/   # Admin: resend email for all DB orders (one-time recovery)
    error.tsx                       # Error boundary (auto-reload on stale Server Action)
    global-error.tsx                # Global error boundary
  components/
    layout/               # Header (coupon banner), Footer, MobileMenu
    books/                # BookReader (image-based viewer, progress, dark mode)
    product/              # ProductCard (variant guard — redirects to product page if variants exist)
    PayPalCheckoutButton  # Dual PayPal buttons for shop checkout
    PayPalBookButton      # Dual PayPal buttons for book/series purchase
    ui/                   # Toast, etc.
  context/
    AuthContext.tsx        # User session (JWT)
    CartContext.tsx        # Shopping cart (refreshCartPrices syncs full product data including images)
    LanguageContext.tsx    # AR/EN translations — t('key')
    RegionalPricingContext.tsx  # EGP/SAR/USD regional prices (originCountryCode persisted in localStorage)
    WishlistContext.tsx    # Wishlist
  lib/
    jwt.ts                # getAuthUser(), sign/verify JWT (sameSite: 'none' in production for PayPal)
    prisma.ts             # Prisma client singleton
    geo-pricing.ts        # Regional price selection logic
    shipping.ts           # Egypt shipping zones
    intl-shipping.ts      # International shipping
    order-email.ts        # Order confirmation email HTML (admin + customer)
    invoice-pdf.ts        # PDF invoice generation — logo embedded as base64, wkhtmltopdf primary
    paypal.ts             # PayPal SDK helpers (create/capture order)
    sanitize.ts           # Input sanitization
    products.ts           # Static product definitions (fallback only — DB overrides take priority)
    admin-config.ts       # Admin constants
    admin-storage.ts      # Admin file storage helpers
    book-age.ts           # Book "new" badge logic
    pdf-renderer.ts       # Server-side PDF→PNG renderer (pdftoppm → gs → pdfjs)
private/
  books/                  # PDF files (gitignored — copy manually to server)
public/
  covers/                 # Book cover images (gitignored — uploaded via admin)
  products/               # Admin-uploaded product images (gitignored)
  library-hero.jpg        # Library hero background (gitignored — upload manually)
  ml-logo-new.png         # Logo used in invoice PDF (must exist on server)
```

## Architecture: Static Products + Overrides

Products have a dual data model:

1. **Static products** — hardcoded in `src/lib/products.ts` (994 lines). These are the BASE data.
2. **Product overrides** — stored in `Setting` table (`key: 'product-overrides'`). Admin changes (prices, images, etc.) are saved here.
3. **DB seeded copies** — when a user adds a static product to cart, `ensureProductInDb` creates a copy in the `Product` table with `source: 'static'`.

**CRITICAL**: All endpoints that load products must merge overrides for `source='static'` products:
```typescript
if (dbProduct.source === 'static') {
  const overrides = getOverrides(dbProduct.id);
  return { ...dbProduct, ...overrides };
}
```

This pattern is applied in:
- `src/app/page.tsx` (SSR server component)
- `src/app/shop/[slug]/page.tsx`
- `src/app/api/products/[slug]/route.ts`
- `src/app/api/admin/products/[id]/route.ts`
- `src/app/api/admin/products/route.ts`

When admin saves a static product, BOTH the override AND the DB copy are updated (`src/app/api/admin/products/[id]/route.ts` PUT handler).

## Key Conventions

- **Translations:** flat key-value via `useLang()` → `t('key')` — both `ar` and `en` in `src/context/LanguageContext.tsx`. Always add new keys to BOTH languages.
- **`isEn` pattern:** `const { lang, isRtl, t } = useLang(); const isEn = lang === 'en';` — never hardcode `const isEn = false`
- **Prices:** regional pricing — Egypt (EGP), Saudi (SAR), International (USD) — `src/context/RegionalPricingContext.tsx`
- **Admin:** no middleware — each admin page checks `user.role === 'admin'` via `getAuthUser()`
- **Book files:** PDFs in `private/books/`, served via `/api/books/[id]/file` (truncated server-side for non-subscribers)
- **Book pages:** rendered server-side as PNG via `/api/books/[id]/page/[num]` — NO PDF reaches the browser
- **Book covers:** `public/covers/` (uploaded via admin)
- **Product images:** admin uploads go to `public/products/` (uploaded via admin)
- **Email:** all transactional email uses Titan SMTP via env vars (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`)
- **API routes:** all must have `export const dynamic = 'force-dynamic'` at top
- **Server OS:** CentOS/RHEL 9 — system packages use `yum install` not `apt-get`
- **Coupon banner:** one coupon can have `showBanner: true` — shows as colored strip above header
- **Variant guard:** ProductCard redirects to product page if `product.variants` exists (no direct add-to-cart)
- **Schema-first rule:** When adding a new Prisma model that code references, the model MUST be in `schema.prisma` in the **same commit**. Code that calls `prisma.someModel` before the model is in the schema will build locally (types already generated) but crash on the server with `Property 'someModel' does not exist on type 'PrismaClient'`.
- **`getProductPrice()` returns PriceResult, not a number:** `src/lib/geo-pricing.ts` → returns `{ price, currency, currencyEn, zone }`. For arithmetic use `.price`; for `formatPrice` spread and override: `{ ...priceResult, price: priceResult.price * qty }`. Never cast to `number`.
- **ISR is forbidden on price/stock pages:** Pages that display prices or real-time stock must use `export const dynamic = 'force-dynamic'`. Never use `export const revalidate = N` — admin price updates are invisible to users for up to N seconds.
- **Never hardcode `ج.م` or `EGP` in price display:** Any component that shows a product price MUST use `useRegionalPricing().getProductPrice()` + `formatPrice()` — not `product.price` directly. Server components that can't use hooks must extract price display into a `'use client'` child component (see `RelatedProductPrice.tsx` pattern).
- **AI chat bot currency:** The `buildLocalPriceBlock(rawProducts, countryCode)` function (`src/lib/assistant-knowledge.ts`) generates a localized price block injected at the TOP of the AI system prompt. This overrides the default EGP prices. The block includes a strict prohibition on mentioning EGP to non-Egyptian customers. For the website chat, `countryCode` comes from `RegionalPricingContext` (client sends it). For Facebook Messenger, it's fetched from the Graph API via `fetchUserCountryCode(psid)` in `src/lib/ai-facebook-assistant.ts`.
- **Invoice PDF logo:** `src/lib/invoice-pdf.ts` reads `public/ml-logo-new.png` from disk at generation time and embeds it as a base64 data URI. Never use an external HTTPS URL for images in wkhtmltopdf — it blocks all external HTTP requests.

## Environment Variables (required)

```env
DATABASE_URL=
JWT_SECRET=
SMTP_HOST=smtp.titan.email
SMTP_PORT=465
SMTP_USER=
SMTP_PASS=
PAYPAL_CLIENT_ID=
PAYPAL_CLIENT_SECRET=
PAYPAL_MODE=live
TURNSTILE_SECRET_KEY=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAACzKEGf-IQ39WfSB
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Web push for طريق. Without these there are NO background notifications at all:
# sendPushToUser() returns immediately when the server pair is missing, and the browser
# refuses to subscribe without the public one — and neither path logs anything, so it
# looks identical to "nobody turned notifications on".
# VAPID_PUBLIC_KEY and NEXT_PUBLIC_VAPID_PUBLIC_KEY MUST be the same value: the browser
# subscribes with the client one and the server signs with the pair. If they differ,
# every send is rejected 403.
# Generate once with: npx web-push generate-vapid-keys
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
NEXT_PUBLIC_VAPID_PUBLIC_KEY=

# OPTIONAL. Shared store for طريق's rate limits and presence (src/lib/tareeq-store.ts).
# Everything works without it — it falls back to this process's memory, which is exactly
# what the code did before the variable existed. What it buys:
#   - The 20 Tareeq rate limits survive `pm2 restart`. Without it every deploy resets them.
#   - Presence stops writing User.tareeqLastSeen twice a minute per open chat. That column
#     is on the table the SHOP's sign-in, orders and membership use.
#   - It is the precondition for ever running more than one process: per-process counters
#     would silently multiply every limit.
# Never required. A missing, refused or dying Redis must never take the shop down, and the
# store is written so it cannot.
#   yum install -y redis && systemctl enable --now redis
REDIS_URL=redis://127.0.0.1:6379

# Shared secret for BOTH cron routes — /api/cron/khatmati-reminder and
# /api/cron/fb-follow-up. The variable is CRON_SECRET; the HEADER is `x-cron-key`.
# The two names differ, and getting them the wrong way round leaves both endpoints
# answering 403 in production forever (they fail closed when NODE_ENV=production).
CRON_SECRET=

# OPTIONAL — طريق's own outgoing mailbox for admin broadcasts (src/lib/smtp.ts).
# Set NEITHER and طريق's mail goes out from SMTP_USER, exactly as before.
# TAREEQ_REPLY_TO alone is the safe half: it only changes the Reply-To header and the
# address printed in the email signature. Read at runtime — no rebuild needed.
# The PAIR below additionally changes the FROM address, and only works if that mailbox
# really exists and this password logs into it; a From the domain cannot authenticate is
# the fastest route to the spam folder.
TAREEQ_REPLY_TO=
TAREEQ_SMTP_USER=
TAREEQ_SMTP_PASS=
```

> `NEXT_PUBLIC_*` values are inlined at BUILD time. Changing `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
> in `.env` does nothing until `npm run build` runs again — `pm2 restart` alone will not
> pick it up.

## Live Server

- **URL:** https://moslimleader.com
- **Path:** `/home/moslimleader.com/app`
- **OS:** CentOS/RHEL 9 (use `yum`/`dnf` for packages)
- **PM2:** process id `0`, name `moslimleader` — restart with `pm2 restart 0 --update-env`.
  **PM2 on this server manages more than one project.** As of 2026-09-12 `pm2 list` shows:

  | id | name | project |
  |----|------|---------|
  | 0  | `moslimleader` | this one |
  | 1  | `reels-ui`     | a DIFFERENT project |

  Three consequences, and the second one is the dangerous one:

  1. Always confirm the id with `pm2 list` before using a hardcoded number. This app's id
     already drifted `1`→`0` once.
  2. **Id `1` is now someone else's site.** An old instruction saying `pm2 restart 1` no
     longer fails with "Process 1 not found" — it now succeeds, against the WRONG project.
     Restarting by number is only safe after reading `pm2 list`; restarting by name
     (`pm2 restart moslimleader --update-env`) cannot hit the wrong one at all, and is the
     safer habit.
  3. Never use `pm2 restart all` / `pm2 stop all` / `pm2 delete all` here — they take every
     project on the server with them. `pm2 save` writes the whole list, which is correct:
     both projects come back after a reboot.
- **Node:** PM2 fork mode, port 3000, Nginx reverse proxy on 80/443
- **SSL:** Let's Encrypt via Nginx
- **Required system packages:** `ghostscript`, `poppler-utils` (for PDF rendering)

## Deploy (manual — recommended)

> **CANONICAL BRANCH:** `main`. As of plan addendum 25's final
> alignment pass, `main` was merged with every commit from
> `claude/add-bosta-shipping-wOtW6`, so the two now share the same
> tip. Deploy from `main` going forward; the feature branch stays
> around as a historical record but no longer carries unique work.
> The schema **does** include `FacebookEvent` (the warning that used
> to live here is obsolete after the merge).

```bash
cd /home/moslimleader.com/app
# Deploy main (now the canonical branch).
git fetch origin main
git reset --hard origin/main
pm2 stop 0                             # stop before npm ci — prevents stale Prisma client window (confirm id via `pm2 list` first)
npm ci
npx tsc --noEmit                       # fail fast on type errors before the long build
npx prisma db push --skip-generate     # If it warns about data loss → STOP and answer N.
npm run build                          # runs prisma generate internally
pm2 start 0 --update-env
pm2 save
```

> If `pm2 stop <id>`/`pm2 start <id>` prints `[PM2][ERROR] Process <id> not found`, the site keeps running on the OLD build the whole time (build files on disk change, but the live process never reloads them) — run `pm2 list` to find the real id, then `pm2 restart <real-id> --update-env` immediately.

### Daily backup (independent of deploys)

The dump below lives inside the deploy block, which means it only runs when someone pastes
that block. A week with no deploy was a week with no backup. `ops/daily-db-backup.sh` is
the same dump on a schedule:

```bash
cp ops/daily-db-backup.sh /usr/local/bin/moslimleader-db-backup
chmod +x /usr/local/bin/moslimleader-db-backup
( crontab -l 2>/dev/null; echo '30 3 * * * /usr/local/bin/moslimleader-db-backup' ) | crontab -
crontab -l | grep moslimleader-db-backup
```

> **Careful with `crontab` rewrites.** This server's crontab also holds CyberPanel's backup
> jobs, certbot renewal, and another project's Laravel scheduler. A filter like
> `crontab -l | grep -v <pattern> | crontab -` deletes everything the pattern matches —
> that is how the `fb-follow-up` and `khatmati-reminder` lines were lost once. Always run
> `crontab -l` first and read it.

### Backup before any deploy (run this first)

```bash
# DB dump only — 2 MB, cheap enough to take on every deploy.
mkdir -p /root/backups
TS=$(date +%Y%m%d-%H%M%S)
mysqldump --single-transaction --routines moslimleader \
  | gzip > /root/backups/db-$TS.sql.gz
ls -lh /root/backups | tail
```

> **Do NOT re-add `tar czf assets-$TS.tar.gz` to this block.** It was here until
> 2026-09-07 and it is what filled the disk twice. That archive is ~1.5 GB
> (`private/` book PDFs + `public/covers` + `public/products`), and none of it is
> touched by a deploy — those paths are gitignored, so `git reset --hard` cannot
> change them. Snapshotting them per deploy backs up nothing new at 1.5 GB a time.
> Take an assets snapshot by hand when you actually change those files.

**Retention lives in `/etc/cron.daily/disk-cleanup`, and it is capped by COUNT, not by age.**
Age-based retention is what failed, twice — and the second time the script was working
exactly as written:

- `find -mtime +7` means *strictly more than 7 whole days*, floored. Files 7 days and
  18 hours old count as `7`, so `+7` is false and they survive another day.
- Even correct, 7 days × several deploys a day × 1.5 GB is tens of gigabytes — larger
  than the disk. The window can't be the safety net when the artifact is that big.

So the policy is: keep the newest **2** `assets-*.tar.gz` and the newest **20**
`db-*.sql.gz`, with **no age condition at all** — an age condition is also what could
delete the only remaining backup if deploys stop for a while. That caps `/root/backups`
at ~3 GB permanently. The script is kept in the repo at `ops/disk-cleanup.sh` — if it
is missing on a server, install that copy (`cp ops/disk-cleanup.sh
/etc/cron.daily/disk-cleanup && chmod +x /etc/cron.daily/disk-cleanup`) before relying
on retention.

> Incidents: 2026-07-23 (`/root/backups` at 6.7 GB) and 2026-09-07 (17 GB — eleven
> 1.5 GB asset archives, disk at 91%). Same root cause both times.

### Verify sync (server ↔ GitHub)

```bash
# Server's HEAD:
git -C /home/moslimleader.com/app log --oneline -1
# GitHub's HEAD on main:
git ls-remote origin main | awk '{print substr($1,1,7)}'
# These two SHAs MUST match. If they don't → re-run the deploy block.
```

> GitHub Actions CI/CD: `deploy-vps.yml` (SSH to VPS) + `main.yml` (FTP to Hostinger). VPS SSH may fail — manual deploy is more reliable.

## Verify GitHub ↔ Server Sync

```bash
# On server:
git log --oneline -1
# Should match:
# On GitHub: git log --oneline -1 origin/main
```

## Common Tasks

### Add a translation key
Edit `src/context/LanguageContext.tsx` — add to BOTH `ar` and `en` objects.

### Add a new book
1. Upload PDF via admin → `/admin/books` → "رفع ملف"
2. Upload cover image
3. Set `freePages`, `price`, `isPublished = true`

### Check logs
```bash
pm2 logs 0 --lines 50 --nostream
```

### After Prisma schema change
```bash
npx prisma db push --skip-generate
```

### Enable coupon banner
1. Go to `/admin/coupons`
2. Click "عرض" on any coupon → it appears as a colored strip above the header
3. Only one coupon can be banner at a time

### Install system PDF tools (CentOS/RHEL)
```bash
yum install -y poppler-utils ghostscript
```

### تجديد شهادة الأمان (SSL)
السيرفر يشغّل **ليتسبيد ونجينكس معاً** — كلاهما يتنافسان على المنفذ 443. لو تجديد الشهادة فشل أو نجينكس رفض الإقلاع:
```bash
# 1. أوقف ليتسبيد ونجينكس
systemctl stop lsws
# 2. اقتل أي عملية لا تزال تشغل المنفذ 443
fuser -k 443/tcp
# 3. جدّد الشهادة بوضع standalone
certbot certonly --standalone -d moslimleader.com -d www.moslimleader.com --force-renewal
# 4. شغّل نجينكس
systemctl start nginx
```
> لا تستخدم `certbot renew` بدون إيقاف ليتسبيد أولاً — سيفشل لأنه يحاول يعيد تشغيل نجينكس بينما ليتسبيد شايل المنفذ.

> **الشهادة انتهت فعلاً يوم 2026-10-01 والموقع وقف** (ومعه waqfelafkar.com وapi.waqfelafkar.com).
> السبب لم يكن ليتسبيد — كان على 8443 كما ينبغي — بل أن كل شهادات `standalone` مسجَّلة
> في `/etc/letsencrypt/renewal/*.conf` **بلا `pre_hook`/`post_hook`**: التجديد التلقائي
> (timer + cron) يحاول فتح 443 ونجينكس ماسكه، فيفشل بصمت كل ليلة حتى تنتهي الشهادة.
> الإصلاح الدائم: كل ملف تجديد `standalone` يحمل
> `pre_hook = systemctl stop nginx` و`post_hook = systemctl start nginx`.
> و`reels.moslimleader.com` و`solh.kaleemai.com` كانتا `webroot` بمسارٍ لا يخدمه نجينكس
> وحُوِّلتا إلى standalone بالـhooks نفسها. **الفحص الذي يُثبت أن التجديد سيعمل:**
> `certbot renew --dry-run` يجب أن ينتهي بـ`all simulated renewals succeeded` — شغّله بعد
> أي تغيير في نجينكس أو إضافة دومين. ملاحظة: `--cert-name` مرتين في أمرٍ واحد يأخذ الأخير فقط.

### السيرفر عمل ريبوت والمواقع كلها مش بتفتح (حصل 2026-09-15)

سببان اتجمعوا في نفس الوقت، وكل واحد لازم يتفحص لوحده:

1. **`.next/BUILD_ID` مش موجود → PM2 في crash-loop.** بيلد اتقطع (الترمينال قفل في نص
   `npm run build`) فمجلد `.next` كان ناقص. بعد الريبوت PM2 حاول يشغّل `next start` فطلّع
   `Error: Could not find a production build in the '.next' directory` وفضل يعيد المحاولة.
   الفحص: `pm2 logs moslimleader --lines 30 --nostream` + `ls .next/BUILD_ID`.
   العلاج: `pm2 stop moslimleader` ثم `npm run build` ثم `pm2 restart moslimleader --update-env`.
   **قاعدة:** لا تعمل `pm2 restart` أبداً قبل ما تتأكد إن `.next/BUILD_ID` موجود.
2. **ليتسبيد خطف المنفذ 443 قبل نجينكس.** الـunit الحقيقي اسمه `lshttpd` (و`lsws` مجرد alias)،
   والعملية اسمها `litespeed` وبتمسك `[::]:443` (IPv6) فنجينكس بيفشل يقلع.
   `systemctl stop lsws` لوحده ما كفى؛ اللي اشتغل: `systemctl stop lshttpd; pkill -x litespeed`
   ثم `systemctl start nginx`. الفحص: `ss -ltnp | grep 443`.
   **الحل النهائي (2026-09-15): ليتسبيد اتحرّك من 443 إلى 8443.** في
   `/usr/local/lsws/conf/httpd_config.conf` الـlisteners `SSL` و`SSL IPv6` صاروا `*:8443` و
   `[ANY]:8443` (نسخة احتياطية `httpd_config.conf.bak-<timestamp>` جنبه). نجينكس لوحده على 443
   ولا يوجد سباق على المنفذ بعد الريبوت. ليتسبيد لا يزال مفعّلاً (`lshttpd`) بقرار المالك، ومع
   drop-in `/etc/systemd/system/lshttpd.service.d/after-nginx.conf` (`After=nginx.service`)
   كطبقة أمان ثانية. قبل التغيير اتأكدنا إن نجينكس هو اللي بيخدم كل الدومينات
   (kaleemai.com، api.kaleemai.com، waqfelafkar.com، api.waqfelafkar.com)، وإن moslimleader.com
   ما عندوش سجل AAAA — فما كان فيه أي زائر بيوصل لليتسبيد أصلاً. لا تستخدم `fuser -k 443/tcp` في
   تجديد SSL بعد الآن إلا لو `ss -ltnp | grep 443` أظهر عملية غير نجينكس.

### Build بذاكرة أكبر (لو TypeScript نفد منه الذاكرة)
```bash
NODE_OPTIONS="--max-old-space-size=4096" npm run build
```

## Book Reader Flow

1. User opens `/library/[id]`
2. **Legal overlay** appears immediately (full-screen, `z-[100]`) with:
   - `🔒` icon + legal warning text (AR/EN based on `useLang()`)
   - **Cloudflare Turnstile** widget (site key: `0x4AAAAAACzKEGf-IQ39WfSB`)
3. After Turnstile verified → **10-second green countdown** starts with progress bar (always fills left→right via `dir="ltr"`)
4. Countdown text: "جاري فتح الكتاب..." / "Opening the book..."
5. Overlay closes → **BookReader** visible underneath
6. Pages fetched one-by-one as PNG images from `/api/books/[id]/page/[num]`
7. Background tracking: IP, device fingerprint, geolocation logged via `/api/books/[id]/track`
8. Session ping every 90s via `/api/books/[id]/session` to detect concurrent logins
9. Reading progress saved via `/api/books/[id]/progress`

## PDF Security Architecture

Books are protected from download at two levels:

**Level 1 — `/api/books/[id]/file`:**
- Subscribers: full PDF served (for legacy use only)
- Non-subscribers: PDF truncated server-side to `freePages` using `pdf-lib`
- No client-side page limit that can be bypassed

**Level 2 — Image-based viewer (primary):**
- BookReader fetches pages as PNG images: `/api/books/[id]/page/[num]`
- The PDF file never reaches the browser — only one rendered image at a time
- `<img draggable={false}>` + right-click blocked + CSS user-select:none
- Pages rendered server-side by `src/lib/pdf-renderer.ts`

**PDF Renderer (`src/lib/pdf-renderer.ts`):**
- Priority 1: `pdftoppm` (poppler-utils) — best Arabic font support
- Priority 2: `ghostscript` — reliable fallback
- Priority 3: `pdfjs-dist` + `@napi-rs/canvas` — last resort (may show boxes for Arabic)
- In-memory cache: rendered pages cached after first request (fast navigation)
- Requires system packages: `yum install -y poppler-utils ghostscript`

## Book Access Control

- Users limited to **2 registered devices** — managed in admin → Users → device list
- Share tokens: `/api/books/[id]/share` generates one-time share links
- Admin can grant access manually: `/admin/book-orders` → grant button

## Known Issues / Watch Out

- **`private/books/`** gitignored — PDFs must be manually copied to server after fresh clone
- **`public/covers/`** gitignored — cover images must be manually copied
- **`public/products/`** gitignored — admin-uploaded product images must be manually copied
- **`public/library-hero.jpg`** gitignored — must be manually uploaded to server
- **puppeteer/chromium warning** at build time is harmless — invoice PDF generation falls back gracefully
- **Prisma `db push`** may warn about data loss on column type changes — review carefully
- **`isEn = false` bug:** never hardcode this — always use `const isEn = lang === 'en'` from `useLang()`
- **Progress bar direction:** always wrap in `dir="ltr"` so it fills left→right regardless of page language
- **`uiLang` prop:** BookReader accepts `uiLang="ar"|"en"` — must be passed from the page or buttons stay Arabic
- **`serverExternalPackages` is Next.js 15+ only** — in Next.js 14 use `experimental.serverComponentsExternalPackages`
- **pdfjs in Node.js needs system tools** — pdfjs+canvas cannot render Arabic embedded fonts; use pdftoppm/gs instead
- **Server is CentOS/RHEL** — use `yum install` not `apt-get`
- **`BookAccessLog` schema** includes: `country`, `city`, `region`, `latitude`, `longitude` — all nullable
- **Static product overrides** — ALWAYS apply product-overrides for `source='static'` DB products (see Architecture section)
- **SSR timeout** — `page.tsx` getProducts() has 3s timeout; falls back to static products if DB is slow
- **`variantStocks` index shift** — Variant stocks are stored as `{"0": 5, "1": 3}` keyed by variant array index. If a variant is deleted from the middle of the array, all subsequent indices shift and stored stocks become mismatched. Admin must manually re-enter stocks after deleting a middle variant.
- **Upload limits are bounded by nginx, not by the app.** `/etc/nginx/conf.d/uploads.conf`
  holds a bare `client_max_body_size 50M;` — no server block, so it is the http-level
  default for every site on this box that does not override it. moslimleader no longer
  relies on it: **as of 2026-09-13 `moslimleader.conf` sets `client_max_body_size 200M;` in
  both of its server blocks (:80 and :443)**, and `.env` carries
  `NEXT_PUBLIC_TAREEQ_MAX_VIDEO_MB=200` to match. (`waqf-api.conf` sets 100M, `reels.conf`
  32m, `solh.conf` 2m for themselves.)

  The number now lives in ONE place, `NEXT_PUBLIC_TAREEQ_MAX_VIDEO_MB`, read by both
  `src/app/api/tareeq/upload/route.ts` and `TareeqCreateModal.tsx` (the client keeps 2MB of
  headroom, because nginx counts the whole multipart body and not just the file). It
  defaults to 50 if unset. **Raising it past nginx is a lie**: nginx answers 413 before the
  route runs, after the phone has sent the entire video, and the uploader sees a bare
  failure. So change nginx first, then the variable.

  Two traps, both hit for real:
  - `NEXT_PUBLIC_*` is inlined at BUILD time. The variable must be in `.env` **before**
    `npm run build`; `pm2 restart` alone will not pick it up.
  - Do NOT find the server block with a pattern like
    `grep/sed '/server_name[^;]*moslimleader/'`. `game-proxy.conf` and `reels.conf` also
    carry moslimleader subdomains in their `server_name`, so that pattern silently raised
    the limit for two OTHER projects. Edit `/etc/nginx/conf.d/moslimleader.conf` by name.
- **Video is re-encoded in the BROWSER, and only when it has to be.** Images are compressed
  twice (canvas in the browser, then sharp on the server, 1920px). Video is uploaded as-is
  unless one of two things is true: it is over the size cap, or the codec will not play for
  everyone (HEVC/AV1, or an unknown-codec `.mov`), decided by `detectVideoCodec()` in
  `src/lib/tareeq-video-compress.ts`. Server-side ffmpeg is not an option — one 250MB
  re-encode takes the CPU for minutes on a box that also runs the shop and two other projects.

  **Two re-encoders exist, and the order matters** (`TareeqCreateModal.tsx`, the video branch
  of `doUpload`):
  1. **`src/lib/tareeq-video-transcode.ts` — WebCodecs via `mediabunny`, the primary path.**
     Demux → decode → scale → encode → mux, with no playback and no wall clock. Measured in a
     real Chromium at ~5× faster than real time with a software encoder; output frames are
     derived from input packets, so a frozen picture with running audio is structurally
     impossible. `mediabunny` is `import()`ed lazily (~100 KB gzip, never in the main
     bundle); it needs no wasm, no SharedArrayBuffer, no COOP/COEP. Output is H.264/MP4 when
     the browser can encode H.264 (plays on iOS), else VP9/VP8 WebM. Audio is COPIED
     packet-for-packet when it can be (AAC→MP4), which is why iOS 16.4–18 works despite its
     WebCodecs having no `AudioEncoder`. **Do not pass `hardwareAcceleration:
     'prefer-hardware'`** — on a device without a hardware session for that codec the encoder
     rejects the config outright and the whole conversion fails at init; the default lets
     the browser choose. **Unverified here:** the H.264 path (this sandbox's Chromium has no
     proprietary codecs) and real iOS — test on a real Android and a real iPhone, including a
     portrait clip, before trusting a change to this file.
  2. **`compressVideo()` in `tareeq-video-compress.ts` — MediaRecorder, the FALLBACK** for
     browsers without WebCodecs (Firefox for Android, iOS < 16.4). It plays the source
     `<video>` in REAL TIME and records a canvas. A two-minute clip takes two minutes, and
     anything that stalls decoding part-way — screen lock, backgrounding, the element off
     screen on Android, a decoder that cannot keep up with a 259MB source — leaves the canvas
     holding one frame while the audio keeps running: a frozen MIDDLE with a normal start
     and end. Mitigations: a wake lock, pausing video+recorder together on
     `visibilitychange`, and a freeze detector sampled on a 500ms WALL-CLOCK timer (not per
     paint — per-paint sampling made refusal automatic on any slow device). **The detector
     WARNS (`onWarning`) and never refuses**: three rounds of refusing guards each blocked a
     real author. Only no-picture-at-all / bigger-than-input still return `null`.
  - **The fallback's picture must be visible while it runs.** Chrome on Android suspends
    frame decoding for an invisible media element — audio keeps playing, frames stop. That
    is why `compressVideo` takes a `mountInto` element and the modal shows a live preview.
    The WebCodecs path has no such requirement.
  - **iPhones record HEVC in a `.mov` by default, and Chrome on Android cannot decode it.**
    Such a file uploads fine, plays fine for the person who posted it, and is a frozen
    picture with working sound for every Android viewer. It cannot be caught by playing the
    file — only by reading the codec out of its bytes, which `detectVideoCodec()` does
    (`hvc1`/`hev1`/`dvh1`/`dvhe`, scanning both ends because `moov` can be at either).
    Such files are re-encoded **regardless of size**, with `acceptLarger` set, because HEVC
    is the more efficient codec and the re-encode usually comes out bigger.
- **Link previews (WhatsApp/Facebook/Telegram…) for طريق posts are served by a dedicated
  route, not the page.** `src/middleware.ts` REWRITES requests whose User-Agent matches
  `UNFURL_BOT` for `/tareeq/<cuid>` to `src/app/tareeq/[id]/preview/route.ts` — ~2 KB of
  og:/twitter: tags, one indexed query, answers in ~50 ms (the full page is ~50 KB and
  WhatsApp's crawler gave up on it and showed only the domain). Verified live:
  `curl -A "WhatsApp/2" https://moslimleader.com/tareeq/<id> -D -` → `x-tareeq-preview: hit`.
  Three things to know:
  - **Matcher trap:** `'/tareeq/:id'` compiled (Next 14.2) to a regexp matching bare
    `/tareeq` only — the param was dropped and the middleware never ran for permalinks.
    Use `'/tareeq/:path*'` and filter with `POST_PATH` in code. Check
    `.next/server/middleware-manifest.json` after any matcher change.
  - A preview miss (post not found / query error) answers **302 to the page with `?_np=1`**;
    the middleware skips the rewrite when `_np` is present (no loop). Drafts/hidden → 404.
    Header `X-Tareeq-Preview: hit | miss:<reason>:id=…` is the diagnostic.
  - **No `<meta http-equiv="refresh">` in the preview.** WhatsApp ignores it; Facebook's
    scraper follows it as a redirect → back to the canonical URL → rewritten to the preview
    again → loop, and the share dialog hangs on "Posting". Body carries a plain link instead.
  - The preview is cached 5 min (`max-age=300`); the tags must stay in step with
    `generateMetadata` in `src/app/tareeq/[id]/page.tsx` (title rule, media choice, guards).
    WhatsApp also caches a preview per URL on the device — test with a fresh link or `?v=2`.
- **og:image is served from OUR domain, not r2.dev** (`src/lib/share-image.ts`,
  `/api/share-image?u=<R2 url>`). A طريق image post shared to Facebook showed only
  «moslimleader.com» in a grey box although the preview route's tags were complete: the
  picture sat on `pub-….r2.dev`, Cloudflare's rate-limited development host, with no stated
  size. Now every R2 picture used as a share image is fetched once, resized to ≤1200px JPEG,
  cached in `.cache/share-images/`, served with a year's cache, and its real size goes into
  `og:image:width/height` (Facebook renders the FIRST share without an image when those are
  missing). Used by the طريق preview route, `generateMetadata` on the post page and the media
  preview route; POST /api/tareeq warms it on publish. Only R2 URLs are accepted — not an
  open proxy. After a fix, the URL must be re-scraped in Facebook's Sharing Debugger; a link
  Facebook already cached keeps its old (empty) card until then.
- **Profile avatars and covers live on R2 (`src/lib/r2.ts`), never in `public/`.** The old
  routes wrote to `public/uploads/avatars/` and stored `/uploads/avatars/<file>`; production
  Next.js serves only files present in `public/` at BUILD time, so every photo uploaded after
  a deploy was a broken image (and the directory is neither in the repo nor gitignored).
  Rows that still hold a `/uploads/...` URL render the member's initial via
  `TareeqAvatarImg` (an `<img>` with an onError fallback — use it for every avatar) until
  they re-upload. New objects get a timestamped key per upload, so no `?v=` cache-busting.
- **إعلام المستخدمين (admin broadcasts) lives in `/admin/tareeq` → tab «📣 الرسائل».** One
  message (kind: update / announcement / reminder / note) to an audience (all / Tareeq members /
  shop-only / a hand-picked list ≤ 500) on up to three channels: in-app (`TareeqNotification`
  rows with `type = admin_*` and `postId = <broadcast id>`), web push, email. Everything that is
  not an HTTP handler is in `src/lib/admin-broadcast.ts`; the client-safe vocabulary is in
  `admin-broadcast-shared.ts` (import THAT from components — the other file pulls in Prisma).
  Models: `AdminBroadcast` + `AdminBroadcastRecipient` (one row per user; `status: queued →
  processing → done|failed`; a chunk is CLAIMED as `processing` before anything is delivered
  and every email is recorded on its row as it goes, so a crash mid-chunk never re-sends an
  email on resume — in-app is checked against the notification table, push is not repeated). Member pages: `/tareeq/notices`, `/tareeq/notices/[id]`
  (opening marks read in both the recipient row and the notification rows), and
  `TareeqNoticeBanner` in the shell for the newest unread announcement/update ≤ 7 days.
  Things to know:
  - **Sending is fire-and-forget on the PM2 fork** (`queueBroadcast` then `void runBroadcast`),
    same shape as `campaign-runner.ts`. Email is throttled to ~30/min (`EMAIL_GAP_MS`), push to
    8 concurrent. A restart mid-send leaves the broadcast at `sending` with nothing running it:
    `GET /api/admin/tareeq/broadcasts` (opening the tab) calls `resumeOrphanedBroadcasts()`,
    and `/send` also accepts a `sending` broadcast that is not running in this process. The
    chunk query has NO cursor on purpose — processed rows leave the `queued` filter, and a
    cursor on a row that no longer matches the filter made `skip: 1` drop one real recipient
    per chunk. «إيقاف» sets `status = canceled`; the runner re-reads the status before each
    chunk of 100, and restarts itself if the status went back to `sending` while it was
    winding down (cancel → resume within one chunk).
  - **Preferences:** in-app + push respect the member's «إعلانات المنصة» switch
    (`tareeqNotifPrefs.announcements`), except in-app for a hand-picked list (personal
    correspondence is always delivered). Email respects `marketingOptIn` unless the message is
    marked «رسالة خدمية» (`serviceMessage`, default ON for everything but announcements), and
    ALWAYS requires `emailVerified` (unverified signups are the addresses that bounce). Broad
    audiences exclude `tareeqSuspended` members; a hand-picked list does not. `{{firstName}}`
    is substituted on every channel (`personalize()`), including the notice page. The sender
    shown to members is always `BROADCAST_ACTOR_NAME` («إدارة طريق»), never the admin's name.
    The delivery report shows «—» for a person a switch excluded — that is not a failure.
  - **Audience `tareeq` vs `shop`** is `tareeqLastSeen != null` vs `== null` — "has ever opened
    Tareeq". There is no other signal.
  - **Adding a kind:** `BROADCAST_KINDS` in the shared file, the matching `admin_<kind>` in
    `TareeqNotifType` + `NOTIF_GROUP` (tareeq-notify.ts), the icon/label in
    `TareeqNotificationsClient.tsx`. The notif type string is what the SW/notifications screen
    switch on.
  - **A failed email is retryable, nothing else is re-sent.** `queueBroadcast` puts rows whose
    only failure was the mail (`status: failed` + `emailStatus: failed`) back as
    `processing`, so the chunk treats them as leftovers: the in-app row is checked against
    the notification table instead of written twice, the push is NOT repeated, only the mail
    goes out again. «إعادة محاولة الإيميل» in the history triggers it. A broadcast is only
    marked `failed` when the failing channel was the ONLY channel.
  - **«إيقاف» is checked every 10 emails inside a chunk**, not just between chunks — a chunk
    of 100 mails takes 3½ minutes at the throttle, and a stop must feel like a stop. Rows the
    cut short did not reach keep their `processing` claim for the resume.
  - `sendPushToUser` returns the number of endpoints that ACCEPTED the push (0 when VAPID is
    unconfigured), which is what `pushCount` and the report's ✓ mean. Do not go back to
    treating "we called it" as a delivery — that hid a VAPID key mismatch for weeks.
  - **«الإيميل موصلش» is almost never SMTP.** Three silent gates, in this order: the email
    channel is OFF by default in the composer; a broad audience requires `emailVerified`;
    and a non-service message requires `marketingOptIn`. Each skip now writes its REASON on
    the recipient row (`AdminBroadcastRecipient.error`) and the report prints it in amber —
    a bare «—» was indistinguishable from a bug. A **hand-picked list is exempt from the
    verified-address rule**: the bounce risk that rule guards against is a mass send to
    stale signups, and refusing to write to a person the admin typed the name of is just
    broken. `computeReach` mirrors all of this, including the exemption.
  - **The email wears طريق's identity, not the shop's** (`src/lib/tareeq-email.ts`, NOT
    `email-template.ts`, which is the store's purple "Moslim Leader" shell). Dark header,
    the mark from `public/Tareeq-small.png` by absolute URL, the name «طريق» repeated as
    real text beside it so a blocked image still reads, and a signature naming إدارة طريق
    with a reply address. The from-NAME is «طريق — مسلم ليدر»; the from-ADDRESS stays
    `SMTP_USER`, because SPF/DKIM are published for that mailbox and inventing an
    unauthenticated sender is the fastest route to the spam folder.
  - **Giving طريق its own mailbox is opt-in and needs its own LOGIN.** `src/lib/smtp.ts`
    has `getTareeqTransporter()` / `tareeqFromAddress()` / `tareeqContactAddress()`. Set
    `TAREEQ_SMTP_USER` **and** `TAREEQ_SMTP_PASS` and طريق's mail is sent from that mailbox
    over its own pooled connection (2 connections — the shop's order mail must never queue
    behind a broadcast); set neither and nothing changes. Do NOT put a طريق address in the
    From line while authenticated as `orders@`: Titan generally refuses it, and where it
    does not, DMARC does. `TAREEQ_REPLY_TO` alone (no mailbox login) is the zero-risk half —
    it sets `replyTo` and the address printed in the signature, and is read at runtime, so
    `pm2 restart --update-env` picks it up with no rebuild.
  - Deleting a sent broadcast cascades the recipient rows but keeps the `TareeqNotification`
    rows members already received (a delivered message stays delivered).
- **Chat bubbles: copy, image zoom and the shared-post card.** Three things a chat is
  expected to do that طريق's did not, all in `src/app/tareeq/inbox/[conversationId]/
  TareeqConversationClient.tsx` and mirrored in `groups/[id]/TareeqGroupClient.tsx`:
  - **Copying text was impossible.** The bubble's long press (500ms) and `onContextMenu`
    `preventDefault()` replaced the browser's own selection/copy menu with an action sheet
    that offered only Reply and Delete. Both handlers now bail out when
    `window.getSelection()` is non-empty (so a selection the reader made wins), and the
    sheet carries «نسخ النص» as its FIRST item, with an `execCommand` fallback because
    `navigator.clipboard` is refused in some in-app browsers. A confirmation toast is not
    optional here — a copy has no other visible effect.
  - **An image in a bubble did nothing when tapped.** It is capped at 220px and cropped,
    which is precisely the state in which a photographed page cannot be read. Tapping now
    opens `TareeqImageViewer` (the same full-screen viewer the feed uses).
  - **The shared-post card** is an `<a href>`, but a lingering tap let the 500ms long-press
    timer fire and drop the action sheet on top of the post that had just opened. Its
    `onClick` cancels the pending timer, stops propagation and uses `router.push`.
  Any new tappable thing inside a bubble must cancel `longPressRef` and
  `stopPropagation()`, or the sheet will land on top of it.
- **قرآن نوري's reciters live in `src/lib/quran-reciters.ts`, and they are of TWO kinds.**
  - **`cdn-ayah`** — one file per ayah on `cdn.islamic.network`, keyed by the global ayah
    number (1–6236). The id is an alquran.cloud edition identifier. **Never add or
    "correct" one from memory** — run `ops/check-reciters.sh` ON THE SERVER (the dev
    sandbox has no outbound network) and read the code, because the two failures mean
    opposite things: **404** is a misspelt id, **403** is a correct id whose recitation the
    CDN refuses to serve, and no spelling fixes that. Verified 2026-09-21: عبدالباسط
    عبدالصمد, السديس (both spellings), سعود الشريم, المنشاوي مجود, هاني الرفاعي and
    أيمن سويد all answer 403 and were REMOVED — a name in the picker that plays nothing is
    the bug that was reported twice, and the player could only show it as silence.
  - **`everyayah`** — one file per ayah on `everyayah.com`, keyed by **surah+ayah, three
    digits each** (`002255.mp3`), NOT by the global number the other CDN uses. It exists
    because a different host carries different masters of the same reciter:
    islamic.network has exactly one Husary murattal and one mujawwad, and neither was the
    Egyptian Radio recording that was asked for. `Husary_128kbps` there is that recording.
  - **`page-offset`** — تلاوة د. إبراهيم حسن, recorded one file per mus'haf page at
    `ibrahimquran.com/quran/khatma/{page}.mp3`. An ayah is a measured slice of that file.
    Timings come from the `Aqtar-Company/ibrahim-recitation` repo (commit `534e225`),
    shipped as `public/quran/ibrahim-timings.json` (90KB, ~29KB gzipped) and fetched lazily
    ONLY when that reciter is selected.
  Three rules this design exists to enforce:
  - **5459 of 6236 ayat are timed.** For the rest `resolveAyahAudio()` returns null and the
    page is recited WHOLE with no highlighting, announced by a strip above the controls.
    Do NOT estimate an offset by dividing the file by the ayah count — a guessed position
    highlights the wrong verse, and someone memorising from this screen memorises the error.
  - **`end: null` means "to the end of the file"** (the last ayah on its page), not zero.
    A sliced segment has no native `ended`, so `timeupdate` is what ends it; the whole-file
    case still uses `ended`. Both go through one `onSegmentEnd` guarded by a local flag,
    because `timeupdate` keeps firing after the handler runs.
  - **Pages 504 and 566 are absent from `khatma/`** and are served from the by-surah set
    under names containing SPACES — percent-encode them (`ibrahimPageUrl()` does).
  The player reuses its `<audio>` element while the FILE is unchanged, so ten consecutive
  ayat out of one page file open that file once, and seeks wait for `loadedmetadata`
  (setting `currentTime` before the duration is known silently does nothing).
- **قرآن نوري plays a page-recorded reciter by letting the FILE RUN, not by cutting each ayah.**
  تلاوة د. إبراهيم حسن is one continuous file per mus'haf page. The player used to pause,
  seek and restart on every ayah boundary even while reading straight through that one
  file, and paid twice for a boundary it never needed to touch: a seam in a recitation
  recorded without one, and the NEXT ayah's first letter left in the previous ayah's tail —
  reported as «بيكرر أول حرف مرتين» in سورة الطور, and true of all 4924 boundaries, not
  that one. The cause is in the data: every `start` in `ayah-timings.json` is a
  forced-alignment ESTIMATE that runs late (worst on واو العطف, الفاء and a surah's
  opening), and the file publishes each `end` as the next ayah's `start`, so there is no
  gap to absorb the error.
  - A continuous reading now runs the file uncut and only moves the highlight, comparing
    the clock against the measured boundaries (`pageRunRef` + `boundariesRef` in
    `QuranReader.tsx`). This is why the same numbers sound right in a mus'haf app: there
    the number moves a highlight and nothing cuts.
  - Slicing is kept for the only two cases that need a cut — repeating an ayah, and
    starting at one the reader tapped. `ALIGNMENT_LAG = 0.15` in `quran-reciters.ts` shifts
    BOTH edges back for those. Shifting both preserves the duration, so no short ayah is
    trimmed to nothing; moving only `end` (the obvious fix) eats the shortest ayat.
  - A run also requires EVERY ayah of the page to be timed — a missing boundary would
    strand the highlight while the recitation moved on, so such a page is sliced. And
    turning repeat on mid-run re-enters `playFromRef` at once, because a run has no
    per-ayah end at which to notice it.
- **No Quran audio is stored by us. The browser fetches each page from `ibrahimquran.com`.**
  Nothing of this recitation is in the repo or on the server — `public/quran/` holds only
  the 90KB timings file. That is deliberate WHILE the audio is still being revised: a
  corrected file is live for every listener the moment it is replaced there, with nothing
  to copy or deploy. `NEXT_PUBLIC_IBRAHIM_AUDIO_BASE` switches the player to our own R2
  when that settles (build-time value — `pm2 restart` will not pick it up).
  - **What that arrangement cannot do is notice.** The per-ayah offsets are measured against
    those exact bytes, so replacing a page's audio moves every boundary on it. No request
    fails and nothing is logged — the highlight simply lands on the wrong verse, and whoever
    memorises from that screen memorises the error.
  - `ops/ibrahim-audio-sync.mjs` is what notices: it records each page's size/Last-Modified/
    ETag by HEAD alone (3.6 GB must never be downloaded to be checked) and on the next run
    names the pages that changed — exactly the pages whose timings must be re-measured with
    `tools/snap_cuts.py` in `Aqtar-Company/ibrahim-recitation`. Its state lives in
    `/var/lib/moslimleader`, OUTSIDE the working tree, because a deploy's `git reset` would
    otherwise lose it and every page would read as new. Cron: `17 4 * * *`. `--mirror`
    copies changed pages to R2 under `quran/ibrahim/`.
  - **The upstream repo publishes the rule that causes this**, and as of commit `12a37ea`
    its `data/` is UNCHANGED — only the tool and the docs were corrected. So every consumer
    of that repository still carries the defect, and a fix there reaches nobody
    automatically: a copied JSON is a static copy. Ours is `public/quran/ibrahim-timings.json`
    from `534e225`.
- **The reciters that answer 403 are gone for good, and `Husary_128kbps` is NOT the Egyptian
  Radio master.** Checked by ear 2026-09-21 against every per-ayah Husary that exists —
  everyayah (5 sets), `verses.quran.com` (404 on all three names; quran.com's own API
  resolves its «محمود خليل الحصري» to `everyayah/Husary_64kbps`, i.e. the same recording
  most apps serve), `islamic.network/ar.husary`, and mp3quran's `husr/` (حفص عن عاصم مرتل,
  whole-surah files). None was it. The picker therefore carries the plain label «مرتل» and
  does not claim الإذاعة المصرية — a name that promises what the audio does not keep is its
  own bug. `ops/husary-ayah-candidates.sh` reprints the whole comparison.
- **طريق sends its own mail from `tareeq@moslimleader.com`.** `TAREEQ_SMTP_USER` +
  `TAREEQ_SMTP_PASS` are set and verified. When that login failed with `535 5.7.8` the
  cause was neither the password nor the mailbox: `.env` held the variable TWICE, and the
  two readers disagree — `ops/check-tareeq-mail.sh` prints the FIRST match (`grep | head -1`)
  while the Node parser uses the LAST. The printed length was right and the connection used
  the wrong line. **Rewrite such a line by filtering the old ones out first**
  (`grep -vE '^(VAR1|VAR2)=' .env > .env.new`), never by appending, and check the count.
  `ops/try-tareeq-login.sh` separates a bad password from a mangled file by prompting for it
  instead of reading the file.
- **96% of the `User` table is not a mailing list — it is phone numbers.** Measured
  2026-09-21: of 2142 rows, **2056 hold an address the shop invented** —
  `manual-01xxxxxxxxx@imported.local` (2043) and `guest-…@guest.moslimleader.com` (13). A
  manually entered order and a guest checkout each need a User row, a row needs an email,
  so one is generated from the phone number. It is a key column. `.local` is a reserved TLD
  and never resolves.
  - **Every list that gets mailed must pass through `isSyntheticEmail` (`src/lib/real-email.ts`)
    first**, and never through a clever behavioural criterion instead. The criterion tried
    here was "holds a DELIVERED order, so a human read a confirmation at that address" —
    which selected 1777 of these rows, because those parcels were delivered against a PHONE.
    Sending would have bounced every message at once, which is the exact harm the staged
    batches existed to prevent. It was stopped by hand at the first batch.
  - **The real numbers are healthy, and the alarming ones were an artefact of the row
    count.** Of the 86 genuine addresses: 69 verified (**80%**) and 22 opted into marketing
    (**26%**). Read against 2142 those become 3.2% and 1.0%, which reads as a broken
    verification flow. It is not broken. Compute every such ratio against the real
    addresses — `ops/check-email-reach.mjs` prints the split before anything else.
  - So طريق's email audience is **86 people**, and it grows with signups, not with a
    cleanup campaign. The other 2056 are reachable by phone, and that is a different
    channel, not a worse address.
- **`User.tareeqLastSeen` means "uses طريق", and for a long time it only meant "opened a
  DM".** It was written from one place — the heartbeat on the conversation screen — so a
  member who signed up, posted, reacted and commented but never opened a private chat kept
  it null. Three things read that column and all three were wrong for those people: the
  admin panel's «مستخدمو طريق» list (`/api/tareeq-admin/users?scope=tareeq`), the admin
  stats, and the BROADCAST AUDIENCE, where `tareeqLastSeen != null` is the only signal
  distinguishing a طريق member from a shop-only customer. So active members were invisible
  in the panel and were being left out of messages addressed to طريق's own members.
  - It is now also written by `/api/tareeq/me`, which the feed fetches on every load —
    that is the request that actually means "is using طريق".
  - **Both writers share one five-minute throttle key** (`presence-db:<userId>` in
    `tareeq-store`), so the two together still touch the `User` row at most once every five
    minutes. That table serves the shop's sign-in, orders and membership, and the write
    volume is exactly why the heartbeat was moved off it before.
  - `ops/backfill-tareeq-lastseen.mjs` repairs the members already affected, stamping each
    with their most recent real activity rather than `now` — stamping everyone with today
    would claim the whole platform was active this minute and make "last seen" a lie on
    every profile showing it. A member with no activity at all is left null, because
    nothing in the data knows whether they ever opened طريق. One-off; run once after deploy.
- **A logo in an EMAIL is a PNG with both dimensions as attributes — never WebP, never a
  bare height.** Three auth routes carried `<img src="${siteUrl}/Logo.webp"
  style="height: 60px">`, and it arrived as stretched black bars. Two causes, compounding:
  WebP is not decoded by Outlook or the Windows mail client at all, and a height with no
  width leaves the client to invent the other side — which is exactly what an undecodable
  image's placeholder does. Outlook also ignores CSS dimensions on images, so `width` and
  `height` must be real ATTRIBUTES. `emailLogoImg()` in `src/lib/email-template.ts` is the
  one copy; it serves `ml-logo-new.png` at 48×60, the file's own 368×460 ratio.
- **The service worker must never answer an RSC request.** Next's App Router does not fetch
  a page when it navigates on the client — it fetches an RSC payload at the SAME pathname,
  marked by an `RSC: 1` header and an `_rsc=` query. Those matched the «Tareeq pages»
  branch in `public/tareeq-sw.js`, so a failed fetch answered them from the page cache or
  from the `/tareeq` shell: an HTML DOCUMENT handed to a router waiting for flight data. It
  cannot parse it and **it does not time out** — it waits for ever, which on screen is an
  app "loading" and never responding. It struck hardest right after a notification tap,
  because that is the moment the phone has just woken and its radio has not reconnected.
  The branch now runs only for `request.mode === 'navigate'` without those markers.
  - `Cache.put` rejects for a **redirected** response, and that rejection used to escape
    into the catch and discard a perfectly good page from the network. Caching must never
    decide what the caller receives.
  - `WindowClient.navigate()` is likewise a full document navigation and **rejects on a
    client this worker does not control** — which `includeUncontrolled: true` deliberately
    includes. `notificationclick` now asks the open window to route itself over a
    MessageChannel and waits 800ms for an ack, falling back to `navigate()` then
    `openWindow()`. The page acks FIRST and unconditionally.
  - **`register()` does not ask for a new worker.** An installed PWA open for days may not
    navigate at all, so a fixed worker sat on the server while every phone ran the old one
    — a real deploy with the bug still present, the most confusing shape a fix can take.
    `reg.update()` is now called explicitly on boot and whenever the app returns to the
    front, throttled to once a minute.
- **Any `fetch` a person waits on needs a deadline.** `fetch` with no `AbortSignal.timeout`
  waits for ever, and the bell panel had none: a request that never settled left a spinner
  with no end and no way out, reported as «نظام الإشعارات معطل» — and on screen it is
  indistinguishable from a stopped server, an expired session or a lost signal. Every such
  panel needs a timeout, a stated failure and a retry. And when the read fails, do NOT go
  on to mark everything read: nothing was read.
- **A mobile keyboard edits what it is allowed to edit, including a password.** The same
  account signed in from a desktop and was refused from a phone. The login fields carried
  no `autoCapitalize` / `autoCorrect` / `spellCheck`, and the decisive spot is the reveal
  toggle: there the field becomes `type="text"` and the keyboard capitalises the first
  letter and "corrects" what it thinks is wrong, so what is sent is not what was typed.
  The email was already safe (`toLowerCase().trim()` in the route). **The password is never
  trimmed** — a leading or trailing space may be part of it, and stripping it breaks an
  account that works today.
- **`api.quran.com`: `by_page` is under `/verses/`, NOT `/quran/verses/`.** The wrong path
  answered 404 for every page ever requested, so the primary source never served a single
  verse and every read paid a failed upstream call before falling through to
  alquran.cloud. Nothing looked broken — the fallback works — so it sat in the log for
  weeks. `ops/` has no check for this; verify with a bare `curl` on the SERVER (the dev
  sandbox has no outbound network) and read the code, and confirm the fix by the response
  SHAPE: quran.com returns `verse_key` / `hizb_number`, alquran.cloud does not.
- **`catalog/opengraph-image` crashes** on an Arabic font feature satori does not implement
  (`lookupType: 5 - substFormat: 3 is not yet supported`), and Next then crashes reading
  `.digest` of null. So a `Cannot read properties of null (reading 'digest')` in the log is
  **that**, not the route you are debugging — read the lines ABOVE it. Catalog link
  previews are broken until the font or the design changes. Unfixed as of 2026-09-25.
- **The blue verification mark in طريق** (`User.tareeqVerified` + `tareeqVerifiedLabel`) is
  set ONLY by an admin: tareeq-admin → a user → «توثيق الحساب ✓» (PATCH action `verify` /
  `unverify`, audited). It is drawn by `TareeqVerifiedMark` from ONE map fetched from
  `/api/tareeq/verified` (cached 5 min on the server, 10 in sessionStorage) and keyed by the
  user id every payload already has — deliberately NOT a new field in the ~50 user selects.
  Shown on cards (and a shared original), the post page and its comments, the profile (with
  the label in words under the name), the inbox and the chat header. It is separate from the
  «رسمي» pill, which still follows `role` admin/staff. Needs `npx prisma db push`.
- **«جهة» is not an exemption.** The kind exists so a company is not sorted into man or
  woman and its logo is not veiled. It is a button anyone may press on their own account
  and nothing verifies it, so exempting it in both directions handed whoever pressed it the
  best position on the platform. Messaging: a member writing TO an organisation is asked
  nothing; an organisation writing FIRST needs a request carrying a stated PURPOSE
  (`orgNeedsRequest` in `src/lib/tareeq-gender.ts`) — and once the member has written, the
  conversation exists and is returned before any check, so it replies freely. Viewing: an
  organisation **sees what a man sees**; a woman's photo stays veiled to it.
- **`src/lib/arabic-name-gender.mjs` is plain JavaScript on purpose.** `ops/infer-gender-from-names.mjs`
  cannot import a `.ts` module, and it used to read the name LISTS out of the TypeScript
  source with a regex while re-implementing the RULES — and the re-implementation went
  stale: its first line rejected every non-Arabic-script name, so `Marwa Ali` and
  `Mostafa Orabi` came back «غير محسوم» with their names sitting in the lists. Import that
  file; never copy its logic. `ops/why-no-relation-gate.mjs` prints why a pair was not
  asked to declare a kinship, and warns when a matched row is a phone-import row rather
  than a member — the first real run matched «مارية» to an address in Aswan and printed a
  perfectly correct conclusion about a person who does not exist.
- **طريق's default feed is «لك», ranked per reader — not by clock.** `sort=foryou` in
  `src/app/api/tareeq/route.ts`, scoring in `src/lib/tareeq-feed-rank.ts`: engagement
  (log) × gravity freshness × relationship (follow ×2.5, plus recent reactions/comments to
  that author) × novelty (×0.3 once opened or reacted to), then no author twice in three
  slots. Ranked over the last 21 days (≤400 posts), paged by OFFSET inside a snapshot
  (`fy:<snapshotMs>:<offset>`), then chronological past the window (`fyold:<boundary>[:id]`).
  «جديد» is still the plain chronological list. Unfollow therefore has a visible effect: the
  author leaves «أتابع» and loses the boost in «لك». A mute or «إخفاء هذا المنشور» removes the
  cards on the spot (`onFeedRemove`); a hidden post is a `TareeqHiddenPost` row
  (`/api/tareeq/hide-post/[postId]`, with «تراجع»), excluded from every list except the
  author's page. **Never store a hide in `TareeqMute.postId`** — that column means "mute this
  thread's notifications" and would silence replies to the reader's own comment.
  The ranking lives in `src/lib/tareeq-feed.ts` and is used by BOTH the API and the
  server-rendered first page (`src/app/tareeq/page.tsx`) — the page rendering its own
  newest-first query is what made «لك» show «جديد». The ranked id list is cached per
  reader+snapshot in `tareeq-store` (30 min; signed-out readers share one per 5 min) and
  pages slice it; re-ranking per page let every hide/mute/reaction shift the order and SKIP
  posts. Hidden/muted posts are dropped from the page being served, never from the list.
  **«الأنفع» (`sort=useful`) is the stored `hotScore` column** (`src/lib/tareeq-rank.ts`:
  log10 engagement + publication time / 3 days), inside a 30-day window. A post with NO
  engagement scores −1000 + age, so it sorts after every post with at least one reaction
  (newest first among themselves) — a fresh empty post is not «الأنفع». Its time term is
  the publication instant, so the ORDER never changes with time alone — only engagement
  moves a post. Until 2026-11-07 nothing rescored a post when it was reacted to, commented
  on, saved or shared (only creation and the nightly cleanup cron wrote it), so «الأنفع» was
  «جديد» in disguise. Every counter write now calls `rescoreSoon()` (`src/lib/tareeq-rescore.ts`)
  — a NEW route that changes a counter must call it too. Changing `AGE_DIVISOR` changes the
  scale of every stored score: rescore once with `/api/cron/tareeq-cleanup`. Publishing a
  draft now sets `createdAt` as well (it used to leave the drafting date, so the post landed
  deep in «جديد»). `ops/check-tareeq-feed.mjs` (read-only) checks categories, stale scores and
  misdated drafts on the live data.
- **`fetch(dataUrl)` is blocked on this site** — the CSP's `connect-src` has no `data:`. Use
  `dataUrlToBlob()` (`src/lib/data-url.ts`). The composer's video covers were failing on it.
- **One unbroken run of characters in a comment used to widen the whole page.** `break-word`
  breaks the line but does not lower the text's MIN-content width, so inside a flex row the
  row grew to fit it. `renderRichText()` now wraps its output in `overflow-wrap: anywhere`;
  any new text surface in طريق should render through it.
- **`TareeqVideo` loads lazily and recovers stalls.** `preload="none"` until within ~600px of
  the screen, pauses when scrolled off, and a 12-second no-progress watchdog reopens the file
  at the same second (twice) before showing «إعادة المحاولة». Editing a video post can change
  its cover (`TareeqVideoCoverPicker`): frames from the stored file need CORS on the R2
  bucket; without it the strip says so and the image upload still works.
- **The free media library is a public page, `/media`, not a tab in the account.** Admin:
  `/admin/free-media` — one tab per kind (فيديوهات / صوتيات / رسومات / PDF), each with its own
  categories (`FreeMediaCategory.kind`; deleting one leaves its items uncategorised). Public:
  `/media` (kind tabs + category chips, state in the URL) and `/media/[id]` (player, share,
  «التالي» list, autoplay switch in localStorage, sleep timer in sessionStorage with a fade).
  Watching is open to everyone; **download needs an account** — `/api/media/[id]/download`
  answers 401 without one and streams the file with `Content-Disposition` when signed in
  (a plain cross-origin link would open the video instead of saving it). That gate is a
  doorway, not a vault: what plays can be saved by other means. New uploads go to R2 under
  `free-media/` (`src/lib/free-media.ts`); legacy rows keep their `/free-media/...` disk paths
  and every reader accepts both. Video upload size = `NEXT_PUBLIC_TAREEQ_MAX_VIDEO_MB`, the
  same number nginx enforces. Routes use `requirePerm('free-media.*')` — they used to check
  `role === 'admin'` while the nav granted the page to staff with the permission.
- **Media library weight and speed.** Covers are stored only as a compressed JPEG (≤1280px,
  sharp); a drawing keeps its ORIGINAL for download plus `previewUrl` (WebP ≤1400px, what the
  pages show) and a 600px thumbnail as its cover. Videos over 40 MB — sources up to 4 GB and 3
  hours — are re-encoded to 720p in the ADMIN's browser (`transcodeVideo`, the Tareeq pipeline,
  with `videoBitrate`/`maxDurationSeconds` options) before upload, never on the server; the
  bitrate is fitted to the duration so the result lands under `NEXT_PUBLIC_TAREEQ_MAX_VIDEO_MB`
  (1.5 Mbps down to a 450 kbps floor), and a result still over the cap is refused with a
  reason instead of hitting nginx's 413. Uploaded images are judged by their BYTES, not
  their name — a PNG cover sent as «cover.jpg» used to be refused as a mismatch. Audio is not re-encoded. «ضغط الصور الحالية» (`/api/admin/free-media/optimize`, 8
  items per call) brings older uploads down to size. Audio items carry `waveform` (~120 peaks
  measured in the admin's browser by `computeWaveform`, decoded at 8 kHz mono; «قياس موجات
  الصوتيات» backfills via the download route, which does not count admin reads). The player
  (`AudioStage`) draws it over the cover as the seek bar, **left→right in both languages** (the
  progress-bar rule). Admin saves merge the server's answer instead of reloading the list;
  publish/unpublish is a PATCH. Multi-file upload runs two at a time with a bar per file;
  its queue lives in a ref (`commitQueue`) — never start work inside a state updater, React
  runs those twice in development.
- **Reels, comments and reactions in the media library.** A reel is `FreeMedia.type = 'reel'`
  (a vertical video; admin tab «ريلز», same upload/compression path as video). It plays in
  `/media/reels/[id]` — full screen, scroll-snap, only the reel on screen plays and only its
  neighbours load, muted until one tap (remembered per visit), the URL follows the reel on
  screen. `/media/<id>` of a reel redirects there. Every item (reels included) has comments
  (`FreeMediaComment`) and reactions (`FreeMediaReaction`, one per member, طريق's five —
  these five ARE emoji, the one exception to the icons rule). Reading is open, writing needs
  an account; comments go through طريق's `filterContent` and are REFUSED (not hidden) when
  flagged; the writer or free-media staff can delete. Comments show a FIRST NAME and a
  letter, never a photo — طريق veils women's photos and a public page must not undo that.
- **The media library and طريق are one conversation (`src/lib/media-tareeq.ts`).** Each
  published item has at most ONE discussion post (`FreeMedia.discussionPostId`, a طريق post
  with `mediaId` set). /media's comments and reactions ARE that post's top-level comments and
  reactions — the `/api/media/[id]/comments|reactions` routes write `TareeqComment` /
  `TareeqReaction` and keep `commentCount`/`likeCount` in step. The post is made by the admin
  («انشر في طريق» per item, or the checkbox in the form — dated now) or lazily on the first
  comment/reaction (dated to the item's own `createdAt`, so old items do not flood the feed).
  When it is made, the item's legacy `FreeMediaComment`/`FreeMediaReaction` rows are MOVED into
  it in the same transaction and deleted, so a bridged item reads from one place only; an
  unbridged item still reads the legacy tables (`free-media-social.ts` picks per item).
  Official posts are written as the user in Setting `tareeq-official-author`, else the
  oldest admin. Members can also share an item into طريق from the share sheet (POST
  /api/tareeq with `mediaId`); `TareeqMediaCard` plays it inside the post. The card and
  every `<a>` near it must stay OUTSIDE the text card's post `<Link>` — an `<a>` inside an
  `<a>` is re-parented by the browser and the page fails to hydrate (this is also why the
  shared original now sits outside it). The media select lives in `SHARED_FROM_INCLUDE`, so
  every card query already carries it. An AUDIO item plays in the card through the library's own
  `AudioStage` (cover large, waveform seek bar — `waveform` and `category` are in
  `POST_MEDIA_SELECT`), with the library strip in its `below`; starting one pauses any other
  `<audio>` on the page, and the text card hides the post's title when it equals the item's
  (the player prints it on the cover). «تابع التصنيف» (`FreeMediaCategoryFollow`) sends a
  `media_new` notification (group `media`) once per item — `followersNotifiedAt` stops an
  unpublish/republish from notifying twice.
- **A library STORY's طريق post is filed under «قصة» automatically.** The rule is in
  `src/lib/media-story-category.mjs` (plain JS, shared with `ops/backfill-media-post-category.mjs`):
  the item's library category is named «قصة/قصص…» (or "Stories"), or its title says «قصة».
  An audio item is NOT a story just for being audio. Moving the item between categories
  moves the post's category too, unless the post's category was changed by hand.
- **«شعار مسلم ليدر للطباعة» is `/logo`** (`src/app/logo/`, `src/lib/logo-designs.ts`): designs
  people download to print on a t-shirt. Admin: `/admin/logo-designs` (free-media permissions)
  — upload designs and edit the page banner (Setting `logo-page-banner`). Model `LogoDesign`.
  The PRINT file is stored on R2 exactly as uploaded (PNG/JPG/SVG/PDF, judged by bytes, 40 MB);
  PNG/JPG get a WebP preview and their pixel size, an SVG is its own preview, a PDF needs an
  uploaded preview picture. The banner picture is shown WHOLE (`h-auto`, below the fixed header,
  measured) with the title under it — the owner asked for the full picture, not a cropped
  background. Layout (the owner's): the shirt with the DESIGN PICKER beside it on a computer and right
  under it on a phone; download / WhatsApp / file facts BELOW both. The page tries a design on a T-SHIRT or a HOODIE — real photographs, recoloured in the browser:
  `public/logo-mockups/<g>-mask.webp` filled with the colour + `<g>-shade.webp` (the folds, centred
  on mid-grey) over it with `mix-blend-mode: hard-light` — or on a plain background, in ten
  shirt colours plus a picker. To add a garment: photograph/obtain it in BLACK on a light
  background, run `node ops/make-garment-mockup.mjs <photo> <name> 900 [holeMax]`, add it to
  `GARMENTS` in LogoStudio.tsx (ratio, chest top, logo width). The script crops both layers to the
  garment's own bounds, centred — a garment photographed off-centre put the logo beside the chest. The page states the print size at 300 dpi, and offers the file at
  `/api/logo-designs/<id>/download` (counted, attachment, sandboxed CSP so an SVG cannot run
  on our origin). **Downloading needs an account** (the owner's rule): a visitor sees «تسجيل
  الدخول للتحميل» / «إنشاء حساب»; the route answers 401 (or redirects a browser to /login).
  The link a member sends a PRINT SHOP must open without an account, so `page.tsx` signs one
  per design (`signDownloadToken`, `?t=<exp>.<hmac>` with JWT_SECRET, 14 days) — that is the
  link in the WhatsApp text and «نسخ رابط الملف». A notice under the page states the terms:
  families and individuals only, no commercial use without written permission. «أرسل للمطبعة على واتساب» hands the FILE to the phone's share sheet (Web
  Share with files); if fetching outlasts the tap, the button becomes «اضغط لإرسال الملف»
  holding the fetched file; without file sharing (desktop) it opens wa.me with the link.
- **Every link press shows a gold bar at the top** (`src/components/NavProgress.tsx`, in the
  root layout). Pages are force-dynamic, so a client navigation waits on the server with
  nothing changing on screen — a footer link pressed on a phone looked dead. The bar starts
  on the click (document capture listener, so no link needs changing) and ends when the URL
  becomes the link's; it gives up after 15s.
- **The comment box sits ON the media box** (`MediaQuickComment`, a one-line «اكتب تعليقاً…»
  under the reactions bar; for audio in AudioStage's `below` strip under the cover). The
  «شاركنا رأيك» block below holds the LIST only (`MediaComments writer={false}`); a comment
  written on the box reaches it through `NEW_COMMENT_EVENT`, which also moves the counters.
  The reels sheet keeps its own writer.
- **Sharing a media item.** `MediaShareSheet` (item page and reels): the item's thumbnail and
  title, WhatsApp / Facebook / Telegram / X / email, «نسخ الرابط» (with an `execCommand`
  fallback for in-app browsers), and the phone's own share menu when it exists. What the
  RECIPIENT sees comes from `src/app/media/preview/[id]/route.ts`: the middleware rewrites
  crawler requests for `/media/<id>` and `/media/reels/<id>` there (same design as طريق's
  post previews, `_np=1` loop guard included), serving the item's JPEG cover as og:image.
- **`headers()` in next.config.mjs: the LAST matching rule wins, and the «no cache for HTML»
  rule matches every file in `public/` too.** So the «cache images for a day» rule above it
  was silently overwritten with `no-store`, and every visit re-downloaded every picture —
  measured on /media: 19 legacy thumbnails, 28.6 MB, per page view (the server answered in
  0.04 s; all of the slowness was this). File rules now come AFTER the HTML rule. Any new
  rule for files must go below it, or it does nothing.
- **Small pictures go through `/api/media/thumb` (`mediaThumbUrl()` in free-media-shared).**
  The site runs with `images.unoptimized: true`, and covers are stored at up to 1280px
  (~150 KB), so /media downloaded ~20 of them at full size for 56–300px slots — 3 MB of
  pictures per view on a phone (measured 2026-11-06, with a 917 KB `amin-profile.png` on
  EVERY page on top; it is now a 13 KB `amin-profile.webp`). The route resizes a library
  file once with sharp (WebP, widths 160/320/640), keeps it in `.cache/media-thumbs/`
  (gitignored, survives deploys) and serves it with a year's immutable cache; it accepts
  only `isAllowedMediaRef` files, and redirects to the original on any failure.
  `MediaThumb` takes `width` (320 for the playlist/share sheet/«التالي», 640 for the grid).
  **R2 objects carry `Cache-Control: public, max-age=31536000, immutable`** from `putToR2`
  and the Tareeq upload route — every key is unique, so a changed file is a new URL. Objects
  uploaded before that have no Cache-Control at all (r2.dev sends none). An empty cart no
  longer fetches `/api/products` on every page.
- **Video thumbnails are made automatically.** Opening `/admin/free-media` once per visit
  compresses heavy covers (`optimize`) and gives every video/reel without a cover one, from a
  frame of the video itself — read through `/api/media/[id]/download?inline=1` (staff only,
  honours `Range`, same origin so the canvas is not tainted). Videos whose frame this browser
  cannot decode are skipped for the visit; «صور مصغّرة للفيديوهات» retries them.
- **No emoji in the UI — icons.** `src/components/media/Icon.tsx` is the set (one stroke style).
  Arrows carry `icon-dir-flip`, mirrored in RTL by a plain rule in `globals.css`.
- **The partnership deck is `/partnership` (`src/app/partnership/`), a real page inside the
  site's header and footer.** `/strategic-vision.html` 308-redirects there (next.config.mjs);
  the old static file is gone, and the repo-root `strategic-vision.html` is an even older design
  that is NOT served. The body is static HTML (`deck.html`) + `deck.css` (every rule scoped
  under `.sv` — keep it that way, or the deck and the site restyle each other) + behaviour in
  `deck-runtime.js`, started/stopped by `DeckRuntime.tsx` (it must clean up: client-side
  navigation keeps the document). Six tabs; the hash names a tab (`#vision`) or any section in
  one (`#types`), and such links open their tab. `--hdr` is measured from the real header so
  the sticky tab bar sits under it. Concept images for «مسلم ليدر لاند» are in
  `public/partnership/` and are labelled «تصوّر مبدئي» on the page — keep that label.
  Its «طلب الشراكة» wizard posts to `POST /api/partnership-requests`
  (same origin, so the CSRF check passes). Order: validate → `checkRateLimit` 5/hour/IP →
  Turnstile verified server-side → SAVE (`PartnershipRequest`) → mail to edara@ + confirmation
  (best effort — a failed mail never fails the request). **This route is the FIRST code that
  reads `TURNSTILE_SECRET_KEY`**: the library page's widget was always client-only. If the
  variable is missing the request is accepted and `[partnership-requests] TURNSTILE_SECRET_KEY
  is not set` is logged — check for that line after deploying. No admin screen yet; `status`
  (new/contacted/trial/closed) is there for one.
- **«من نحن» — the founders:** two cards side by side, **Dr. Marwa Ali first**
  (المدير العام · شريك مؤسس — the owner's wording), then Dr. Ibrahim Hassan. Each card holds
  its WHOLE introduction (no second block below — the owner asked for one card per founder).
  Dr. Ibrahim's is short on purpose and links to ibrahimhassan.net for the rest. Do NOT
  mention a doctorate from Minnesota Islamic University: he has not registered for it yet
  (owner, 2026-11-15). Her picture is the drawn avatar, never a photograph.
- **«أرض القائد المسلم» has its own page, `/land` (`src/app/land/`).** A future project laid
  out as one. **The page OPENS ON THE MAP, and the map is DESIGNED BY THE OWNER IN LOVABLE**
  — repo `Aqtar-Company/pixel-perfect-replay-42559` (Lovable syncs it). Its header, map and
  «شخصيات مسلم ليدر» are ported to `LandMap.tsx`, `land-data.ts`, `Characters.tsx`,
  `land-icons.tsx`, `land-sound.ts`, `land-map.css` (every rule under `.lv`). **To carry a
  Lovable change over, diff its `src/components/land/*` and `src/components/characters/*`
  against these files** — the shape and the strings are kept identical on purpose. Three
  deliberate differences: no framer-motion / react-zoom-pan-pinch / lucide-react (the camera
  is one CSS transform with the same clamp arithmetic, pan + pinch are pointer events, the
  icons are inlined lucide paths); the map keeps its 1200×760 ratio (Lovable's `max-h` cropped
  the picture and moved the pins); Lovable's character "guides" and flying Sokar are defined
  in its data but never drawn, so they are not ported. Its images are `.asset.json` pointers
  to Lovable's own host — fetch them from
  `https://03e87a55-46eb-4b73-869b-25dc3c476a0f.lovableproject.com<url>` and convert to WebP
  into `public/land/map/` (≤1400px; the masterplan 1920 + 1200) and `public/land/characters/`
  (600px; a portrait is the WHOLE figure padded onto a white 600×800 canvas, bottom-aligned —
  the card multiplies it over its gradient, so white vanishes; a painted checkerboard
  «transparency» must be whitened first or it shows). Two characters were added on the site
  itself, not in Lovable: ذاكر and «عمو عوض» (الفانوس) — keep them if Lovable's list is
  re-ported. On phones the open part's panel is a bottom sheet and it sets `html[data-sheet]`,
  which hides the Ameen/WhatsApp launchers (globals.css). The page's later sections
  (`data.ts` districts, `parts.tsx`) are the site's own and use the same pictures. **Writing rules the owner set (2026-11-07):** refined Arabic, no «ملاهي» or
  «سينما» («دار الألعاب», «دار العرض»), no storybook tone, no counts («ست مناطق») and nothing
  invented — only what the owner described or showed (the observatory, the promenade and the
  named themes I had proposed were removed). The founding idea is «روّحوا القلوبَ ساعةً بعد
  ساعة» (introduced with «يُروى عن الإمام علي»): the family enters to rest and leaves more
  united, stronger in bonds, mind and thought; no triviality, no waste. Floats printed into SVG attributes are ROUNDED (`cos`/`sin` helpers) — a
  last-digit difference between server and browser is a hydration mismatch. Then the
  principles («البصائر»: الإحسان، الاقتصاد وعدم التبذير، احترام
  العقل، روابط الأسرة — and no individualism, addictive practices or fear-as-fun), an SVG
  masterplan (six districts around a plaza, each block links to its section; labelled
  «مخطط تصوّري — ليس بمقياس رسم»), then one section per district from the `DISTRICTS`
  array. **Every district lists what it offers four audiences — `who: { kids, men, women,
  family }`** (the owner's rule: a father leaves his son at a supervised activity and
  attends his own), shown by `WhoGrid` on the cards and in the map's side panel. The yellow
  moving strip, the «روّحوا القلوب» quote section and «لكل فرد مساره» were REMOVED from the
  page at the owner's request (2026-11-11). The plan is organised like a great theme park (gate →
  souq street → a central garden with a landmark, the observatory → a loop promenade
  through the districts) but every district is themed on a REAL world (`world`:
  Andalusia, the riads of Fez, the desert and oasis, Ibn Battuta's road, the House of
  Wisdom) — the owner's rule is «بعيد عن عالم الخيالات». Every district has its own mosque
  (marked on the map and on each card); the plaza is a large garden with separate family,
  women-only and men's seating. Styles are scoped under `.ld` in the page's own
  CSS string; motion is CSS only (scroll-driven reveal where supported, none under
  reduced motion). Every picture carries «تصوّر مبدئي». A district with no picture shows its mark —
  add the image to its `img` when one is supplied (`public/land/`, ≤1600px WebP). No
  figures, dates or sites anywhere: none were given. Linked from the About page, the
  deck's Land section and the footer.
- **A series is priced for what the buyer does NOT already own.** `seriesLangPrice(series,
  books, lang, ownedIds)` in `src/lib/series-lang.ts` charges the bundle price × (books not
  owned ÷ books in the full edition) — one ratio that also covers an edition still being
  uploaded. Every caller that knows the buyer passes `ownedIds`: the book page API
  (`/api/books/[id]` → also returns `seriesOwnedIds` so the button reads «أكمل السلسلة»), the
  buy page (from `/api/books/my`), `paypal-create` (which also stores only the unowned book
  ids) and `paypal-capture`'s fallback. Leave one out and the page shows one number while
  PayPal is asked for another, and capture rejects the payment as a mismatch.
- **Every embedded player's host must be in the CSP's `frame-src` (next.config.mjs).** Facebook,
  TikTok and Vimeo videos in طريق posts were each a grey box with Chrome's broken-page icon —
  the card built a correct iframe and our own policy, which listed only PayPal, Cloudflare and
  YouTube, refused to load it. Nothing is logged server-side; the refusal is only in the
  browser console. Adding a new embed means adding its host there in the same commit.
- **A طريق post whose video is a YouTube LINK shares with that video's thumbnail.**
  `linkedVideoThumb()` in `src/lib/tareeq-link-thumb.ts` (`i.ytimg.com/vi/<id>/hqdefault.jpg`
  — `maxresdefault` 404s for many videos, and a 404 og:image shows nothing). Both share paths
  use it — `generateMetadata` in `src/app/tareeq/[id]/page.tsx` and the crawler route
  `preview/route.ts` — and both drop URLs from the title/description. Facebook caches a
  preview per URL: after a change, «Scrape Again» in the Sharing Debugger.
- **Visits are counted from moslimleader's OWN nginx log, and only since 2026-11-15.** Until then
  every site on the box wrote to the shared `/var/log/nginx/access.log` with the default `main`
  format, which carries no host — so moslimleader's past visits cannot be separated from the
  other projects' and are lost for good. `/etc/nginx/conf.d/moslimleader.conf` now has
  `access_log /var/log/nginx/moslimleader.access.log main;` under `server_name` in BOTH server
  blocks (a `.bak-<timestamp>` copy sits beside it). The site is not behind Cloudflare and has
  no analytics tag, so this file is the only visit data there is. Count page views by filtering
  out bots, `/_next/`, `/api/` and file extensions; «unique visitors» from it are distinct IPs,
  an approximation. Interest signals that DO go back further live in the database:
  `BookAccessLog` (with country), `TareeqPostView` (signed-in only), `NotifyRequest`, carts.
  `User.country` is empty for most new signups (64% of the 30 days to 2026-11-15).
- **`User.country` is filled at sign-up and sign-in (since 2026-11-15)** by
  `rememberCountry()` in `src/lib/visitor-country.ts`, called from register, login, both OAuth
  callbacks and `/api/auth/me` (so existing members get it on their next visit). It only FILLS
  an empty value — a country chosen in طريق's profile is never overwritten — never blocks a
  sign-in, and tries each member once per process. Source: a proxy country header if any, else
  one `http://ip-api.com` lookup (free tier is HTTP only; the book tracker uses the same).
- **The book lock screen** (`LockOverlay` in `BookReader.tsx`) follows the UI language, shows
  the cover, the price in the reader's currency, the series offer (`seriesOffer` prop, built by
  the book page with the same helpers as its own series button) and, for a signed-out reader,
  «أنشئ حساباً / سجّل دخولك». It was Arabic-only and offered nothing but «اشترِ الآن».
- **A book's other-language editions** — «متاح أيضاً بـ…» on `/library/[id]`, from
  `findBookVersions()` in `src/lib/book-versions.ts`, returned by `/api/books/[id]` as
  `versions`. Two links, merged: same `seriesId` + same `seriesOrder` + another language (a
  series holds the same stories in several languages, so this needs nothing set — IF the story
  numbers match across languages), and `Book.translationOfId`, set in admin («نسخة مترجمة من»),
  pointing a translation at its ORIGINAL.
- **The طريق composer shows the six categories as chips** and marks the one the text points to
  «مقترح» (`suggestCategory()` in `src/lib/tareeq-category-suggest.ts`, keyword rules). It
  never sets one by itself. Note for any Arabic regex: `\b` is ASCII-only in JavaScript and
  never matches after an Arabic word — use a lookahead.
- **Loyalty points live in `src/lib/loyalty.ts` — one set of rules.** 10 points = 1 EGP;
  earn 1 point per 10 EGP of the GOODS actually paid (after coupon/membership/points,
  shipping excluded; USD × 50). Redemption is computed and subtracted ON THE SERVER in
  `POST /api/orders` and deducted inside the order transaction — until 2026-11-20 the
  checkout subtracted it only on screen, so the saved order, invoice and courier amount
  were the full price while the points were taken anyway. Points are offered on EGP orders
  through `/api/orders` only (not PayPal). `syncOrderLoyalty(orderId)` reconciles an order's
  points with its status (cancelled/returned/payment_failed → earned taken back, spent given
  back) and is called after EVERY status change: admin PUT, Bosta webhook, returns. A new
  place that changes `Order.status` must call it too.
- **Invites: `/r/<code>` (`src/lib/referral.ts`).** Cookie `ml_ref` 60 days → attached at
  sign-up (register + both OAuth callbacks, accounts < 1 hour old only). New member +50
  points; inviter +200 when the new member's FIRST order is DELIVERED (`syncOrderLoyalty`).
  The badge page's post carries the member's own `/r/<code>` link. Crawlers get og: tags from
  the route itself — following the redirect, Facebook would adopt /badge's og:url and every
  click would arrive without the code.
- **Sharing the badge picture.** On a phone/tablet the share buttons hand the picture FILE
  to the share sheet with the post as caption (`isTouchDevice()` — a Mac also supports file
  sharing but its menu has no WhatsApp/Facebook). On a computer, where no site can attach a
  file to WhatsApp/Facebook, the picture is uploaded (`POST /api/badge/share` → R2
  `badge-shares/`, model `BadgeShare`) and the post carries `/b/<id>`: crawlers get og: tags
  whose image IS the picture; people are redirected to /badge with the owner's invite cookie.
  Uploads happen ONLY on that share click — the page says so.
- **«يوم ميلاد الابن» — `/api/cron/child-birthday`** (`src/lib/child-birthday.ts`), daily,
  header `x-cron-key: $CRON_SECRET`, `?dry=1` to count without sending. Real addresses only;
  +50 points; `Child.lastGreetedYear` is claimed before sending (once a year per child).
  Product suggestions only for `marketingOptIn`.
- **The site's language (since 2026-11-23).** Decided in this order: the visitor's toggle
  (localStorage `lang` + cookie `ml_lang`), an `/en/...` URL, then a first-visit guess —
  Arabic browser or Arab-League country → Arabic, anyone else → English (`LanguageContext`).
  `/en/<path>` is rewritten by `src/middleware.ts` to `<path>` with `x-ml-lang: en`,
  `x-ml-en-url: 1`, `x-ml-path`; every page gets `x-ml-path` and the cookie's language. The
  root layout renders `<html lang dir>` from it (no Arabic flash) and emits canonical +
  hreflang (ar / en / x-default) for EVERY page — **never put `alternates` in a page's
  metadata again**, it replaces the layout's. Server pages read `serverLang()`
  (`src/lib/server-lang.ts`). The sitemap lists both editions; robots blocks private `/en/*`.
  The middleware matcher now covers every page (not files, not `_next`).
- **Exchange rates are live** (`src/lib/fx-rates.ts`): fetched daily from open.er-api.com and
  written INTO `COUNTRY_CURRENCIES`, which the display, PayPal's `toUsd()` and the assistant
  already read; `/api/fx-rates` gives the browser the same table. Out-of-range rates (outside
  0.2×–5× of the built-in one) or a dead feed keep the built-in table. EGP→USD stays fixed
  (pricing decision). Server routes that convert call `await ensureFreshRates()` first.
- **Emails follow the customer's language:** order confirmation (`buildOrderEmailHtml(data,
  { lang, audience })` — the customer copy links to `/account?tab=orders`, the admin copy to
  the admin), account emails (`src/lib/auth-email.ts`), birthday (`User.preferredLang`, kept
  from the cookie by `/api/auth/me`). The shop's own notifications stay Arabic.
- **A third language** needs the inline `isEn ? … : …` choices moved to keys first —
  `docs/i18n-plan.md`, measured by `node ops/i18n-audit.mjs`.
- **Media items carry a language (`FreeMedia.language`, since 2026-11-24).** Eight codes in
  `src/lib/content-languages.mjs` (plain JS, shared with ops): the library's six — ar en ur id
  de fr — plus es and tr. The admin form has «اللغة»; an item saved WITHOUT one (bulk upload)
  gets `guessLanguageFromTitle()` — a language named in the title wins, Turkish-only letters →
  tr, Latin-only title → en, else ar. `/media` shows a language row only when the selected kind
  holds more than one language (`?lang=`); null counts as Arabic.
  `ops/classify-media-language.mjs` (dry run, `--apply`) files the songs that predate it.
- **A listener arranges a /media playlist BY HAND (audio and video)** — the owner's rule: no
  edit mode, no arrow buttons. `MediaPlaylist.tsx`: a mouse drags any row (6px threshold, so a
  click still plays); a finger PRESSES AND HOLDS 350ms then drags (a quick swipe still scrolls
  the list); the grip at the row's end starts at once (`touch-none`). Moves are read on
  `window` (a row React moves loses pointer capture); touchmove is a non-passive window
  listener so the page does not scroll mid-drag; a click within 400ms of a drop is ignored.
  Alt+↑/↓ on a focused row is the keyboard path. Header: «عشوائي» and «الترتيب الأصلي». The order is kept by `MediaBrowser` in localStorage `ml-media-order`, one per
  kind + category + language; items added later come FIRST. A search shows the library's
  order and cannot be rearranged. Rearranging pins `?play=` so the item playing never changes.
- **The admin's order of a shelf and its DEFAULT item.** In `/admin/free-media`, choosing a
  category chip turns its list into an arranger: drag rows (HTML5 drag), ↑/↓, or «اجعلها
  الأولى». `PUT /api/admin/free-media/order {ids}` writes sortOrder 1..n; the FIRST is what
  /media plays when the shelf opens with no `?play=`. A listener's own order
  (`ml-media-order`) still wins in their browser. A new upload to an ARRANGED shelf (any
  sortOrder > 0) gets max+1 — it joins the end instead of displacing the chosen first item.
- **Promo videos («شاهد البرومو»)** — Setting `media-promos` = `{ page, categories: {catId:
  mediaId} }`, ids of VIDEO/REEL items (may be hidden — then they play only as the promo).
  Set in the hero section (page) and in the arranger bar (per category). `/media` shows a
  gold button in the top band (the promo's cover becomes the band's background when no hero
  picture is set) and a card above the shelf; both open `PromoPlayer` (`MediaPromo.tsx`),
  full screen with sound. Nothing of the video downloads until pressed.
- **`/media/<id>` of a song or video REDIRECTS into the playlist** (`/media?kind=…&cat=<its
  category or all>&play=<id>`, `/en` kept) — the owner's rule: a shared link opens with the
  rest of the list visible, and lands scrolled to the player (`#media-player`). Crawlers are
  rewritten to the preview route before the page runs, so link cards are unchanged. The
  playlist's OWN address (`/media?play=<id>`, what people copy from the address bar) is
  rewritten for crawlers too (`mediaPreviewId()` in middleware, `/en` included) — it used
  to unfurl as the library's generic card with no song picture.
  `MediaWatch` (single-item page, sleep timer) now serves only drawings and PDFs.
- **زئير (ZAEER) — `/zaeer`, the library's AUDIO as an installable app (PWA).** Same data as
  /media's «صوتيات» (published audio items + their categories, admin order). ONE client page
  (`src/app/zaeer/ZaeerApp.tsx`) with ONE `<audio>`: Home / Search / «مكتبتي» are state, not
  routes, so playback never stops while browsing. Mini player + full player (waveform seek
  bar left→right, shuffle, repeat off/all/one, sleep timer with a 10s fade), lock-screen
  controls (Media Session). localStorage: `zaeer-state` (track + second + queue — reopened
  paused where it stopped), `zaeer-likes`, `zaeer-recent`. Share link `/zaeer?play=<id>`
  (opens the full player; crawlers get the media preview card via `mediaPreviewId`).
  Manifest `public/zaeer.webmanifest` (scope `/zaeer`), icons in `public/zaeer/` (made from
  the owner's icon: black corners flood-filled; maskable has 10% padding), service worker
  `public/zaeer-sw.js` — answers ONLY a failed navigation to /zaeer with the cached shell,
  never RSC/audio/API. Header, Footer, Ameen and WhatsApp hide on /zaeer. Install button:
  `beforeinstallprompt` on Android, Safari instructions on iPhone. Plays count through the
  same `/api/media/[id]/view`. Rules learnt in review (2026-12-05):
  - **theme-color comes from `viewport` exports only** — root `layout.tsx` (`#F5C518`) and
    `zaeer/layout.tsx` (`#0b0b0f`). A hard-coded `<meta name="theme-color">` in the root head
    duplicated the tag and the installed app launched with a yellow bar.
  - **The current second is never state of `ZaeerApp`.** The seek bar, times, mini progress
    and the next-track preloader are children reading the `<audio>` element
    (`useAudioClock`); as state, every `timeupdate` re-rendered every shelf.
  - **Saving the place uses `resumeAt.current || currentTime`** — until metadata arrives the
    element reads 0, and saving that erased the position on every launch. The source effect
    applies `resumeAt` at once when `readyState >= 1` (a cached file is known before effects run).
  - Long tracks (≥ 2 min) keep a position each in `zaeer-pos` → «أكمل الاستماع» on Home and
    resume on play; finishing clears it. `zaeer-sleep` remembers the last timer.
  - **Android back closes the top layer** (full player, a sheet, a playlist): each pushes a
    history entry (`pushLayer`), close buttons call `history.back()`, `popstate` closes it.
    The state pushed is `{...history.state}` so Next's `__NA` survives — without it Next
    reloads the page on popstate.
  - `?play=` is removed from the address after it is read. The share card for
    `/zaeer?play=` says زئير and links back to /zaeer (`from=zaeer` on the preview route).
  - The waveform seeks on RELEASE, not per pointermove. Search is Arabic-normalised (`norm()`).
  - **One tab per category, listed vertically — no «الكل», no mixed shelves (the owner's
    rule, 2026-12-05).** «المفضلة» (hearts) is the only mixed list; items with no category sit
    in «منوعات». A track ALWAYS queues its own category (`queueFor`) — from search and «استمعت
    مؤخراً» too — so «التالي» from the car's Bluetooth button (MediaSession `nexttrack`) is the
    next track of that category, wrapping to its first at the end. Auto-advance at the end
    of a track still respects repeat off/all.
  - **Offline is automatic.** After 8 s of play the WHOLE file is fetched through
    `/api/media/<id>/stream` (public, published audio only, same-origin because R2 has no
    CORS) into Cache `zaeer-audio-v1`; `public/zaeer-sw.js` answers that URL from the cache,
    slicing Range requests itself. The page plays the saved copy only when the worker
    controls it (`swReady()`); the choice is made when the TRACK changes, never mid-play.
    Cap 500 MB, least recently played evicted first, favourites never. `zaeer-dl` holds
    sizes/last-played; `zaeer-wifi-only` skips saving on cellular. Offline, unsaved rows are
    dimmed and «التالي» skips them. The worker also caches `/_next/static` (cache-first) and
    covers, so the installed app opens with no signal.
  - **«الرئيسية» is the first tab** (2026-12-05): newest audio (badge «جديد» ≤ 30 days),
    newest videos, «أكثر ما تسمعه» (local `zaeer-plays`, ≥ 2 plays), «الأكثر استماعاً»
    (server `viewCount`), recently played, and a grid of categories. **No «أكمل الاستماع»
    card anywhere** — the owner's rule: it kept an old track on screen after another was
    chosen. Only items ≥ 6 min (`RESUME_MIN`) keep a position, and they resume silently.
  - **The listener arranges each list by hand** — grip (drags at once), press-and-hold 400ms
    on a row, mouse after 6px, Alt+↑/↓. Stored in `zaeer-order` per tab; items added later
    come first; the playing queue follows the new order; «الترتيب الأصلي» per tab and in
    settings. Favourites are reordered in `zaeer-likes` itself.
  - **Settings is a full-screen layer** (gear icon): install/update, language, auto-save,
    Wi-Fi only, storage, resume, repeat, speed, reset orders, clear history.
  - **Installed → update, never install steps.** The page gets `version` = `.next/BUILD_ID`
    (`src/lib/build-id.ts`) and compares it with `GET /api/zaeer/version` on open and on
    return to the front (≤ once a minute); a difference shows «نسخة جديدة — تحديث», which
    reloads (never automatic: it would cut the audio). Installed is known from standalone
    mode, `appinstalled`, `getInstalledRelatedApps()` (manifest `related_applications`) and
    `zaeer-installed`; `beforeinstallprompt` clears that flag (the app was removed). The
    install banner shows only when not installed; `/zaeer/install` in the installed app checks
    for an update instead.
  - **Videos («فيديوهات» tab)**: published `video` items, one chip per video category, played
    in a full-screen layer (`VideoLayer`) that pauses the audio and auto-plays the next video
    of the category. Online only — videos are not saved for offline. A video shares with the SAME link as a
    track (`/zaeer?play=<id>`): the app opens it in the video player, and the preview route
    gives it زئير's card (`from=zaeer` accepts audio and video).
  - Review fixes (2026-12-05), keep them: `popLayer` counts backs in flight (`pendingBack`) —
    a quick double tap on «رجوع» used to leave the app; a press-and-hold on a row only ARMS a
    drag, which starts on movement — lifted without moving it is a tap and plays (children
    tap slowly); a shuffle is built around `anchor` (the track it started from), not the
    current track; while a video is open the Media Session handlers are removed and its
    metadata is the video's; the mini player sits above search and settings (`z-[27]`);
    `toggleLang({ refresh: false })` — a `router.refresh()` remounted the app and stopped
    the audio; the install offer appears only with Chrome's prompt or on iOS; tab order is
    Home → categories → فيديوهات; counts use `countAr()` (مادتان / ٣ مواد).
  - **«المفضلة» is a heart in the header, not a tab** (owner, 2026-12-05) — with a count
    badge; pressed again it returns to «الرئيسية». The tab bar is Home → categories → فيديوهات.
  - **/media offers زئير**: a card on the audio AND video shelves, and `ZaeerInstallPopup`
    (centred over a dark backdrop) for a visitor without the app — once per visit, snoozed a
    week by «ليس الآن» (`zaeer-popup-x`), never when `zaeer-installed` is set. Its button goes
    to `/zaeer/install` (the install prompt only exists inside زئير's scope).
  - Audio rows are `type = 'mp3'` in the DB (`KIND_TO_TYPE`), NOT `'audio'` — the stream
    route filtered on `'audio'` at first and would have saved nothing offline.
  - **In the car (2026-12-09).** A PWA cannot appear as an app in Android Auto or CarPlay
    (both need a native app); what reaches the car is the Media Session over Bluetooth /
    CarPlay «Now Playing». Three rules keep that solid: the next file is put on the
    `<audio>` and started INSIDE `play()` (no `src` prop — `loadSrc()` sets it, `data-id`
    marks it), because with the screen locked iOS may suspend the page between `ended` and
    a React effect; on iOS no `seekbackward/seekforward` handler is registered, because iOS
    shows ±15 s IN PLACE of «السابق/التالي» when one exists; position state is cleared on
    `emptied` so the car never shows the previous song's bar.
  - **Offline is also ON PURPOSE (2026-12-09).** Saving only what was played ≥ 8 s left most
    of the library «غير محمّلة» the moment the signal went — reported as «التطبيق مبيشتغلش بدون
    نت». Now every row has a download button, every category «تحميل الكل» (one file at a time,
    stoppable, asks before using mobile data), and Home starts with «محفوظ على جهازك» when
    offline. A track downloaded on purpose is `keep: true` in `zaeer-dl`: never evicted, and
    it skips the data-saver / Wi-Fi-only checks (the listener asked for it).
  - **The first launch must be enough.** The launch that registers the worker is not
    controlled by it, so nothing of it was cached and a listener who opened the app once
    then lost signal got the browser's «no internet» page. The worker now fetches `/zaeer`
    into the shell cache at INSTALL, and the page posts `{type:'warm', urls}` (the
    `/_next/static` files it loaded) for the worker to cache. Verified on a production build:
    one launch online → launch offline → the app opens and hydrates.
  - `/api/media/<id>/stream` must not put a deadline on the TRANSFER: `AbortSignal.timeout`
    on the upstream fetch also kills the body, so a long story going to a slow phone was cut
    at 60 s and never saved. The 30 s deadline covers R2's answer only.
  - **The mini player can be closed** (2026-12-13): an ✕ on it, or a swipe sideways/down
    (`SwipeAway`, a tap stays a tap). `closePlayer()` stops, empties the `<audio>`, clears the
    lock screen and removes the track from `zaeer-state` so it does not reappear on launch;
    its position in `zaeer-pos` is kept. `currentIdRef` is nulled BEFORE the pause, or the
    pause handler saves the closed track straight back.
  - **Reactions, comments and listens (2026-12-14)** — the SAME ones /media and طريق show
    (the item's discussion post). `page.tsx` loads `reactionSummaries` + `commentCounts` for
    every audio and video id (two grouped queries) and passes `social`; the full player and
    `VideoLayer` show `Engage` (MediaReactions `bar`/`dark`, «التعليقات» → `CommentsSheet`,
    a layer with `pushLayer`, z-40 so it also sits over a video) and the listen/view count.
    Rows and Home cards print the count (`listenLabel`: 1.2 ألف استماع). A listen counted in
    this visit is added locally at once (`viewsAdded`). Reacting/commenting signed out goes to
    `/login?redirect=/zaeer`.
  - **Launch splash**: the lion (`public/zaeer/splash-384.webp`, 40 KB — not the 460 KB icon)
    over `#0b0b0f` (= manifest `background_color`), rendered in the server HTML, faded after
    ~0.9 s. The worker caches `/zaeer/*.webp` as well as `.png`.
  - The installed name is «ZAEER زئير» (manifest `short_name`) so the phone's search finds
    either spelling. `/zaeer?install=1` opens the install sheet; the clean download link for posters is
    `/zaeer/install` (a redirect in next.config.mjs).
- **«رحلة بطل» — `/heroes` (index) and `/heroes/<slug>` (since 2026-12-22).** A printed product and
  its interactive twin, from ONE data file per hero (`src/lib/heroes/<hero>.ts`, type in
  `types.ts`, registered in `index.ts`). Four outputs of the same data: the child's journey
  (`HeroJourney.tsx`: story + words → the moment → ID card → map → timeline → detective → me →
  medal), `/heroes/<slug>/print` (five A4 sheets: blank / answer key / the child's own answers,
  `?v=answers|mine`; saved as PDF by the browser), and `/heroes/<slug>/design` (noindex, for the
  designers: reviewed text to copy, vector map SVG, what NOT to print, sources).
  - **The owner's rule: every hero has ONE trait, shown on the cover and proved in the most
    important moment of their life** (`value` + `moment`; `choices[0]` is what the hero did).
  - **The eight (2026-12-22):** Tariq العزم, Abd al-Rahman al-Dakhil النهوض, Salah al-Din النبل, Muhammad
    al-Fatih الإعداد, Samori البِرّ, Orabi الكرامة, Omar al-Mukhtar الثبات, al-Khattabi الاتحاد (no two
    alike — the owner's rule; the lettered art still carries older words). Covers are
    the owner's art, cropped above the lettering (its Arabic was misspelt on several) and tinted to the
    page's paper; stars were painted out of the Samori and al-Khattabi flags. A place far off
    the map (the Euphrates, Ceylon, Cairo) is clamped to its edge with an arrow (`edge()`), and
    `station.at` says where a name stands. Land files with a far place are cut with `FOCUS=…`.
  - **To add a hero:** copy `tariq.ts`; `node ops/make-hero-map.mjs <slug> <w> <s> <e> <n> <dir>`
    for the coastline; `cover.webp`, `scene.webp` (NO text in them) and `og.jpg` (1200×630) in
    `public/heroes/<slug>/`; one line in `index.ts`. No screen changes.
  - **History rule:** places go on the map by real coordinates; a date the books differ on is
    written with «نحو»; a famous but unsourced tale (the burnt ships, «أين المفر») is told
    only in the «detective» stage. The first design images had a wrong birthplace, al-Andalus
    placed near Libya and the battle before the crossing — never take text from a generated image.
  - Progress is localStorage only (`ml-hero:<slug>`); nothing a child writes is sent anywhere.
  - After changing a text, check the print page in BOTH languages: a sheet is a fixed A4 and
    long text runs under the page number.
- **`wkhtmltopdf` blocks external HTTP** — never use `<img src="https://...">` in invoice HTML. Always embed images as `data:image/png;base64,...` read from `public/` at generation time.

## Bugs Fixed (Reference)

| Bug | Root Cause | Fix |
|-----|-----------|-----|
| Library page never shows English | `const isEn = false` hardcoded | Use `const isEn = lang === 'en'` from `useLang()` |
| BookReader buttons stay Arabic | `uiLang` prop not passed to `<BookReader>` | Pass `uiLang={isEn ? 'en' : 'ar'}` |
| Progress bar fills wrong direction | No `dir="ltr"` wrapper | Add `dir="ltr"` to progress bar container |
| PDF full download via DevTools | Full PDF sent to browser; client-side limit only | Serve pages as PNG images; truncate PDF server-side with `pdf-lib` |
| Arabic text shows as boxes | `pdfjs` + `@napi-rs/canvas` can't render embedded Arabic fonts | Use `pdftoppm` (poppler-utils) for server-side rendering |
| Product detail shows old price | DB seeded copy has stale price, overrides not applied | Apply product-overrides to `source='static'` in all endpoints |
| Admin edit shows old images | Same as above — DB copy not merged with overrides | Apply overrides in admin `[id]` GET + sync DB on PUT |
| Cart shows old product images | `refreshCartPrices()` only synced price, not images | Now replaces full product object from API |
| Stale Server Action errors | Old JS chunks reference removed Server Action IDs | No-cache headers + error boundary auto-reload |
| PayPal returns "sign in required" | `sameSite: 'lax'` blocks cookie in cross-site PayPal flow | Changed to `sameSite: 'none'` + `secure: true` in production |
| Coupons don't work for non-admin | Cart fetched from admin-only `/api/admin/coupons` | Created public `/api/coupons` endpoint |
| eslint peer dep conflict breaks CI | `eslint@^9` vs `eslint-config-next` requires `^7 \|\| ^8` | Downgraded to `eslint@^8`, regenerated lockfile |
| Home page flash of old images | Client-side initial state from stale `products.ts` | SSR: `page.tsx` fetches products from DB with overrides |
| SMTP hardcoded localhost | Old `nodemailer` config used `localhost:25` | Updated to use `SMTP_HOST/PORT/USER/PASS` env vars |
| Gmail password exposed in code | Forgot-password had hardcoded Gmail app password | Replaced with local postfix / Titan SMTP via env vars |
| Guest orders don't send email | `if (user)` skipped API call + email for guests | Added `/api/orders/guest-notify` endpoint + `else` in checkout |
| Cart cleared before order confirmed | `clear()` called before API response | Moved `clear()` after successful order submission |
| No server-side price verification (COD) | Client sends total/unitPrice unchecked | Server recalculates prices from DB + validates coupon |
| Google OAuth users can't login | `emailVerified` not set on OAuth signup | Set `emailVerified: true` for Google OAuth users |
| No rate limiting on auth endpoints | Login/register/forgot open to brute-force | Added `checkRateLimit` on login (10/min), register (5/hr), forgot (3/min) — login and forgot were 15 min until 2026-10; shortened at the owner's request, the 429 states the seconds left |
| No CSRF protection | `sameSite: 'none'` with no Origin check | Added `middleware.ts` validating Origin header on mutations |
| Admin shipping rates not reflected | Checkout used hardcoded `getShipping()` | Checkout now fetches rates from `/api/shipping-rates` (DB) |
| Selected model wrong in invoice | Off-by-one + missing display | Fixed index (+1) in admin, added model to invoice + email |
| Admin can't change order status | Arabic statuses sent but API validates English | Admin page now uses English values with Arabic display labels |
| SSR XSS via product descriptions | `sanitizeHtml()` returned raw HTML on server | Added regex-based server-side sanitization fallback |
| Book share links unlimited uses | `usedCount` tracked but never enforced | Added max 5 uses per share link |
| Admin books/series body spread | `data: { ...body }` allows any field | Whitelisted allowed fields for Prisma update |
| PayPal N+1 product queries | Each item triggered individual DB query | Batch-fetch all products in single query |
| Book price EGP→USD inconsistent | Used `* 0.10` (1:10) instead of `/ 50` (1:50) | Fixed to consistent `/ 50` rate |
| `isEn` undefined in book buy pages | `useLang()` imported but never called | Added `const { lang } = useLang(); const isEn = lang === 'en';` |
| `prisma.catalogLead` crashes on deploy | `CatalogLead` model added to route but never in `schema.prisma` | Schema-first rule: model + route in same commit; then `npx prisma db push` |
| Catalog shows stale prices after admin update | `revalidate=300` ISR cache on `/catalog/page.tsx` | Changed to `export const dynamic = 'force-dynamic'` |
| TypeScript build error: `PriceResult` not assignable to `number` | `getProductPrice()` returns `{ price, currency, ... }` object, not a number | Use `.price` for math; spread result + override `price` for `formatPrice` |
| `variantStocks` doesn't exist on `MergedProduct` | Field missing from `Product` interface in `src/types/index.ts` | Added `variantStocks?: Record<string, number> \| null \| undefined` |
| Admin catalog-leads page always empty | `/api/admin/catalog-leads/route.ts` didn't exist | Created route with GET (paginated list) + PATCH (update status/orderId) |
| Invoice PDF: logo missing (empty box) | `wkhtmltopdf` blocks external HTTPS image requests — `<img src="https://...webp">` never loads | Read logo from `public/ml-logo-new.png` at generation time, embed as `data:image/png;base64,...` in HTML |
| Invoice PDF: no background colors (white boxes instead of dark header/footer) | `wkhtmltopdf` requires `-webkit-print-color-adjust: exact` + `print-color-adjust: exact` in CSS and `--background` CLI flag | Added both to `src/lib/invoice-pdf.ts` |
| Invoice PDF: CSS gradients not rendering | `wkhtmltopdf`'s WebKit engine renders `linear-gradient` inconsistently | Replaced gradients with solid `#1a1a2e` — reliable across all renderers |
| Production batch exclusion shows "18" not "409" in Zakat | Engine correctly excludes only what's in stock (18 units), but UI had no explanation | Added `excludedItems[]` to `ZakatComputation` interface; UI now shows batch total vs. effective exclusion with warning |
| Production batch: `isOpeningBalance` missing from API response | Field existed in schema but wasn't returned by `GET /api/admin/production/batches` | Added `isOpeningBalance: b.isOpeningBalance` to response map |
| Ameen chat & Facebook bot show EGP prices to Saudi/UAE customers | `buildAssistantContext()` always formatted prices in EGP; AI had no currency directive | Added `buildLocalPriceBlock(rawProducts, countryCode)` injected at TOP of system prompt with strict "⚠️ يُحظر ذكر ج.م" directive; client sends `countryCode` from `RegionalPricingContext` |
| `AmeenProductCard` shows price in EGP regardless of country | Hardcoded `{product.price} ج.م` | Use `useRegionalPricing().getProductPrice()` + `formatPrice()` |
| `RelatedProducts` section shows EGP for all users | Server component hardcoded `p.price` + "ج.م" | Extracted `RelatedProductPrice` client component using `useRegionalPricing()` |
| Facebook bot country detection | No country detection — bot always assumed Egypt | Added `fetchUserCountryCode(psid)` that fetches locale from FB Graph API (`ar_SA` → `SA`), cached in Setting table per-PSID |
| `StockMovement.create` missing required fields | Code written from memory without reading schema — `stockBefore` + `stockAfter` are non-nullable in DB | **Rule: always read schema for any existing model before writing a `.create()` call** |
| `logActionSafe` template literal fails TypeScript | `return.${action}` produces `string`, not the strict `AuditAction` union — new action keys not added to `AUDIT_ACTIONS` | **Rule: every new `logActionSafe` call needs its action key added to `AUDIT_ACTIONS` in `src/lib/audit-log.ts` first** |
| `Coupon.create` wrong fields | Used `type`, `value`, `maxUses`, `usedCount` — none exist; actual field is `discount` | **Rule: read `prisma/schema.prisma` for the exact model before calling `.create()` on any existing model** |
| Community membership reverts to grey on desktop refresh | `account/page.tsx` has its OWN copy of membership logic separate from `MembershipDashboard` — `communityAcknowledged` was hardcoded `useState(false)`, no localStorage read, no `tier` field in state, "اكتفِ" button didn't call API or save localStorage | Added `tier` to state type; init `communityAcknowledged` lazily from localStorage; after fetch set it from `d.membership?.tier === 'community'`; "اكتفِ" now calls `/api/membership/community-choice` + saves localStorage; card condition checks `membership.tier === 'community'` first |
| `membership/page.tsx` passes membership prop without `tier` field | Server component constructed the prop object manually and omitted `tier` → `isCommunityTier` always `undefined` in `MembershipDashboard` | Always include ALL DB fields when constructing props from Prisma result — never cherry-pick only the fields you remember |
| Admin activating a community member shows "نشط + مجتمعية" contradiction | Admin PATCH only updated `status`, not `tier` — community-tier member manually set to ACTIVE remained `tier='community'` | Admin PATCH to ACTIVE now also sets `tier='leader'`; admin badge shows "رائدة" (gold) for leader tier and "مجتمعية" (green) for community tier |
| "ليس عندي امكانية تعديل اي منشور" | `PUT /api/tareeq/[id]` existed but NO UI called it from the feed (the ⋯ sheet offered only delete while its tooltip promised "تعديل أو حذف"); the only editor was a grey link on the post page, gated to **1 hour** | ⋯ sheet now has "تعديل المنشور" → `/tareeq/[id]?edit=1` opens the editor; window is **24h for authors, unlimited for admins**; the PUT route also accepts `category` (no UI for it yet). The PUT minimum-content rule mirrors create: media posts and shares may have an empty caption. **Rule: the window lives in TWO places that must match — the PUT route and `TareeqPostClient.tsx` (`EDIT_WINDOW_MS`)** |
| Video posts had no title, no default cover, no way to pick a cover frame | Composer never had a `title` field although model/route/card supported it; `videoThumb` (first-frame data URL) was preview-only and never uploaded, so `thumbnailUrl` was null unless the author uploaded an image | Title input in the composer; first frame auto-uploaded as the default cover (`autoThumbUrl`, sent as `thumbnailUrl` when no custom cover); "اختر غلافاً من الفيديو" strip of 6 frames captured from the local file. `TareeqVideo` now draws a large centred play button + duration badge until playback starts |
| Video post shared to WhatsApp shows no thumbnail; on Facebook shows the text card instead of the video cover | `generateMetadata` in `src/app/tareeq/[id]/page.tsx` selected only `imageUrl` — never `thumbnailUrl`/`videoUrl` — so every video post fell through to the generated satori PNG; WhatsApp's scraper gives up on a slow/large PNG, Facebook rendered a paragraph. Titles were also `slice(0, 60)` mid-word («...تف») | og:image = the post's media: `imageUrl`, else the video's `thumbnailUrl` (absolute URL, no fake 1200×630 declaration), `og:type` `video.other` for videos. Text-only posts keep the generated card. Titles/descriptions cut at a word boundary (`cutAtWord`) in both the metadata and the card. **Rule: any new media field a post can carry must be added to that `select` or shares silently degrade to the text card** |
| **Dual membership implementation rule** | The project has TWO places that render membership UI: `src/app/membership/MembershipDashboard.tsx` (full page) and `src/app/account/page.tsx` (tab inside account). Any logic change to one MUST be mirrored in the other. Fields added to the membership state type in one must be added to the other. | Check BOTH files whenever touching membership logic |
- **«أرقام مسلم ليدر» — `/numbers`** (footer link), public, counts only (no money, no names).
  `src/lib/site-stats.ts` computes everything, cached 20 s; `/api/stats` serves it and the page
  re-polls every 30 s while visible. **Visits are counted by the site itself from 2026-12-14**:
  `VisitBeacon` (root layout, skips /admin) posts to `/api/stats/hit` on every page view and
  every 60 s as a heartbeat; one `SiteVisitDay` row per Cairo day (views + visitors, a visitor
  being a browser first seen that day — localStorage `ml-visit-day`). «على الموقع الآن» is
  heartbeats in the last 150 s, held in the PM2 process's memory — a restart zeroes it for a
  minute. Buyers exclude cancelled/payment_failed/returned/refunded orders; accounts exclude
  the phone-import rows (`NOT_SYNTHETIC_WHERE`). Countries merge User.country, shipping
  address and BookAccessLog by taking the MAX per country, never the sum. Needs `prisma db push`.
