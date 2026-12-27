/** @type {import('next').NextConfig} */
const nextConfig = {
  compress: true,
  poweredByHeader: false,
  generateBuildId: async () => process.env.BUILD_ID || `build-${Date.now()}`,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'moslimleader.com',
        pathname: '/wp-content/uploads/**',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
    ],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
  },
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    // Keep native/ESM packages out of webpack — Node.js loads them at runtime
    // harfbuzzjs: wasm + top-level await, loaded lazily by the share-card routes only.
    serverComponentsExternalPackages: ['pdfjs-dist', '@napi-rs/canvas', 'googleapis', 'harfbuzzjs'],
    optimizePackageImports: [
      'lucide-react',
      '@marsidev/react-turnstile',
    ],
    serverActions: {
      allowedOrigins: ['moslimleader.com', 'www.moslimleader.com', 'localhost:3000'],
    },
  },
  async redirects() {
    return [
      { source: '/auth', destination: '/login', permanent: true },
      { source: '/auth/:path*', destination: '/login/:path*', permanent: true },
      { source: '/terka', destination: '/moro', permanent: true },
      { source: '/terka/:path*', destination: '/moro/:path*', permanent: true },
      // The partnership deck is a real page now, inside the site's header and footer.
      { source: '/strategic-vision.html', destination: '/partnership', permanent: true },
      // زئير's download link, as printed on posters: opens the app on its install sheet. The
      // app drops `?install=1` from the address as soon as it has read it.
      { source: '/zaeer/install', destination: '/zaeer?install=1', permanent: false },
      { source: '/en/zaeer/install', destination: '/en/zaeer?install=1', permanent: false },
    ];
  },
  async rewrites() {
    return [
      { source: '/moro', destination: '/moro/index.html' },
      { source: '/moro/', destination: '/moro/index.html' },
    ];
  },
  async headers() {
    // Security headers applied to all routes
    const securityHeaders = [
      // Prevent clickjacking
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      // Prevent MIME type sniffing
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      // Enable XSS filter in older browsers
      { key: 'X-XSS-Protection', value: '1; mode=block' },
      // Referrer policy
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      // Permissions policy — camera=(self) required for Tareeq video calls.
      // Users are still prompted by the browser before camera activates.
      // microphone=(self) for Tareeq voice calls and Ameen voice chat.
      { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=(), payment=(self "https://www.paypal.com")' },
      // HSTS — force HTTPS for 1 year
      { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
      // CSP
      { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.paypal.com https://www.sandbox.paypal.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https:; font-src 'self' data: https://fonts.gstatic.com; media-src 'self' blob: https:; connect-src 'self' blob: data: https://www.paypal.com https://www.sandbox.paypal.com https://api.paypal.com https://formsubmit.co https://challenges.cloudflare.com https:; frame-src https://www.paypal.com https://www.sandbox.paypal.com https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.youtube.com https://www.facebook.com https://web.facebook.com https://www.tiktok.com https://player.vimeo.com https://aqtardesign.com; worker-src 'self' blob: data:; object-src 'none'; base-uri 'self'" },
    ];

    return [
      // Security headers on all pages
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      // Cache static assets forever (content-hashed filenames)
      {
        source: '/_next/static/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      // Long-lived branding assets that never change between deploys —
      // 1 year immutable so the browser never re-requests them after
      // first load. Keeps the launcher avatar warm across visits and
      // stops the "image flashes on every refresh" perception on slow
      // connections.
      {
        source: '/(amin-profile|logo|library-hero)\\.(png|jpg|jpeg|webp)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      // Cache images for 1 day
      {
        source: '/(.*\\.(?:jpg|jpeg|png|gif|webp|svg|ico))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
      // No cache for HTML pages
      {
        source: '/((?!_next/static|_next/image|api).*)',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate, max-age=0' },
          { key: 'Pragma', value: 'no-cache' },
          { key: 'Expires', value: '0' },
        ],
      },
      // FILES, after the HTML rule — and that order is the whole point. When two rules match
      // and set the same key, the LAST one wins; the HTML rule's pattern matches every path
      // that is not _next/api, which includes every picture and media file in public/. So
      // the «cache images for a day» rule above was silently overwritten with no-store, and
      // every visit re-downloaded every image — measured on /media: 19 thumbnails, 28.6 MB,
      // on every page view. These two rules restore caching for files only; HTML stays
      // uncached (stale Server Action protection, see CLAUDE.md).
      {
        source: '/(.*\\.(?:jpg|jpeg|png|gif|webp|avif|svg|ico))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
      {
        // ألواح: recordings, Mushaf font and logo. The page asks for them with ?v=N and bumps N
        // when a file changes, so a month in the browser cache is safe. After the HTML rule for
        // the same reason as the two rules above.
        source: '/alwah/:path(.+\\.(?:mp3|ttf|webp|png))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
      },
      {
        // The home hero's game clip replays each time its slide comes round.
        source: '/games/:path(.+\\.mp4)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      },
      {
        // AR apps (/hajj, /salat): models, target files, recordings, vendored three.js/MindAR.
        // The pages load engine.js and the assets with ?v=N (AR_V) and bump N on change.
        source: '/ar/:path(.+\\.(?:glb|mind|mp3|js|jpg))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      },
      {
        // Media-library files on disk: written once under a random name, never changed.
        source: '/free-media/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
