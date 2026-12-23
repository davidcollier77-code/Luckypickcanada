import Script from 'next/script';
import {
  buildGoogleAnalyticsConfig,
  buildSensitiveUrlGuardScript,
} from './lib/google-analytics';
import IntentPrefetchLink from '../components/IntentPrefetchLink';
import { inter, manrope, playfair, cinzel } from './fonts';
import JsonLd from './components/JsonLd';
import ResourceReadiness from '../components/ResourceReadiness';
import LuckyMeterEntryTransition from '../components/LuckyMeterEntryTransition';

import '../themes/default/index.css';
import './globals.css';



const siteUrl = 'https://luckypickcanada.ca';
const socialImage = '/luckypickcanada-home-1200x630.jpg';
const socialImageAlt =
  'Lucky Pick Canada homepage: the golden maple leaf and four-leaf clover emblem over a Milky Way sky';
const siteDescription =
  'Discover Lucky Pick Canada! Explore daily lucky picks, collectible cards, playful fortune readings and our interactive Community Map. Discover stories shared by people across Canada, share your own lucky story, and explore the experiences of our growing Canadian community. A fun, interactive entertainment experience — no real lottery affiliation or prizes.';

export const metadata = {
  title: 'Lucky Pick Canada | Daily Lucky Picks, Cards & Stories',
  description: siteDescription,
  keywords: ['luckypickcanada', 'lucky community stories', 'luck generator', 'lucky reveals', 'fun number picks', 'canada luck', 'lucky card', 'story map', 'canadian luck'],
  metadataBase: new URL('https://luckypickcanada.ca'),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Lucky Pick Canada | Daily Lucky Picks, Cards & Stories',
    description: siteDescription,
    url: 'https://luckypickcanada.ca',
    locale: 'en_CA',
    type: 'website',
    images: [{ url: socialImage, width: 1200, height: 630, alt: socialImageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Lucky Pick Canada | Daily Lucky Picks, Cards & Stories',
    description: siteDescription,
    images: [{ url: socialImage, alt: socialImageAlt }],
  },
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

/**
 * Renders the root HTML document with shared styles, background, and footer.
 *
 * @param {Object} props - The root layout props.
 * @param {import('react').ReactNode} props.children - The active route's content.
 * @returns {import('react').ReactElement} The document wrapping the route content.
 */
export default function RootLayout({ children }) {
  const googleAnalytics = buildGoogleAnalyticsConfig(
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
  );
  const sensitiveUrlGuardScript = buildSensitiveUrlGuardScript();
  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Lucky Pick Canada',
    url: 'https://luckypickcanada.ca',
    description: siteDescription,
  };

  return (
    <html lang="en-CA" className={`m-0 p-0 ${inter.variable} ${manrope.variable} ${playfair.variable} ${cinzel.variable}`}>
      <head>
        {/* Removes sensitive checkout identifiers and recipient email addresses
            from the address bar before hydration and analytics load, so they
            cannot reach GA4 page locations or referrers. */}
        <script
          id="sensitive-url-guard"
          dangerouslySetInnerHTML={{ __html: sensitiveUrlGuardScript }}
        />
        {/* The Turnstile runtime is requested only when a protected field
            approaches the viewport, so no third-party connection is opened
            during the initial load of any route. */}
        <JsonLd data={websiteSchema} />
      </head>
      <body className="m-0 p-0">
        <div className="homepage-background-foundation fixed inset-0 z-0 h-[100dvh] pointer-events-none overflow-hidden bg-slate-950">
        </div>
        <a href="#main-content" className="skip-link">Skip to main content</a>
        {/* Coordinates resource preparation only; renders nothing and owns no
            artwork, copy, layout, audio playback or animation. */}
        <ResourceReadiness />
        {/* The one Lucky Meter entry transition. It renders nothing unless the
            homepage press started an entry, and it survives the client
            navigation because it sits above the route subtree. */}
        <LuckyMeterEntryTransition />
        <main
          id="main-content"
          tabIndex={-1}
          className="relative z-10 w-full overflow-x-hidden max-w-[100vw] pt-0 mt-0 flex flex-col min-h-screen"
        >
          {googleAnalytics && (
            <>
              {/* GA4 Enhanced Measurement records client-side history navigations.
                  Do not add a manual page-view event here; it would double-count. */}
              <Script
                id="google-analytics-src"
                src={googleAnalytics.scriptSrc}
                strategy="afterInteractive"
              />
              <Script id="google-analytics" strategy="afterInteractive">
                {googleAnalytics.inlineScript}
              </Script>
            </>
          )}
          <div className="flex-grow">
            {children}
          </div>
                    <footer className="w-full py-8 px-4 bg-slate-950/90 backdrop-blur-md border-t border-white/10 text-center text-xs text-white/80 relative z-20">
            <div className="max-w-4xl mx-auto space-y-4 sm:space-y-5 flex flex-col items-center">
              <p>Lucky Pick Canada · Made for fun, optimism, and a little everyday magic.</p>

              <nav aria-label="Footer navigation" className="flex flex-wrap justify-center gap-3 sm:gap-6 text-xs text-white/90 max-w-lg mb-2">
                <IntentPrefetchLink href="/" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">Home</IntentPrefetchLink>
                <IntentPrefetchLink href="/lucky-meter" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">Luck Generator</IntentPrefetchLink>
                <IntentPrefetchLink href="/crystal-ball" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">Crystal Ball</IntentPrefetchLink>
                <IntentPrefetchLink href="/reveal" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">Daily Reveal</IntentPrefetchLink>
                <IntentPrefetchLink href="/map" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">Lucky Community Stories</IntentPrefetchLink>
                <IntentPrefetchLink href="/about" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">About</IntentPrefetchLink>
              </nav>

              <nav className="flex flex-wrap justify-center gap-3 sm:gap-4 text-white/75 text-xs max-w-sm mb-2" aria-label="Social links">
                <a href="https://www.facebook.com/groups/1060808069624999/" target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">Facebook Community</a>
                <a href="https://www.facebook.com/luckypickcanada" target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">Facebook Page</a>
                <a href="https://www.instagram.com/luckypickcanada" target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">Instagram</a>
                <a href="https://www.tiktok.com/@luckypickcanada" target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-1 sm:before:-inset-2 before:content-['']">TikTok</a>
              </nav>

              <div className="w-16 h-px bg-white/10 my-2"></div>
              <nav className="flex flex-wrap justify-center gap-4 text-white/60 text-xs" aria-label="Legal links">
                <IntentPrefetchLink href="/privacy" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-2 before:content-['']">Privacy Policy</IntentPrefetchLink>
                <IntentPrefetchLink href="/terms" className="hover:text-amber-400 transition-colors relative before:absolute before:-inset-2 before:content-['']">Terms of Service</IntentPrefetchLink>
              </nav>

              <p className="text-xs text-white/50 max-w-2xl mx-auto leading-relaxed">
                LuckyPickCanada is a digital entertainment experience created for fun and positive moments. It does not provide lottery or gambling services.
              </p>
              <p className="text-xs text-white/50">&copy; {new Date().getFullYear()} Lucky Pick Canada. All rights reserved.</p>
            </div>
          </footer>
        </main>
      </body>
    </html>
  );
}
