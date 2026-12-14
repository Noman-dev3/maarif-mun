/**
 * Title page layout, shared by the 3D book (canvas texture) and the HTML title page that replaces it,
 * so the hand-off from 3D to website is pixel-aligned. Units: page width = 1000, height = 1427.
 */
export type TitleLine = {
  text: string;
  font: "display" | "sans" | "italic";
  size: number;
  /** baseline, in page units */
  y: number;
  track?: number;
  tone: "ink" | "bronze" | "soft";
};

export const TITLE_ASPECT = 1.92 / 2.74;

export const TITLE = {
  frames: [
    { inset: 60, width: 2 },
    { inset: 72, width: 0.8 },
  ],
  knot: { cy: 392, size: 236 },
  rule: { y: 815, half: 150 },
  lines: [
    { text: "INVITATION TO SCHOOLS, COLLEGES & UNIVERSITIES", font: "sans", size: 13, y: 172, track: 4, tone: "bronze" },
    { text: "MAARIF MUN", font: "display", size: 104, y: 690, track: 5, tone: "ink" },
    { text: "2ND EDITION", font: "sans", size: 22, y: 760, track: 11, tone: "ink" },
    { text: "Three Days of Diplomacy,", font: "italic", size: 30, y: 895, tone: "soft" },
    { text: "Debate & Resolution", font: "italic", size: 30, y: 937, tone: "soft" },
    { text: "29–31 JANUARY 2027", font: "sans", size: 16, y: 1225, track: 6, tone: "bronze" },
    { text: "HAYATABAD CAMPUS · PESHAWAR", font: "sans", size: 13, y: 1265, track: 4.5, tone: "bronze" },
  ] as TitleLine[],
};

export const TONES = { ink: "#10203d", bronze: "#8a6a44", soft: "#46536b" };
