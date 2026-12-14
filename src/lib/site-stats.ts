/**
 * «أرقام مسلم ليدر» — the live numbers on /numbers. Server-only (Prisma).
 *
 * Everything here is a COUNT; no money, no names. Three sources:
 *  - Visits: `SiteVisitDay`, written by the page-view beacon (`recordHit`). It starts the day
 *    it was deployed — the page says so, rather than pretending to a history it lacks.
 *  - «متصل الآن»: browsers that sent a heartbeat in the last 2½ minutes, held in this
 *    process's memory (one PM2 fork). A restart empties it for a minute; that is acceptable.
 *  - The database: buyers, accounts, countries, listens.
 *
 * `getSiteStats()` is cached for 20 s, so a page full of readers polling every 30 s costs the
 * database one set of queries per 20 s, not one per reader.
 */
import { prisma } from '@/lib/prisma';
import { NOT_SYNTHETIC_WHERE } from '@/lib/real-email';

const TZ = 'Africa/Cairo';
/** Today in Cairo as YYYY-MM-DD. */
export function cairoDay(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

// ── online now ────────────────────────────────────────────────────────────────
const ONLINE_MS = 150_000;
const online = new Map<string, number>();
function markOnline(sid: string) {
  const now = Date.now();
  online.set(sid, now);
  if (online.size > 5000) for (const [k, t] of online) if (now - t > ONLINE_MS) online.delete(k);
}
function onlineNow(): number {
  const now = Date.now();
  let n = 0;
  for (const [k, t] of online) { if (now - t <= ONLINE_MS) n++; else online.delete(k); }
  return n;
}

/**
 * One beacon. `view`: a page was opened (counts a view, and a visitor when `last` — the day
 * this browser was last counted, as the server told it — is not today). A heartbeat sends
 * `view: false` and only keeps the browser in «متصل الآن». Returns today's day for the
 * browser to remember.
 */
export async function recordHit(opts: { sid: string; view: boolean; last: string | null }): Promise<string> {
  const day = cairoDay();
  if (opts.sid) markOnline(opts.sid);
  if (opts.view) {
    const newVisitor = opts.last !== day ? 1 : 0;
    await prisma.$executeRaw`INSERT INTO \`SiteVisitDay\` (day, views, visitors) VALUES (${day}, 1, ${newVisitor})
      ON DUPLICATE KEY UPDATE views = views + 1, visitors = visitors + ${newVisitor}`;
  }
  return day;
}

export type SiteStats = {
  at: string;
  visits: { online: number; todayViews: number; todayVisitors: number; monthVisitors: number; totalVisitors: number; totalViews: number; since: string | null };
  buyers: { total: number; shopCustomers: number; shopOrders: number; copies: number; digitalReaders: number; digitalOrders: number };
  people: { accounts: number; tareeq: number; newThisMonth: number };
  countries: { count: number; top: { code: string; n: number }[] };
  media: { listens: number; items: number };
};

// Orders that never became a sale.
const NOT_A_SALE = ['cancelled', 'payment_failed', 'returned', 'refunded'];

let cache: { at: number; data: SiteStats } | null = null;
let inflight: Promise<SiteStats> | null = null;

export async function getSiteStats(): Promise<SiteStats> {
  if (cache && Date.now() - cache.at < 20_000) return { ...cache.data, visits: { ...cache.data.visits, online: onlineNow() } };
  if (!inflight) inflight = compute().then(d => { cache = { at: Date.now(), data: d }; return d; }).finally(() => { inflight = null; });
  return inflight;
}

async function compute(): Promise<SiteStats> {
  const today = cairoDay();
  const monthAgo = cairoDay(new Date(Date.now() - 29 * 864e5));
  const monthStart = new Date(Date.now() - 30 * 864e5);
  const big = (v: unknown) => Number(v ?? 0);

  const [
    todayRow, monthAgg, allAgg, first,
    shop, copies, digital, buyersAll,
    accounts, tareeq, newThisMonth,
    userCountries, orderCountries, readerCountries,
    media,
  ] = await Promise.all([
    prisma.siteVisitDay.findUnique({ where: { day: today } }),
    prisma.siteVisitDay.aggregate({ where: { day: { gte: monthAgo } }, _sum: { visitors: true } }),
    prisma.siteVisitDay.aggregate({ _sum: { visitors: true, views: true } }),
    prisma.siteVisitDay.findFirst({ orderBy: { day: 'asc' }, select: { day: true } }),
    prisma.$queryRaw<{ orders: bigint; customers: bigint }[]>`
      SELECT COUNT(*) AS orders, COUNT(DISTINCT userId) AS customers FROM \`Order\`
      WHERE status NOT IN (${NOT_A_SALE[0]}, ${NOT_A_SALE[1]}, ${NOT_A_SALE[2]}, ${NOT_A_SALE[3]})`,
    prisma.$queryRaw<{ n: bigint | null }[]>`
      SELECT SUM(i.quantity) AS n FROM \`OrderItem\` i JOIN \`Order\` o ON o.id = i.orderId
      WHERE o.status NOT IN (${NOT_A_SALE[0]}, ${NOT_A_SALE[1]}, ${NOT_A_SALE[2]}, ${NOT_A_SALE[3]})`,
    prisma.$queryRaw<{ readers: bigint; orders: bigint }[]>`
      SELECT (SELECT COUNT(DISTINCT userId) FROM \`BookAccess\`) AS readers,
             (SELECT COUNT(*) FROM \`BookOrder\` WHERE status = 'paid') AS orders`,
    // Everyone who bought anything: a shop order, or a book (paid, or granted with a purchase).
    prisma.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(*) AS n FROM (
        SELECT userId FROM \`Order\` WHERE status NOT IN (${NOT_A_SALE[0]}, ${NOT_A_SALE[1]}, ${NOT_A_SALE[2]}, ${NOT_A_SALE[3]})
        UNION SELECT userId FROM \`BookOrder\` WHERE status = 'paid'
      ) b`,
    // Accounts people made — not the rows the shop invents for a phone-only order.
    prisma.user.count({ where: NOT_SYNTHETIC_WHERE }),
    prisma.user.count({ where: { tareeqLastSeen: { not: null } } }),
    prisma.user.count({ where: { ...NOT_SYNTHETIC_WHERE, createdAt: { gte: monthStart } } }),
    prisma.$queryRaw<{ c: string; n: bigint }[]>`
      SELECT UPPER(country) AS c, COUNT(*) AS n FROM \`User\` WHERE country IS NOT NULL AND country <> '' GROUP BY UPPER(country)`,
    prisma.$queryRaw<{ c: string | null; n: bigint }[]>`
      SELECT UPPER(JSON_UNQUOTE(JSON_EXTRACT(shippingAddress, '$.country'))) AS c, COUNT(DISTINCT userId) AS n FROM \`Order\`
      WHERE status NOT IN (${NOT_A_SALE[0]}, ${NOT_A_SALE[1]}, ${NOT_A_SALE[2]}, ${NOT_A_SALE[3]}) GROUP BY c`,
    prisma.$queryRaw<{ c: string; n: bigint }[]>`
      SELECT country AS c, COUNT(DISTINCT COALESCE(userId, ipAddress)) AS n FROM \`BookAccessLog\` WHERE country IS NOT NULL AND country <> '' GROUP BY country`,
    prisma.freeMedia.aggregate({ where: { isPublished: true }, _sum: { viewCount: true }, _count: { _all: true } }),
  ]);

  // Countries: User.country and shipping addresses hold ISO codes; the book tracker stores
  // ip-api's English NAME. Names are turned into codes through the platform's own list, so
  // one country is never counted twice under two spellings.
  const nameToCode = englishNameToCode();
  const per = new Map<string, number>();
  const add = (code: string | null | undefined, n: number) => {
    if (!code || !/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'ZZ') return;
    per.set(code, Math.max(per.get(code) ?? 0, n)); // the same people seen by several sources: take the largest, never the sum
  };
  for (const r of userCountries) add(r.c, big(r.n));
  // An Egyptian order often carries no country at all: the shop is in Egypt.
  for (const r of orderCountries) add(r.c ?? 'EG', big(r.n));
  for (const r of readerCountries) add(nameToCode.get(r.c.trim().toLowerCase()) ?? null, big(r.n));
  const top = Array.from(per.entries()).sort((a, b) => b[1] - a[1]).map(([code, n]) => ({ code, n }));

  return {
    at: new Date().toISOString(),
    visits: {
      online: onlineNow(),
      todayViews: todayRow?.views ?? 0,
      todayVisitors: todayRow?.visitors ?? 0,
      monthVisitors: monthAgg._sum.visitors ?? 0,
      totalVisitors: allAgg._sum.visitors ?? 0,
      totalViews: allAgg._sum.views ?? 0,
      since: first?.day ?? null,
    },
    buyers: {
      total: big(buyersAll[0]?.n),
      shopCustomers: big(shop[0]?.customers),
      shopOrders: big(shop[0]?.orders),
      copies: big(copies[0]?.n),
      digitalReaders: big(digital[0]?.readers),
      digitalOrders: big(digital[0]?.orders),
    },
    people: { accounts, tareeq, newThisMonth },
    countries: { count: top.length, top: top.slice(0, 15) },
    media: { listens: media._sum.viewCount ?? 0, items: media._count._all },
  };
}

let names: Map<string, string> | null = null;
function englishNameToCode(): Map<string, string> {
  if (names) return names;
  names = new Map();
  const dn = new Intl.DisplayNames(['en'], { type: 'region' });
  const A = 65;
  for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
    const code = String.fromCharCode(A + i, A + j);
    try {
      const n = dn.of(code);
      if (n && n !== code) names.set(n.toLowerCase(), code);
    } catch { /* not a region */ }
  }
  // ip-api's spellings that differ from the platform's.
  const extra: Record<string, string> = {
    'united states': 'US', 'united kingdom': 'GB', 'russia': 'RU', 'south korea': 'KR', 'czechia': 'CZ',
    'turkey': 'TR', 'türkiye': 'TR', 'palestine': 'PS', 'ivory coast': 'CI', 'the netherlands': 'NL', 'hong kong': 'HK',
  };
  for (const [k, v] of Object.entries(extra)) names.set(k, v);
  return names;
}
