import type { Metadata } from 'next';
import { Albert_Sans, Inter } from 'next/font/google';
import '../index.css';
import ErrorBoundary from '../components/ErrorBoundary';
import { LanguageProvider } from '../context/LanguageContext';

const albertSans = Albert_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-albert-sans',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Candidate Screener — AI-Powered Recruitment',
  description:
    'Multi-user recruitment app: upload PDF resumes, auto-extract candidate data with AI, and rank candidates per job opening.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${albertSans.variable} ${inter.variable}`}>
      <head>
        <link
          rel="icon"
          href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 56 56'><polygon points='0,0 40,0 56,16 56,56 0,56' fill='%23ffffff'/><polygon points='40,0 56,0 56,16' fill='%23ff488b'/><text x='26' y='36' text-anchor='middle' font-family='sans-serif' font-weight='700' font-size='21' fill='%230d060b'>CS</text></svg>"
        />
      </head>
      <body>
        <ErrorBoundary>
          <LanguageProvider>{children}</LanguageProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
