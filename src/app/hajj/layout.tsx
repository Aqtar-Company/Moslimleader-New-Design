import type { Metadata, Viewport } from 'next';
import InstallSheet from '@/components/apps/InstallSheet';

export const viewport: Viewport = { themeColor: '#0f6b3a' };

export const metadata: Metadata = {
  manifest: '/hajj.webmanifest',
  title: 'قصة الحج — بالواقع المعزز',
  description:
    'وجّه كاميرا الهاتف إلى لوحة قصة الحج، فتظهر لك خطوات الحج العشر مجسّمة ومتحركة مع الشرح بالصوت، ثم اختبر نفسك. مرافق للعبة الصلاة وقصة الحج من مسلم ليدر.',
  icons: { icon: [{ url: '/ar/hajj/icon.png', sizes: '192x192', type: 'image/png' }] },
  openGraph: {
    title: 'قصة الحج — بالواقع المعزز',
    description: 'خطوات الحج العشر مجسّمة ومتحركة مع الشرح بالصوت.',
    url: '/hajj',
    type: 'website',
    images: [{ url: '/ar/hajj/icon.png', width: 192, height: 192 }],
  },
};

export default function HajjLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <InstallSheet nameEn="The Hajj Story" name="قصة الحج" icon="/apps/hajj-192.png" color="#0f6b3a" />
    </>
  );
}
