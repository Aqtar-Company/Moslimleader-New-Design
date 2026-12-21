import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'تطبيقات ألعاب مسلم ليدر',
  description:
    'تطبيقات مجانية تعمل من متصفح الهاتف مع ألعاب مسلم ليدر: ألواح لتعلّم قراءة جزء عمّ، وتعلّم الصلاة وقصة الحج بالواقع المعزز.',
  openGraph: { title: 'تطبيقات ألعاب مسلم ليدر', url: '/apps', type: 'website' },
};

export default function AppsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
