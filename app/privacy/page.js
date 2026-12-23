import IntentPrefetchLink from '../../components/IntentPrefetchLink';

export const metadata = {
  title: 'Privacy Policy | Lucky Pick Canada',
  description: 'Learn how LuckyPickCanada.ca handles information related to your use of the website and explains its privacy practices.',
  alternates: {
    canonical: '/privacy',
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function PrivacyPolicy() {
  return (
    <div className="legal-page">
      <IntentPrefetchLink href="/" className="legal-back-link">
        ← Back to Home
      </IntentPrefetchLink>
      <h1 className="legal-title">Privacy Policy</h1>
      <p className="legal-meta">Last Updated: December 23, 2026</p>

      <div className="legal-surface">
        <section className="legal-section">
          <h2 className="legal-section-title">Introduction</h2>
          <p>
            Welcome to Lucky Pick Canada (<a href="https://luckypickcanada.ca">https://luckypickcanada.ca</a>). We are committed to protecting your privacy while you use our random generator and luck-themed digital card reveal platform. This Privacy Policy outlines how we handle your information when you visit and use our website.
          </p>
        </section>

        <section className="legal-section">
          <h2 className="legal-section-title">Information Collection</h2>
          <p>
            We believe in keeping things simple and secure. We do not require account creation for the core features of Lucky Pick Canada. We use Google Analytics 4 to understand how visitors use our website, measure engagement and improve our platform. Google Analytics collects information such as the pages you view, your interactions with site features, browser and device information, an approximate location derived from your IP address, and identifiers stored in first-party cookies. We use this information in aggregate to understand how our site is used and make it better for everyone. We do not send names, email addresses or payment details to Google Analytics. We also remove payment identifiers and recipient email addresses from the page URLs and referrers sent to Google Analytics.
          </p>
        </section>

        <section className="legal-section">
          <h2 className="legal-section-title">Premium Features</h2>
          <p>
            If you choose to access higher-tier features, such as the Coast to Coast premium card reveal, any necessary session data is handled securely. We do not store sensitive payment information directly on our servers. All payment processing is managed by secure, third-party payment providers to ensure your transactions are safe.
          </p>
        </section>

        <section className="legal-section">
          <h2 className="legal-section-title">Third-Party Services</h2>
          <p>
            To deliver our website quickly and reliably across Canada, we use standard edge-caching and security services together with Google Analytics 4. These third-party services may collect standard web log information (such as IP addresses and browser types) necessary for providing their technical infrastructure, security and analytics services. Google Analytics uses first-party cookies (such as _ga and _ga_KJ761JL5FD) to distinguish visitors and sessions. Google processes this information on our behalf as described in Google's Privacy Policy (<a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">https://policies.google.com/privacy</a>). You can block or delete cookies in your browser settings.
          </p>
        </section>
      </div>
    </div>
  );
}
