export const metadata = {
  referrer: 'no-referrer',
};

/**
 * Keeps Stripe reveal URLs out of the browser referrer sent to the next
 * document, so a later bfcache restoration of that document cannot expose the
 * sensitive reveal URL through `document.referrer`.
 */
export default function RevealIdLayout({ children }) {
  return children;
}
