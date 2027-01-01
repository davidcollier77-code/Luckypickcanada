import '../../themes/default/homepage.css';
import '../../themes/default/map.css';
import { Suspense } from 'react';
import { MapErrorBoundary } from '../components/map-error-boundary';
import { getLuckyStoryMap } from '../lucky-stories';
import LuckyMapOfCanada from '../lucky-map-of-canada/lucky-map-of-canada';
import SkyBackdrop from '../components/SkyBackdrop';
import { DEFAULT_MAP_THEME } from '../../themes/default/map-theme';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Lucky Community Stories | LuckyPickCanada.ca',
  description: 'Explore Lucky Community Stories to read community tales of luck and everyday magic from across the country.',
  alternates: { canonical: '/map' },
  openGraph: {
    title: 'Lucky Community Stories | LuckyPickCanada.ca',
    description: 'Explore Lucky Community Stories to read community tales of luck and everyday magic from across the country.',
    url: '/map',
    images: [{ url: '/luckypickcanada-share-1200x630.jpg', width: 1200, height: 630, alt: 'Lucky Pick Canada' }],
  },
  twitter: {
    title: 'Lucky Community Stories | LuckyPickCanada.ca',
    description: 'Explore Lucky Community Stories to read community tales of luck and everyday magic from across the country.',
    images: ['/luckypickcanada-share-1200x630.jpg'],
  },
};

function MapStaticShell() {
  const { pageStyle, cardStyle } = DEFAULT_MAP_THEME;

  return (
    <div className="lucky-map-shell" style={pageStyle}>
      <SkyBackdrop />
      <div style={{ position: 'relative', maxWidth: 1180, margin: '0 auto' }}>
        <nav aria-label="Lucky Community Stories navigation" style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <a href="/" className="home-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', color: '#fff7d6', textDecoration: 'none', fontWeight: 950, padding: '0.55rem 0.8rem', borderRadius: 999, border: '1px solid rgba(255,235,160,0.26)', background: 'rgba(1, 4, 3, 0.54)' }}>
            <picture style={{ display: 'contents' }}>
              <source type="image/avif" srcSet="/map-logo-small.avif" />
              <source type="image/webp" srcSet="/map-logo-small.webp" />
              <img src="/map-logo-small.png" alt="LuckyPickCanada logo with maple leaf" width={40} height={40} sizes="40px" style={{ height: 40, width: 'auto', objectFit: 'contain' }} />
            </picture>
            Back to Home Page
          </a>
        </nav>
        <header className="premium-surface" style={{ ...cardStyle, padding: 'clamp(1.35rem, 4vw, 3rem)', position: 'relative', overflow: 'hidden' }}>
          <p style={{ margin: 0, textTransform: 'uppercase', letterSpacing: 2, color: '#facc15', fontWeight: 900 }}>Lucky Community Stories</p>
          <h1 style={{ maxWidth: 900, margin: '0.45rem 0', fontSize: 'clamp(2.5rem, 8vw, 5.4rem)', lineHeight: 0.95, letterSpacing: '-0.06em', textShadow: '0 0 28px rgba(250,204,21,0.22)' }}>
            Where Luck Has Been Found Across Canada <span className="clover-3d">🍀</span>
          </h1>
          <div className="map-community-intro">
            <p>Luck means something different to everyone. It might be a funny coincidence, an unexpected helping hand, a life-changing moment, a second chance, or simply being lucky to be here. Every story, big or small, has a place in our community.</p>
            <p>The starter stories are imagined examples to give the map something to explore. As people across Canada share their own lucky moments, their stories will join the collection too.</p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.35rem' }}>
            <a href="#lucky-story-map" className="story-link gold-3d-btn" style={{ textDecoration: 'none', fontWeight: 900, padding: '0.85rem 1.4rem', borderRadius: 999 }}>
              <span className="clover-3d gold-cta-emoji" aria-hidden="true">🍀</span> View Lucky Community Stories
            </a>
          </div>
        </header>
      </div>
    </div>
  );
}

async function MapFetcher() {
  const mapData = await getLuckyStoryMap();
  return <LuckyMapOfCanada mapData={mapData} />;
}

export default function LuckyMapPage() {
  return (
    <MapErrorBoundary>
      <Suspense fallback={<MapStaticShell />}>
        <MapFetcher />
      </Suspense>
    </MapErrorBoundary>
  );
}
