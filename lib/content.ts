/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  MAARIF MUN — 2nd Edition · DEFAULT SITE CONTENT
 *  These defaults seed the CMS (Supabase table `site_content`). After seeding, the live site and the
 *  admin dashboard edit the database copy; this file is only the fallback / starting point.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const conferenceDefault = {
  name: "MAARIF MUN",
  edition: "2nd Edition",
  year: "2027",
  tagline: "Three Days of Diplomacy, Debate & Resolution",
  invitation: "Invitation to Schools, Colleges & Universities",
  dates: "29–31 January 2027",
  datesShort: "29–31 January",
  /** Opening gavel — drives every countdown on the site. */
  opening: "2027-01-29T09:00:00+05:00",
  openingLabel: "29 January 2027 · 09:00 PKT",
  venue: "Hayatabad Campus, Peshawar",
  host: "Pak-Turk Maarif International Schools & Colleges",
  organiser: "International Qualifications Section",
  address: "Pak-Turk Maarif International Schools & Colleges, Hayatabad Campus, Peshawar, Khyber Pakhtunkhwa, Pakistan",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Pak-Turk+Maarif+International+Schools+Hayatabad+Peshawar",
  refPrefix: "MMUN-27-",
};

export type Person = { role: string; name: string; phone: string; wa: string };
export const secretariat: Person[] = [
  { role: "Secretary General", name: "Waleed", phone: "+92 315 9579682", wa: "923159579682" },
  { role: "Director General", name: "Ibrahim Noor", phone: "+92 333 9922542", wa: "923339922542" },
  { role: "President", name: "Hammad Ahmed", phone: "+92 331 8842479", wa: "923318842479" },
];
export const replyTime = "Same day, 9am–9pm";

export const categories = [
  {
    id: "Juniors Category",
    name: "Juniors",
    range: "Grades 7–10",
    big: "7–10",
    programme: "IGCSE / O Levels I & II",
    text: "The entry category for first and second year O Level delegates. A first, well-documented step into formal debate.",
    committees: "UN Women (UNW) · Pakistan National Assembly (PNA)",
    delegation: "Single Delegation · National Portfolio",
  },
  {
    id: "Seniors Category",
    name: "Seniors",
    range: "O Levels III · Grades 11–12 · University",
    big: "11–12",
    programme: "IGCSE / O Levels III, A Levels / HSSC, University 1st Year",
    text: "O Levels III, A Levels / HSSC and University 1st Year delegates share one senior floor.",
    committees: "UN Security Council (UNSC) · Historical Crisis Committee (HCC)",
    delegation: "Dual Delegation · Crisis Cabinet",
  },
];
export const openCategoryNote = "WHO, UNHRC and FIFA are Open Category committees. Delegates from either category may request them, subject to available seats in the country matrix.";

export const experiences = [
  { title: "Committee Debates", when: "All three days", text: "Formal sessions run on all three days, in each committee room." },
  { title: "Delegates' Dinner", when: "Day One", text: "A shared dinner for delegates and advisers on Day One." },
  { title: "Concert", when: "Day Two", text: "An evening programme on the campus grounds." },
  { title: "Awards Ceremony", when: "Day Three", text: "Recognition for the floor closes the conference." },
];

export const disciplines = [
  { title: "Structured debate", text: "Moderated and unmoderated sessions under formal rules of procedure." },
  { title: "Written resolutions", text: "Drafting, merging and presenting a committee answer." },
  { title: "Negotiation", text: "Caucus, coalition building and a final recorded vote." },
  { title: "Research", text: "Study guides, position papers and evidence in debate." },
];

export const adviserSteps = [
  { title: "Request the Liaison Pack", text: "Message the Secretariat on WhatsApp with your institution name and expected delegation size." },
  { title: "Submit the Delegation Roster", text: "Return the roster with each delegate's name, class or year, and preferred committee." },
  { title: "Confirm Allocation via Payment", text: "The Secretariat confirms category placement and sends payment details. Seats are held only after payment." },
  { title: "Receive the Country Matrix", text: "Your delegates receive their confirmed country or portfolio, with the study guide for each committee." },
];

