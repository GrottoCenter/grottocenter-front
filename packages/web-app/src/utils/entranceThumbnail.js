const STANDARD_RATIOS = [3 / 4, 1, 4 / 3];
const MIN_VISIBLE_FRACTION = 0.88;

export const getEntranceThumbnailFrame = imageRatio => {
  // With cover, only one axis is trimmed. Keep at least 88% of the image.
  const standardRatio = STANDARD_RATIOS.find(
    ratio =>
      Math.min(ratio / imageRatio, imageRatio / ratio) >= MIN_VISIBLE_FRACTION
  );

  return {
    ratio: standardRatio ?? imageRatio,
    objectFit: standardRatio ? 'cover' : 'contain'
  };
};
