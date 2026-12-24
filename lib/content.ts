// The export and the CMS seed share one fallback to prevent conflicting eligibility rules.
import {passDefaults} from "@/supabase/functions/_shared/passStyle";
import seed from "@/supabase/seed-content.json";

export type ScheduleItem = { time: string; part: string; title: string; note: string; venue: string; dress: string; feature?: boolean };
export type SeatStatus = "available" | "pending" | "taken";
export const statusLabel: Record<SeatStatus, string> = { available: "Open", pending: "On hold", taken: "Taken" };
export const statusNote: Record<SeatStatus, string> = {
  available: "Open for registration",
  pending: "Pending payment — temporarily held",
  taken: "Allocated and paid",
};


export type Seat = { delegationOnly?: boolean; name: string; flag: string; custom?: "pna" | "cc" | "hcc"; state?: string; status?: SeatStatus };
export type Committee = {
  id: string; title: string; delegation: string; language: string;
  guide: string; guideUrl?: string; guidePdf?: string; blurb: string; overview: string; topicA: string; topicB: string; profile: string; seats: Seat[];
};



// Display-only labels; the complete seat name remains the registration identifier.
function pnaSeatParts(seat: string) {
  const separator = seat.indexOf(" — ");
  if (separator < 0) return { person: seat, party: "", role: "" };
  const person = seat.slice(0, separator);
  const details = seat.slice(separator + 3);
  const affiliation = details.match(/\s+\(([^()]+)\)\s*$/);
  return {
    person,
    party: affiliation?.[1] ?? "",
    role: affiliation ? details.slice(0, affiliation.index).trim() : details,
  };
}
export function seatDisplayName(committee: string, seat: string) {
  if (committee !== "PNA") return seat;
  const { party, person } = pnaSeatParts(seat);
  return party ? `${party} – ${person}` : person;
}
export function pnaSeatRole(seat: string) { return pnaSeatParts(seat).role; }
export function compareSeatNames(committee: string, a: string, b: string) {
  if (committee !== "PNA") return 0;
  const x = pnaSeatParts(a), y = pnaSeatParts(b);
  return Number(!x.party) - Number(!y.party) ||
    x.party.localeCompare(y.party, "en") || x.person.localeCompare(y.person, "en");
}

export const committeeLabel = (c: Committee) => `${c.id} – ${c.title}`;
export const individualSeat = (s: Seat) => !s.delegationOnly && (s.status ?? "available") === "available";
export const seatStats = (c: Committee) => ({
  // seats without a live status are open
  total: c.seats.length,
  available: c.seats.filter(individualSeat).length,
  delegationOnly: c.seats.filter(s => s.delegationOnly && (s.status ?? "available") === "available").length,
  pending: c.seats.filter((s) => s.status === "pending").length,
  taken: c.seats.filter((s) => s.status === "taken").length,
});


export function secureUrl(raw:string) {
  try {
    const url=new URL(raw);
    return url.protocol==="https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

export const defaultContent = { ...seed,
  passDesign:passDefaults,
  agendaNotice: "",
  secretariat: seed.secretariat as (typeof seed.secretariat[number] & { email?: string })[],
  sections: {...seed.sections, intro:true, header:true, resources:true, tracking:true, footer:true, floatingWhatsApp:true},
  navigation: {home:"Home", committees:"Committees", schedule:"Schedule", resources:"Resources", contact:"Contact", register:"Register", registerNow:"Register now", menu:"Menu", close:"Close"},
  introControls:{enter:"Enter",skip:"Skip intro"},
  highlights:{aboutTitle:"About Us",aboutIntro:"At Pak-Turk Maarif’s Hayatabad Campus in Peshawar, students from schools, colleges and universities take the floor for three days of debate at our student-led Model United Nations conference.",aboutExperience:"Our student Secretariat and faculty connect committee preparation with the research, debate and practical problem-solving students practise in IGCSE, A Levels and BTEC. In a debate on AI and water, for example, delegates must explain who gets priority during a shortage, defend their choice with evidence and negotiate a plan others can support.",datesLabel:"Dates",duration:"three full days",venueLabel:"Venue",city:"Peshawar",committeeLabel:"Committees", eligibilityLabel:"Eligibility", eligibilityNote:"All committees", opening:"Opening gavel",galleryTitle:"From our last conference"},
  fees:{school:"Maarif delegate",private:"Private delegate",schoolObserver:"Maarif observer",otherObserver:"Other observer", early:"Early bird"},
  programme:{full:"Full programme",all:"All days", profile:"Ideal delegate", openOnly:"Show open seats only", seatNote:"Select an open seat to start registration. Seats are held temporarily after registration and confirmed after payment verification."},
  documents:{title:"Delegate resources",policies:"Conference policies",handbook:"Delegate handbook & judging criteria",empty:"Study guides will appear here when published.",track:"Track my registration",help:"Open the private payment link in your registration email or paste it here. Your reference alone cannot open your record.",view:"View status"},
  institutional:{title:"Delegation",lede:"One Delegation Lead, seven delegates and one payment.",label:"Delegation",help:"Register a private or institutional team of seven.",description:"Each campus may register up to two institutional delegations of seven. Private delegations and individual registrations have no campus quota.",cta:"Go to registration"},
  participation:{prompt:"How would you like to attend?",delegate:"Delegate",delegateHelp:"Choose a committee and represent a country or portfolio.",observer:"Observer",observerHelp:"Watch the debates without taking a committee seat.",observerTitle:"Observer registration",observerLede:"Attend committee debates as an audience member. Observers do not represent a country, speak in debate or vote.",closed:"Online registration is currently closed", feesLink:"Fees & institutional delegations"},
  paymentCopy:{title:"Complete your payment",upload:"Upload your receipt",received:"Receipt received",submit:"Submit receipt",review:"The Secretariat will verify your payment and email your confirmation."},
  contactCopy:{venue:"Venue",map:"Open in Google Maps →",sent:"Message sent",reply:"Reply time"},
  footer:{linksTitle:"Conference",home:"About",registered:"Already registered?",track:"Track your registration",trackNote:"with your private payment link.",credit:"Created by",creator:"Noman",creatorUrl:"https://itsnoman.site"},
   committees: seed.committees as Committee[] };
export type SiteContent = typeof defaultContent;

export function navigationLinks({navigation:n, sections:s, footer:f}:SiteContent,footer=false) {
  return [
    {href:"#about", label:n.home, show:!footer},
    {href:"#about-us", label:footer && f.home && f.home!=="About" ? f.home : "About Us", show:s.about},
    {href:"#committees",label:n.committees,show:s.committees},
    {href:"#schedule",label:n.schedule,show:s.schedule},
    {href:"#eligibility",label:"Fees",show:s.eligibility || s.advisers},
    {href:"/ambassador",label:"Ambassadors",show:s.register},
    {href:"#register",label:n.register,show:footer && s.register},
    {href:"#resources",label:n.resources,show:s.resources},
    {href:"#contact",label:n.contact,show:s.contact}
  ].filter(link=>link.show && link.label);
}
