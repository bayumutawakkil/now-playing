import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata = {
  title: 'NowPlaying - Active Media & Lifestyle Tracker',
  description:
    'Lacak game, anime, film, dan buku yang sedang kamu nikmati sekarang — tanpa cemas dengan tumpukan backlog.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${fraunces.variable} ${plusJakartaSans.variable}`}>
      <body className="min-h-screen bg-canvas text-text font-sans antialiased selection:bg-accent/30 selection:text-text">
        {children}
      </body>
    </html>
  );
}
