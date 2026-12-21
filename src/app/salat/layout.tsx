import type { Metadata, Viewport } from 'next';

export const viewport: Viewport = { themeColor: '#1d4f91' };

export const metadata: Metadata = {
  title: 'تعلّم الصلاة — بالواقع المعزز',
  description:
    'وجّه كاميرا الهاتف إلى صور لعبة الصلاة أو إلى السجادة، فيظهر لك ولد يصلي أمامك خطوة بخطوة مع الأذكار وتلاوة الفاتحة وقصار السور. مرافق للعبة الصلاة وقصة الحج من مسلم ليدر.',
  icons: { icon: [{ url: '/ar/salat/icon.png', sizes: '192x192', type: 'image/png' }] },
  openGraph: {
    title: 'تعلّم الصلاة — بالواقع المعزز',
    description: 'ولد يصلي أمامك خطوة بخطوة مع الأذكار والتلاوة.',
    url: '/salat',
    type: 'website',
    images: [{ url: '/ar/salat/icon.png', width: 192, height: 192 }],
  },
};

export default function SalatLayout({ children }: { children: React.ReactNode }) {
  return children;
}
