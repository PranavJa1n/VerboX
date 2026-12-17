import type { Metadata } from 'next';
import '@fontsource-variable/manrope/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import './globals.css';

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
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen flex flex-col font-sans text-base antialiased selection:bg-terracotta selection:text-white">
        {children}
      </body>
    </html>
  );
}
