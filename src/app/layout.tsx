import type { Metadata } from 'next';
import '../index.css';
import ErrorBoundary from '../components/ErrorBoundary';
import { LanguageProvider } from '../context/LanguageContext';

export const metadata: Metadata = {
  title: 'Candidate Screener — AI-Powered Recruitment',
  description:
    'Multi-user recruitment app: upload PDF resumes, auto-extract candidate data with AI, and rank candidates per job opening.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="icon"
          href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 56 56'><rect width='56' height='56' fill='%230d060b'/><polygon points='8,4 38,4 48,14 48,52 8,52' fill='%23ffffff'/><polygon points='38,4 38,14 48,14' fill='%23470c35'/><rect x='13' y='19' width='30' height='8' fill='%23ff488b'/><rect x='13' y='32' width='24' height='4' fill='%230d060b'/><rect x='13' y='39' width='16' height='4' fill='%230d060b'/></svg>"
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;500;600;700&family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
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