export const registrationSteps = [
  { title: "Submit the form", text: "Choose your committee and an open country. The seat is held while you pay." },
  { title: "Pay and upload the receipt", text: "The payment page shows the QR code and account details. Upload a screenshot of your payment." },
  { title: "Secretariat verifies", text: "Your country or portfolio is confirmed once payment is verified." },
  { title: "Confirmation email", text: "You receive an email confirming your seat, followed by the study guide." },
];
export const allocationPolicy = "Seats are first come, first served. A country or portfolio is held only after the Secretariat confirms payment. Until then, the seat stays open to other delegates.";

export type ScheduleItem = { time: string; part: string; title: string; note: string; venue: string; dress: string; feature?: boolean };
export const schedule: { label: string; date: string; items: ScheduleItem[] }[] = [
  {
    label: "Day One", date: "29 January",
    items: [
      { time: "08:30", part: "Morning", title: "Registration & Arrival", note: "Badge collection, delegate packs and seating.", venue: "Main Auditorium", dress: "Smart Casual" },
      { time: "10:00", part: "Morning", title: "Opening Ceremony", note: "Welcome address by the Secretariat and the host institution.", venue: "Main Auditorium", dress: "Western Business Attire" },
      { time: "11:30", part: "Morning", title: "Committee Session I", note: "Roll call, agenda setting and opening speeches.", venue: "Committee Rooms", dress: "Western Business Attire" },
      { time: "19:00", part: "Evening", title: "Delegates' Dinner", note: "A shared dinner for delegates and faculty advisers.", venue: "Hayatabad Campus Grounds", dress: "Traditional / Formal", feature: true },
    ],
  },
  {
    label: "Day Two", date: "30 January",
    items: [
      { time: "09:00", part: "Morning", title: "Committee Session II", note: "Moderated debate and the first working papers.", venue: "Committee Rooms", dress: "Western Business Attire" },
      { time: "13:30", part: "Afternoon", title: "Committee Session III & Resolution Drafting", note: "Draft resolutions, merging and bloc formation.", venue: "Committee Rooms", dress: "Western Business Attire" },
      { time: "17:00", part: "Afternoon", title: "Adviser Briefing", note: "Faculty advisers meet the Secretariat on the next day.", venue: "Conference Hall", dress: "Western Business Attire" },
      { time: "20:00", part: "Evening", title: "Concert", note: "An evening programme on the campus grounds.", venue: "Hayatabad Campus Grounds", dress: "Smart Casual", feature: true },
    ],
  },
  {
    label: "Day Three", date: "31 January",
    items: [
      { time: "09:30", part: "Morning", title: "Final Committee Sessions & Voting", note: "Amendments, voting procedure and the final resolution.", venue: "Committee Rooms", dress: "Western Business Attire" },
      { time: "13:00", part: "Afternoon", title: "Closing Ceremony", note: "Committee reports and closing remarks.", venue: "Main Auditorium", dress: "Western Business Attire" },
      { time: "16:00", part: "Afternoon", title: "Awards Ceremony", note: "Recognition for the floor, followed by the closing photograph.", venue: "Main Auditorium", dress: "Traditional / Formal", feature: true },
    ],
  },
];
export const scheduleNote = "The same programme applies to Juniors, Seniors and university delegates. Exact timings are confirmed with the final programme.";

/* ───────────────────────────── committees & seat matrix */

export type SeatStatus = "available" | "pending" | "taken";
export const statusLabel: Record<SeatStatus, string> = { available: "Open", pending: "On hold", taken: "Taken" };
export const statusNote: Record<SeatStatus, string> = {
  available: "Open for registration",
  pending: "Pending payment — temporarily held",
  taken: "Allocated and paid",
};

type Row = [name: string, flag: string, custom?: "pna" | "cc" | "hcc", state?: string];
export type Seat = { name: string; flag: string; custom?: "pna" | "cc" | "hcc"; state?: string; status?: SeatStatus };
export type Committee = {
  id: string; title: string; category: string; delegation: string; language: string;
  guide: string; guideUrl?: string; blurb: string; overview: string; topicA: string; topicB: string; profile: string; seats: Seat[];
};

