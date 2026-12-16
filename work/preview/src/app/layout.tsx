import type { Metadata } from 'next';
import { IframeSdkProvider } from '@/components/iframe-sdk-provider';
import './globals.css';

export const metadata: Metadata = {
  title: { default: '社会学访谈智能体', template: '%s | 社会学访谈智能体' },
  description: '从选题、访谈问题、实地记录到调查报告，由 AI 助教陪伴完成的社会学田野调查工作台。',
  keywords: ['社会学访谈', '质性研究', '田野调查', '访谈提纲', 'AI 助教'],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth">
      <body className="antialiased">
        <IframeSdkProvider>{children}</IframeSdkProvider>
      </body>
    </html>
  );
}
