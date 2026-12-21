import type { Metadata, Viewport } from 'next';
import InstallSheet from '@/components/apps/InstallSheet';

export const viewport: Viewport = { themeColor: '#fff8e1' };

export const metadata: Metadata = {
  manifest: '/alwah.webmanifest',
  title: 'ألواح — تعلّم قراءة جزء عمّ',
  description:
    'ألواح جزء عمّ والفاتحة وآية الكرسي: اضغط على الكلمة لتسمعها، وعلى السطر لتسمعه كاملًا، وكرّر حتى تحفظ. مرافق لمنتج ألواح من مسلم ليدر.',
  icons: { icon: [{ url: '/alwah/icon-192.png', sizes: '192x192', type: 'image/png' }] },
  openGraph: {
    title: 'ألواح — تعلّم قراءة جزء عمّ',
    description: 'اضغط على الكلمة لتسمعها، وعلى السطر لتسمعه كاملًا، وكرّر حتى تحفظ.',
    url: '/alwah',
    type: 'website',
    images: [{ url: '/alwah/icon-192.png', width: 192, height: 192 }],
  },
};

export default function AlwahLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <InstallSheet nameEn="Alwah" name="ألواح" icon="/apps/alwah-192.png" color="#138a36" />
    </>
  );
}