const rows = (_id: string, list: Row[]): Seat[] =>
  list.map(([name, flag, custom, state]) => ({ name, flag, ...(custom ? { custom } : {}), ...(state ? { state } : {}) }));

const TBC_A = "Agenda slot A — to be confirmed by the Secretariat";
const TBC_B = "Agenda slot B — to be confirmed by the Secretariat";

const committeesDefault: Committee[] = [
  {
    id: "UNSC", title: "United Nations Security Council", category: "Seniors Category", delegation: "Dual Delegation", language: "English", guide: "Coming Soon",
    blurb: "Fifteen members, one veto and the primary duty for international peace and security.",
    overview: "The Security Council carries the primary responsibility for international peace and security. Delegates debate mandates, sanctions and peace operations under the charter, and the veto can stop any substantive vote.",
    topicA: TBC_A, topicB: TBC_B,
    profile: "Sharp negotiators who read the charter closely and can hold a position under pressure.",
    seats: rows("UNSC", [["Pakistan", "pk"], ["United States", "us"], ["United Kingdom", "gb"], ["France", "fr"], ["China", "cn"], ["Russia", "ru"], ["Japan", "jp"], ["South Korea", "kr"], ["Switzerland", "ch"], ["Algeria", "dz"], ["Brazil", "br"], ["Ecuador", "ec"], ["Guyana", "gy"], ["Malta", "mt"], ["Sierra Leone", "sl"]]),
  },
  {
    id: "WHO", title: "World Health Organization", category: "Open Category", delegation: "Single Delegation", language: "English", guide: "Coming Soon",
    blurb: "Global health standards, outbreak response and the money that pays for both.",
    overview: "The World Health Organization sets global health standards and coordinates the response to outbreaks. Delegates balance medical evidence, national capacity and funding.",
    topicA: TBC_A, topicB: TBC_B,
    profile: "Delegates who follow health policy and can defend practical, evidence-led measures.",
    seats: rows("WHO", [["Pakistan", "pk"], ["India", "in"], ["United States", "us"], ["United Kingdom", "gb"], ["France", "fr"], ["Germany", "de"], ["China", "cn"], ["Japan", "jp"], ["Brazil", "br"], ["Nigeria", "ng"], ["Egypt", "eg"], ["South Africa", "za"], ["Kenya", "ke"], ["Indonesia", "id"], ["Turkey", "tr"], ["Saudi Arabia", "sa"], ["United Arab Emirates", "ae"], ["Canada", "ca"], ["Australia", "au"], ["Italy", "it"], ["Spain", "es"], ["Mexico", "mx"], ["Argentina", "ar"], ["Bangladesh", "bd"], ["Thailand", "th"], ["Sweden", "se"]]),
  },
  {
    id: "HCC", title: "Historical Crisis Committee", category: "Seniors Category", delegation: "Crisis Cabinet", language: "English", guide: "Coming Soon",
    blurb: "The Congress of Vienna, 1815: twenty cabinets redraw Europe against the clock.",
    overview: "The Historical Crisis Committee replays one fixed moment in history. This edition sits at the Congress of Vienna in 1815, where the great powers rebuild Europe after Napoleon. A crisis staff sends live updates, and each cabinet must act, negotiate and defend every decision under time pressure.",
    topicA: "The Congress of Vienna, 1815 — the settlement of Europe", topicB: "Crisis updates from the cabinet table — issued live",
    profile: "Quick thinkers who stay calm, write fast and can act without a fixed script.",
    seats: rows("HCC", [
      ["Prince Klemens von Metternich", "at", "hcc", "Austrian Empire"], ["Lord Castlereagh", "gb", "hcc", "United Kingdom"], ["Tsar Alexander I", "ru", "hcc", "Russian Empire"],
      ["Prince Karl August von Hardenberg", "de", "hcc", "Kingdom of Prussia"], ["Charles-Maurice de Talleyrand", "fr", "hcc", "Kingdom of France"], ["Reis-ül-Küttab of the Porte", "tr", "hcc", "Ottoman Empire"],
      ["Marquis of Labrador", "es", "hcc", "Kingdom of Spain"], ["Count of Palmela", "pt", "hcc", "Kingdom of Portugal"], ["Count von Löwenhielm", "se", "hcc", "Sweden-Norway"],
      ["Count von Bernstorff", "dk", "hcc", "Kingdom of Denmark"], ["Prince von Wrede", "de", "hcc", "Kingdom of Bavaria"], ["Count von Einsiedel", "de", "hcc", "Kingdom of Saxony"],
      ["Count von Münster", "de", "hcc", "Kingdom of Hanover"], ["Baron von Gagern", "nl", "hcc", "Kingdom of the Netherlands"], ["Count de Saint-Marsan", "it", "hcc", "Kingdom of Sardinia"],
      ["Cardinal Consalvi", "va", "hcc", "Papal States"], ["Duke of Campochiaro", "it", "hcc", "Kingdom of Naples"], ["Federal Envoy of the Diet", "ch", "hcc", "Swiss Confederation"],
      ["Prince Adam Czartoryski", "pl", "hcc", "Congress Poland"], ["John Quincy Adams", "us", "hcc", "United States"],
    ]),
  },
  {
    id: "PNA", title: "Pakistan National Assembly", category: "Juniors Category", delegation: "National Portfolio", language: "English / Urdu (bilingual)", guide: "Coming Soon",
    blurb: "Twenty-five parliamentary portfolios, from the Prime Minister to the back benches.",
    overview: "The National Assembly debates national policy in parliamentary form. Members move bills, raise points of order and answer to the House in a bilingual chamber. Each delegate holds one ministerial or parliamentary portfolio.",
    topicA: TBC_A, topicB: TBC_B,
    profile: "Delegates who want to debate national policy in a familiar political setting.",
    seats: rows("PNA", ([
      "Prime Minister", "Leader of the Opposition", "Minister of Foreign Affairs", "Minister of Finance", "Minister of Defence", "Minister of Interior", "Minister of Education",
      "Minister of National Health Services", "Minister of Commerce", "Minister of Energy", "Minister of Planning and Development", "Minister of Law and Justice",
      "Minister of Information and Broadcasting", "Minister of Religious Affairs", "Minister of Housing and Works", "Minister of Climate Change", "Minister of Information Technology",
      "Minister of Industries and Production", "Minister of Food Security", "Minister of Overseas Pakistanis", "Minister of SAFRON", "Minister of Parliamentary Affairs",
      "Minister of Maritime Affairs", "Speaker of the National Assembly", "Deputy Speaker of the National Assembly",
    ] as const).map((n): Row => [n, "pk", "pna"])),
  },
  {
    id: "UNHRC", title: "United Nations Human Rights Council", category: "Open Category", delegation: "Single Delegation", language: "English", guide: "Coming Soon",
    blurb: "Country reviews, civil and political rights, and resolutions that must survive a vote.",
    overview: "The Human Rights Council reviews country situations and builds resolutions that protect civil, political and economic rights. Debate is evidence-led and formal.",
    topicA: TBC_A, topicB: TBC_B,
    profile: "Delegates who research well, cite sources and argue with precision.",
    seats: rows("UNHRC", [["Albania", "al"], ["Algeria", "dz"], ["Argentina", "ar"], ["Bangladesh", "bd"], ["Belgium", "be"], ["Benin", "bj"], ["Brazil", "br"], ["Bulgaria", "bg"], ["Burundi", "bi"], ["Chile", "cl"], ["China", "cn"], ["Colombia", "co"], ["Costa Rica", "cr"], ["Côte d'Ivoire", "ci"], ["Cuba", "cu"], ["Dominican Republic", "do"], ["Eritrea", "er"], ["Finland", "fi"], ["France", "fr"], ["Gambia", "gm"], ["Georgia", "ge"], ["Germany", "de"], ["Ghana", "gh"], ["India", "in"], ["Indonesia", "id"], ["Japan", "jp"]]),
  },
  {
    id: "UNW", title: "UN Women", category: "Juniors Category", delegation: "Single Delegation", language: "English", guide: "Coming Soon",
    blurb: "Gender equality, education, work and safety, written into practical recommendations.",
    overview: "UN Women sets global standards on gender equality and the empowerment of women. Delegates draft practical recommendations on education, work and safety.",
    topicA: TBC_A, topicB: TBC_B,
    profile: "Delegates new to formal debate who want a clear, well-documented agenda.",
    seats: rows("UNW", [["Bangladesh", "bd"], ["Belgium", "be"], ["Brazil", "br"], ["Canada", "ca"], ["China", "cn"], ["Colombia", "co"], ["Egypt", "eg"], ["Ethiopia", "et"], ["France", "fr"], ["Germany", "de"], ["Ghana", "gh"], ["India", "in"], ["Indonesia", "id"], ["Japan", "jp"], ["Kenya", "ke"], ["Mexico", "mx"], ["Morocco", "ma"], ["Nigeria", "ng"], ["Norway", "no"], ["Pakistan", "pk"], ["Philippines", "ph"], ["Rwanda", "rw"], ["Senegal", "sn"], ["South Africa", "za"], ["Sweden", "se"], ["Turkey", "tr"]]),
  },
  {
    id: "FIFA", title: "Fédération Internationale de Football Association", category: "Open Category", delegation: "Single Delegation", language: "English", guide: "Coming Soon",
    blurb: "Twenty-six football nations debate competition rules, member eligibility and hosting.",
    overview: "The FIFA Congress governs world football. Delegates debate competition rules, member eligibility and the hosting of major tournaments, with the global game as the first interest.",
    topicA: TBC_A, topicB: TBC_B,
    profile: "Delegates who know the game and can argue governance, finance and fair play.",
    seats: rows("FIFA", [["Pakistan", "pk"], ["Argentina", "ar"], ["Brazil", "br"], ["France", "fr"], ["Germany", "de"], ["Spain", "es"], ["England", "gb-eng"], ["Portugal", "pt"], ["Morocco", "ma"], ["Japan", "jp"], ["Saudi Arabia", "sa"], ["Turkey", "tr"], ["Italy", "it"], ["Netherlands", "nl"], ["Belgium", "be"], ["Croatia", "hr"], ["Uruguay", "uy"], ["Mexico", "mx"], ["United States", "us"], ["Canada", "ca"], ["Australia", "au"], ["South Korea", "kr"], ["Senegal", "sn"], ["Nigeria", "ng"], ["Egypt", "eg"], ["Iran", "ir"]]),
  },
];

