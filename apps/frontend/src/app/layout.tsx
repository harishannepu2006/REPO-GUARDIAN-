import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { MainLayout } from '@/components/layout/MainLayout';

export const metadata: Metadata = {
  title: 'REPO-GUARDIAN — Autonomous Repository Health Analyzer',
  description: 'Multi-Agent AI SaaS platform that monitors, analyzes, reviews, and improves your GitHub repositories autonomously.',
  keywords: ['repository health', 'code analysis', 'AI', 'security scanning', 'code quality'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-grid min-h-screen">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <MainLayout>
            {children}
          </MainLayout>
        </ThemeProvider>
      </body>
    </html>
  );
}
