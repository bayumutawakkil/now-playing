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
      <body className="min-h-screen bg-[#0E0D0C] text-[#F5F1EA] font-sans antialiased selection:bg-[#E8A849]/30 selection:text-[#F5F1EA]">
        {children}
      </body>
    </html>
  );
}