export const committeeLabel = (c: Committee) => `${c.id} – ${c.title}`;
export const seatStats = (c: Committee) => ({
  // seats without a live status are open
  total: c.seats.length,
  available: c.seats.filter((s) => (s.status ?? "available") === "available").length,
  pending: c.seats.filter((s) => s.status === "pending").length,
  taken: c.seats.filter((s) => s.status === "taken").length,
});

export const faqs: { q: string; a: string }[] = [
  { q: "Who can register?", a: "Juniors (Grades 7–10, IGCSE / O Levels I & II) and Seniors (O Levels III, Grades 11–12, A Levels / HSSC and University 1st Year). WHO, UNHRC and FIFA are open to both categories." },
  { q: "When is my country or portfolio confirmed?", a: "Seats are first come, first served. A country or portfolio is held only after the Secretariat confirms payment. Until then, the seat stays open to other delegates." },
  { q: "How do I pay?", a: "After you submit the form, a payment page shows the QR code and account details, and the same link is emailed to you. Upload your receipt there. Quote your reference ID (MMUN-27-…) in every message." },
  { q: "Can a school or university register a delegation?", a: "Yes. Delegations register exclusively via WhatsApp. Message the Secretariat with your institution name and expected delegation size to request the liaison pack." },
  { q: "Where are the study guides?", a: "Study guides are marked “Coming Soon” on each committee and will be shared with every confirmed delegate." },
];

