import type { Metadata } from 'next';
import { JetBrains_Mono, Roboto } from 'next/font/google';
import './globals.css';

const sans = Roboto({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-sans',
  display: 'swap',
});
const code = JetBrains_Mono({ subsets: ['latin'], variable: '--font-code', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://verbox.akshatcodes.me'),
  title: 'VerboX — Policy-as-Code Engine for AI Agents',
  description:
    'Behavioral governance and policy engine for AI agents: evaluate, audit and intercept risky or redundant tool executions.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'VerboX — Policy-as-Code Engine for AI Agents',
    description:
      'Behavioral governance and policy engine for AI agents: evaluate, audit and intercept risky or redundant tool executions.',
    url: 'https://verbox.akshatcodes.me',
    siteName: 'VerboX',
    type: 'website',
  },
  verification: {
    google: 'kRwiLCWFO7efOoqt0QZhZr3WlFVT1y7fnAK5tmc6t18',
  },
};

// Runs before first paint so the saved theme never flashes.
const themeScript = `(function () {
  try {
    var saved = localStorage.getItem('verbox-theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) document.documentElement.classList.add('dark');
  } catch (e) {}
})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim();

  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${code.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {gaId && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${gaId}');`,
              }}
            />
          </>
        )}
      </head>
      <body className="min-h-screen flex flex-col font-sans text-base antialiased selection:bg-terracotta selection:text-white">
        {children}
      </body>
    </html>
  );
}
