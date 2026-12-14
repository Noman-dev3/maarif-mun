/**
 * Shared scroll-timeline positions (timeline units). The Engine animates against these and the
 * HTML overlay (captions, chapter rail, title hand-off) reads them, so the two never drift apart.
 * The Earth is on screen from the first frame — scrolling only spins, aligns and dives to Peshawar.
 */
export const T = {
  impact: 34,
  push: 67.5,
  exit: 71.5,
  end: 74,
};

/** Scroll windows for the five captions (their text comes from the CMS: content.intro.captions). */
export const CAPTION_WINDOWS: { from: number; to: number; countdown?: boolean }[] = [
  { from: 2.5, to: 13 },
  { from: 17.5, to: 25.5 },
  { from: 26.5, to: 33.4, countdown: true },
  { from: 40.5, to: 50 },
  { from: 52, to: 61.5 },
];

export const RAIL = [0, 2.5, 17.5, 26.5, 40.5, 52, T.push];

/** When the secondary scene (gavel, flags, book) must be ready. */
export const NEEDS_SECONDARY = 21;