/* ───────────────────────────── everything the CMS can edit */
export const defaultContent = {
  conference: conferenceDefault,
  theme: { navy: "#0b1e47", teal: "#00897b", gold: "#e2ae46", ink: "#10203d" },
  sections: { overview: true, about: true, eligibility: true, experiences: true, committees: true, schedule: true, advisers: true, register: true, contact: true, faq: true },
  intro: {
    prologue: "Invitation to Schools, Colleges & Universities",
    captions: [
      { kicker: "2nd Edition", title: "MAARIF MUN", line: "29–31 January 2027" },
      { kicker: "The venue", title: "Hayatabad Campus, Peshawar", line: "Hosted by Pak-Turk Maarif International Schools & Colleges" },
      { kicker: "The opening gavel", title: "Three days of diplomacy, debate & resolution", line: "29 January 2027 · 09:00 PKT" },
      { kicker: "Seven committees", title: "UNSC · WHO · HCC · PNA · UNHRC · UN Women · FIFA", line: "Juniors, Seniors and Open Category" },
      { kicker: "Registration open", title: "Take your seat in the Assembly", line: "First come, first served. Seats are held after payment." },
    ],
  },
  texts: {
    overviewTitle: "MAARIF Model United Nations",
    overviewLede: "An academic Model United Nations conference for schools, colleges and universities, organised by the International Qualifications Section at Pak-Turk Maarif International Schools & Colleges, Hayatabad Campus, Peshawar.",
    overviewCta: "Register now",
    overviewCta2: "View the committees",
    countdownNote: "Registration is open for Juniors and Seniors. Seats are confirmed once payment is verified.",
    aboutTitle: "Diplomacy, in session",
    aboutBody: [
      "The conference is hosted by Pak-Turk Maarif International Schools & Colleges at the Hayatabad Campus in Peshawar, and run by the International Qualifications Section.",
      "The Secretariat plans the programme, appoints committee chairs and confirms every seat. Academic standards follow the rules of procedure used at international Model United Nations conferences: formal debate, written resolutions and a recorded vote.",
      "Delegates represent member states, ministries or historical cabinets. Each committee meets in its own room, and all three days take place on one campus.",
    ],
    disciplinesTitle: "Judged across three days",
    eligibilityTitle: "Two categories, one standard",
    eligibilityLede: "Delegates are placed in the category that matches their current class or year of study. Committee assignment follows the category, and the Secretariat confirms the final seat.",
    experiencesTitle: "Four signature experiences",
    committeesTitle: "Seven committees",
    committeesLede: "Seven committees, seven agendas. Choose a committee to read its brief and see which countries and portfolios are still open.",
    scheduleTitle: "Three days, one campus",
    scheduleLede: "Committee sessions, an evening concert, the delegates' dinner and the awards ceremony.",
    advisersTitle: "Bringing a delegation?",
    advisersLede: "Faculty advisers and university coordinators can register a whole delegation in four steps. The liaison pack covers registration, category placement, transport notes and the adviser schedule.",
    advisersCta: "Request the liaison pack",
    registerTitle: "Delegate registration",
    registerLede: "Open to Juniors, Seniors and university delegates. Choose a committee and an open country or portfolio. After submitting, you'll see the payment details and receive them by email.",
    contactTitle: "Speak to the Secretariat",
    contactLede: "Write to the leadership team for registration, delegation and payment questions. Each number opens a direct WhatsApp chat.",
    faqTitle: "Questions",
    faqLede: "Anything else? Message the Secretariat on WhatsApp. Replies the same day, 9am–9pm.",
    footerNote: "Organised by the International Qualifications Section, Pak-Turk Maarif International Schools & Colleges, Hayatabad Campus, Peshawar.",
  },
  secretariat,
  replyTime,
  categories,
  openCategoryNote,
  experiences,
  disciplines,
  adviserSteps,
  registrationSteps,
  allocationPolicy,
  schedule,
  scheduleNote,
  committees: committeesDefault,
  faqs,
};

export type SiteContent = typeof defaultContent;
