import type { Metadata, Viewport } from 'next';

/** The installed app opens dark from the first frame — not the shop's yellow. */
export const viewport: Viewport = { themeColor: '#0b0b0f' };

export const metadata: Metadata = {
  title: 'ZAEER زئير — صوتيات مسلم ليدر',
  description: 'قصص وأناشيد وصوتيات مسلم ليدر للأطفال والأسرة — استمع مجاناً، وثبّته تطبيقاً على موبايلك.',
  manifest: '/zaeer.webmanifest',
  icons: {
    icon: [
      { url: '/zaeer/icon-32.png?v=2', sizes: '32x32', type: 'image/png' },
      { url: '/zaeer/icon-192.png?v=2', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/zaeer/apple-touch-icon.png?v=2',
  },
  appleWebApp: { capable: true, title: 'ZAEER زئير', statusBarStyle: 'black-translucent' },
  openGraph: {
    title: 'ZAEER زئير — صوتيات مسلم ليدر',
    description: 'قصص وأناشيد وصوتيات للأطفال والأسرة — مجاناً.',
    url: '/zaeer',
    type: 'website',
    images: [{ url: '/zaeer/icon-512.png?v=2', width: 512, height: 512 }],
  },
};

export default function ZaeerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
