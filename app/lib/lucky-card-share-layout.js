// Geometry for the generated Lucky Card share image. The 11 normalized fronts
// are full-bleed 560x810 portrait cards, so the artwork must be contained in
// the landscape share box instead of cover-cropped through the title, artwork
// and bottom hallmark.
export const SHARE_ARTWORK_BOX = Object.freeze({
  x: 88,
  y: 260,
  width: 1024,
  height: 680,
});

export function getContainedImageRect(
  imageWidth,
  imageHeight,
  box = SHARE_ARTWORK_BOX,
) {
  if (
    !Number.isFinite(imageWidth) ||
    !Number.isFinite(imageHeight) ||
    imageWidth <= 0 ||
    imageHeight <= 0
  ) {
    return null;
  }

  const scale = Math.min(box.width / imageWidth, box.height / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;

  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}
