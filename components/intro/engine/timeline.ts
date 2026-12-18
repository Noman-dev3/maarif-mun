/**
 * Shared scroll-timeline positions (timeline units). The Engine animates against these and the
 * HTML overlay (captions, chapter rail, title hand-off) reads them, so the two never drift apart.
 */
export const T = {
  impact: 4,
  push: 37.5,
  exit: 41.5,
  end: 44,
};

/** Keep the five editable captions in CMS order after the strike. */
export const CAPTION_WINDOWS: { from: number; to: number; countdown?: boolean }[] = [
  { from: T.impact, to: 9.5 },
  { from: 9.5, to: 15 },
  { from: 15, to: 22, countdown: true },
  { from: 22, to: 27.5 },
  { from: 27.5, to: 33 },
];

export const RAIL = [0, ...CAPTION_WINDOWS.map(({ from }) => from), T.push];
export const NEEDS_SECONDARY = T.impact;
