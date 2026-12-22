'use client';

import { useState } from 'react';
import { getCanvas2DContext } from './lib/graphics-capabilities';
import {
  SHARE_ARTWORK_BOX,
  getContainedImageRect,
} from './lib/lucky-card-share-layout';

const SHARE_TEXT = 'I revealed a Lucky Card from LuckyPickCanada.ca.';
// The card share canvas draws the mark at 104px. These variants are the same
// artwork at 232px wide (over 2x the drawn size), so the renderer no longer
// downloads the 1920x4152 original: AVIF first, WebP then PNG fallback.
const LOGO_SOURCES = [
  '/assets/lucky-reveal-logo-232.avif',
  '/assets/lucky-reveal-logo-232.webp',
  '/assets/lucky-reveal-logo-232.png',
];

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

async function loadLogo() {
  for (const src of LOGO_SOURCES) {
    try {
      return await loadImage(src);
    } catch {
      // Try the next format; the text branding covers a total failure.
    }
  }
  return null;
}

function drawRoundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.closePath();
}

function wrapText(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';

  words.forEach((word) => {
    const nextLine = line ? `${line} ${word}` : word;
    if (context.measureText(nextLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = nextLine;
    }
  });

  if (line) lines.push(line);
  return lines;
}

async function createShareImage(card) {
  const width = 1200;
  const height = 1500;
  const padding = 88;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = getCanvas2DContext(canvas);
  if (!context) {
    throw new Error('Unable to create the share image.');
  }

  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, '#102f2b');
  background.addColorStop(0.52, '#0a1723');
  background.addColorStop(1, '#24132e');
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const glowRadius = 600;
  const glow = context.createRadialGradient(
    width * 0.78,
    height * 0.06,
    0,
    width * 0.78,
    height * 0.06,
    glowRadius,
  );
  glow.addColorStop(0, 'rgba(250, 204, 21, 0.34)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  context.fillStyle = glow;
  // Constrain fillRect to the radial gradient's bounding box to reduce overdraw
  context.fillRect(
    width * 0.78 - glowRadius,
    height * 0.06 - glowRadius,
    glowRadius * 2,
    glowRadius * 2,
  );

  context.strokeStyle = 'rgba(255, 235, 160, 0.32)';
  context.lineWidth = 3;
  drawRoundedRect(context, 36, 36, width - 72, height - 72, 48);
  context.stroke();

  context.fillStyle = '#f8d575';
  context.font = '800 34px system-ui, sans-serif';
  context.fillText('LUCKYPICKCANADA.CA', padding, 125);

  context.fillStyle = '#fff6cf';
  context.font = '800 62px Georgia, serif';
  context.fillText('My Lucky Card', padding, 202);

  try {
    const logo = await loadLogo();
    if (logo) context.drawImage(logo, width - padding - 104, 74, 104, 104);
  } catch {
    // The text branding remains visible if the logo cannot be loaded.
  }

  const artworkX = SHARE_ARTWORK_BOX.x;
  const artworkY = SHARE_ARTWORK_BOX.y;
  const artworkWidth = SHARE_ARTWORK_BOX.width;
  const artworkHeight = SHARE_ARTWORK_BOX.height;
  context.save();
  drawRoundedRect(context, artworkX, artworkY, artworkWidth, artworkHeight, 34);
  context.clip();
  const artworkBackground = context.createLinearGradient(
    artworkX,
    artworkY,
    artworkX + artworkWidth,
    artworkY + artworkHeight,
  );
  artworkBackground.addColorStop(0, '#1d6a59');
  artworkBackground.addColorStop(1, '#25152f');
  context.fillStyle = artworkBackground;
  context.fillRect(artworkX, artworkY, artworkWidth, artworkHeight);

  if (card.image) {
    try {
      const artwork = await loadImage(card.image.replace('.avif', '.webp'));
      const placement = getContainedImageRect(
        artwork.naturalWidth || artwork.width,
        artwork.naturalHeight || artwork.height,
      );
      if (placement) {
        context.drawImage(
          artwork,
          placement.x,
          placement.y,
          placement.width,
          placement.height,
        );
      }
      context.fillStyle = 'rgba(4, 12, 18, 0.3)';
      context.fillRect(artworkX, artworkY, artworkWidth, artworkHeight);
    } catch {
      // Use the branded background when an artwork file is unavailable.
    }
  }

  context.restore();
  context.strokeStyle = 'rgba(255, 235, 160, 0.55)';
  context.lineWidth = 3;
  drawRoundedRect(context, artworkX, artworkY, artworkWidth, artworkHeight, 34);
  context.stroke();

  context.fillStyle = '#fff4c8';
  context.font = '800 54px Georgia, serif';
  const titleLines = wrapText(context, card.title, artworkWidth);
  titleLines
    .slice(0, 2)
    .forEach((line, index) =>
      context.fillText(line, padding, 1030 + index * 65),
    );

  context.fillStyle = '#d9f8df';
  context.font = 'italic 38px Georgia, serif';
  const quoteLines = wrapText(
    context,
    `“${card.quote || 'A little Canadian luck for your day.'}”`,
    artworkWidth,
  );
  quoteLines
    .slice(0, 4)
    .forEach((line, index) =>
      context.fillText(line, padding, 1180 + index * 52),
    );

  context.fillStyle = '#f8d575';
  context.font = '700 30px system-ui, sans-serif';
  context.fillText('A little Canadian magic for today', padding, 1410);

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  if (!blob) throw new Error('Unable to create the share image.');

  return new File([blob], 'my-lucky-card.png', { type: 'image/png' });
}

export default function LuckyCardShare({ card }) {
  const [status, setStatus] = useState('');
  const [isSharing, setIsSharing] = useState(false);

  async function shareCard() {
    setIsSharing(true);
    setStatus('');

    try {
      const file = await createShareImage(card);
      const shareData = { title: card.title, text: SHARE_TEXT, files: [file] };

      if (
        navigator.share &&
        (!navigator.canShare || navigator.canShare(shareData))
      ) {
        await navigator.share(shareData);
        setStatus('Your card is ready to share.');
        return;
      }

      const downloadUrl = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = file.name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setStatus(
        'Your card image was downloaded. You can share it from your photos.',
      );
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setStatus('We could not prepare your card image. Please try again.');
      }
    } finally {
      setIsSharing(false);
    }
  }

  return (
    <div className="lucky-card-share">
      <button
        type="button"
        className="mt-2 w-auto min-w-[200px] rounded-full border border-emerald-300/30 bg-gradient-to-r from-emerald-500/80 to-teal-600/80 px-6 py-3 text-sm font-bold tracking-wide text-white shadow-[0_4px_16px_rgba(16,185,129,0.2)] backdrop-blur-md transition-all hover:scale-[1.02] hover:from-emerald-400 hover:to-teal-500 hover:shadow-[0_4px_24px_rgba(16,185,129,0.4)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 active:scale-[0.98]"
        onClick={shareCard}
        disabled={isSharing}
        aria-disabled={isSharing}
      >
        {isSharing ? 'Preparing Your Card…' : 'Share Your Lucky Card'}
      </button>
      {status && (
        <p
          className="mt-3 animate-pulse text-sm font-medium text-emerald-200/90"
          role="status"
        >
          {status}
        </p>
      )}
    </div>
  );
}
