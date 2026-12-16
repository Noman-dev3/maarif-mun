// The export and the CMS seed share one fallback to prevent conflicting eligibility rules.
import seed from "@/supabase/seed-content.json";

export type ScheduleItem = { time: string; part: string; title: string; note: string; venue: string; dress: string; feature?: boolean };
export type SeatStatus = "available" | "pending" | "taken";
export const statusLabel: Record<SeatStatus, string> = { available: "Open", pending: "On hold", taken: "Taken" };
export const statusNote: Record<SeatStatus, string> = {
  available: "Open for registration",
  pending: "Pending payment — temporarily held",
  taken: "Allocated and paid",
};


export type Seat = { name: string; flag: string; custom?: "pna" | "cc" | "hcc"; state?: string; status?: SeatStatus };
export type Committee = {
  id: string; title: string; delegation: string; language: string;
  guide: string; guideUrl?: string; guidePdf?: string; blurb: string; overview: string; topicA: string; topicB: string; profile: string; seats: Seat[];
};


export const committeeLabel = (c: Committee) => `${c.id} – ${c.title}`;
export const seatStats = (c: Committee) => ({
  // seats without a live status are open
  total: c.seats.length,
  available: c.seats.filter((s) => (s.status ?? "available") === "available").length,
  pending: c.seats.filter((s) => s.status === "pending").length,
  taken: c.seats.filter((s) => s.status === "taken").length,
});


export const defaultContent = { ...seed, committees: seed.committees as Committee[] };
export type SiteContent = typeof defaultContent;
