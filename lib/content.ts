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
  highlights:{aboutTitle:"About Us",aboutIntro:"Maarif MUN is a student-led Model United Nations conference in Peshawar. The International Qualifications Section at Pak-Turk Maarif International Schools & Colleges, Hayatabad Campus, brings together students from schools, colleges and universities for three days of debate and negotiation.",aboutExperience:"What happens when a country needs more water for its data centres while families struggle to find clean drinking water? At Maarif MUN, delegates take on questions like this from the perspective of a country or an assigned role. They listen to competing views, build alliances and write proposals together.",datesLabel:"Dates",duration:"three full days",venueLabel:"Venue",city:"Peshawar",committeeLabel:"Committees", eligibilityLabel:"Eligibility", eligibilityNote:"All committees", opening:"Opening gavel",galleryTitle:"From our last conference"},
  fees:{school:"Maarif delegate",private:"Private delegate",schoolObserver:"Maarif observer",otherObserver:"Other observer", early:"Early bird"},
  programme:{full:"Full programme",all:"All days", profile:"Ideal delegate", openOnly:"Show open seats only", seatNote:"Select an open seat to start registration. Seats are held temporarily after registration and confirmed after payment verification."},
  documents:{title:"Delegate resources",policies:"Conference policies",handbook:"Delegate handbook & judging criteria",empty:"Study guides will appear here when published.",track:"Track my registration",help:"Open the private payment link in your registration email or paste it here. Your reference alone cannot open your record.",view:"View status"},
  institutional:{title:"Institutional delegation",lede:"One head, seven delegates and one payment.",label:"Institutional Delegation",help:"Register seven students from one campus.",description:"A campus may send two delegations of seven students each. Select Institutional Delegation in the registration form. Individual registrations have no campus quota.",cta:"Go to registration"},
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
    {href:"#resources",label:n.resources,show:s.resources},
    {href:"#register",label:n.register,show:footer && s.register},
    {href:"#contact",label:n.contact,show:s.contact}
  ].filter(link=>link.show && link.label);
}
