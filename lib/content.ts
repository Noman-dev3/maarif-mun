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
    name: "Junior Category",
    range: "Ages 12–15",
    big: "12–15",
    programme: "Ages 12–15",
    text: "Juniors can choose WHO, FIFA or UN Women (UNW). They may also apply for a portfolio in PNA.",
    committees: "WHO · FIFA · UNW",
    delegation: "Single Delegation",
  },
  {
    id: "Seniors Category",
    name: "Senior Category",
    range: "Ages 16–22",
    big: "16–22",
    programme: "Ages 16–22",
    text: "Seniors can choose UNSC, UNHRC or the Crisis Committee (CC). They may also apply for a portfolio in PNA.",
    committees: "UNSC · UNHRC · Crisis Committee (CC)",
    delegation: "Single Delegation · Dual Delegation · Crisis Cabinet",
  },
];
export const openCategoryNote = "Pakistan National Assembly (PNA) is the only committee open to both age groups. Delegates aged 12–22 may request an available portfolio.";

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
  { title: "Request the Liaison Pack", text: "Send the Secretariat your institution name, campus and number of delegations (one or two) on WhatsApp." },
  { title: "Submit the Delegation Roster", text: "Send a separate roster for each delegation with each delegate’s name, age and preferred committee." },
  { title: "Confirm Allocation via Payment", text: "The Secretariat confirms category placement and sends payment details. Seats are held only after payment." },
  { title: "Receive the Country Matrix", text: "Your delegates receive their confirmed country or portfolio, with the study guide for each committee." },
];

export const registrationSteps = [
  { title: "Submit the form", text: "Enter your age, then choose an eligible committee and an available country or portfolio." },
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
export const scheduleNote = "Both age groups follow the same schedule. Exact timings are confirmed with the final programme.";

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
    id: "WHO", title: "World Health Organization", category: "Juniors Category", delegation: "Single Delegation", language: "English", guide: "Coming Soon",
    blurb: "Global health standards, outbreak response and the money that pays for both.",
    overview: "The World Health Organization sets global health standards and coordinates the response to outbreaks. Delegates balance medical evidence, national capacity and funding.",
    topicA: TBC_A, topicB: TBC_B,
    profile: "Delegates who follow health policy and can defend practical, evidence-led measures.",
    seats: rows("WHO", [["Pakistan", "pk"], ["India", "in"], ["United States", "us"], ["United Kingdom", "gb"], ["France", "fr"], ["Germany", "de"], ["China", "cn"], ["Japan", "jp"], ["Brazil", "br"], ["Nigeria", "ng"], ["Egypt", "eg"], ["South Africa", "za"], ["Kenya", "ke"], ["Indonesia", "id"], ["Turkey", "tr"], ["Saudi Arabia", "sa"], ["United Arab Emirates", "ae"], ["Canada", "ca"], ["Australia", "au"], ["Italy", "it"], ["Spain", "es"], ["Mexico", "mx"], ["Argentina", "ar"], ["Bangladesh", "bd"], ["Thailand", "th"], ["Sweden", "se"]]),
  },
  {
    id: "CC",
    title: "Crisis Committee",
    category: "Seniors Category",
    delegation: "Crisis Cabinet",
    language: "English",
    guide: "Coming Soon",
    blurb: "Fast-paced diplomacy, unexpected developments and high-stakes decisions in an evolving global crisis.",
    overview: "The Crisis Committee is a dynamic, fast-paced simulation where delegates assume the roles of influential political leaders, diplomats, security officials and international stakeholders. Unlike conventional MUN committees, delegates must respond to unpredictable crisis updates, negotiate alliances, issue directives and make immediate strategic decisions.\n\nThe committee challenges delegates to demonstrate adaptability, critical thinking, leadership, negotiation and decision-making under pressure, where every action can influence the course of the crisis.",
    topicA: "Geopolitics & Global Security - Revealed live",
    topicB: "AI & Technological Threats— Revealed live",
    profile: "Quick thinkers who stay calm, write fast and can act without a fixed script.",
    seats: rows("CC", [
      ["President of the United States","us","cc","United States of America"],
      ["President of Russia","ru","cc","Russian Federation"],
      ["President of China","cn","cc","People's Republic of China"],
      ["Prime Minister of the United Kingdom","gb","cc","United Kingdom"],
      ["President of France","fr","cc","France"],
      ["Chancellor of Germany","de","cc","Germany"],
      ["Prime Minister of Pakistan","pk","cc","Pakistan"],
      ["Prime Minister of Canada","ca","cc","Canada"],
      ["Prime Minister of India","in","cc","India"],
      ["President of Türkiye","tr","cc","Türkiye"],
      ["Crown Prince of Saudi Arabia","sa","cc","Saudi Arabia"],
      ["President of Iran","ir","cc","Iran"],
      ["Prime Minister of Israel","il","cc","Israel"],
      ["President of the State of Palestine","ps","cc","Palestine"],
      ["President of Ukraine","ua","cc","Ukraine"],
      ["Prime Minister of Japan","jp","cc","Japan"],
      ["President of South Africa","za","cc","South Africa"],
      ["President of Brazil","br","cc","Brazil"],
      ["President of Egypt","eg","cc","Egypt"],
      ["President of Nigeria","ng","cc","Nigeria"],
      ["President of the European Commission","eu","cc","European Union"],
      ["UN Secretary-General","un","cc","United Nations"],
      ["NATO Secretary-General","nato","cc","North Atlantic Treaty Organization"],
      ["Managing Director of the IMF","imf","cc","International Monetary Fund"],
      ["Chairperson of the African Union Commission","african-union","cc","African Union"],
      ["Secretary-General of the Arab League","arab-league","cc","League of Arab States"],
      ["OIC Secretary-General","oic","cc","Organisation of Islamic Cooperation"],
      ["Prosecutor of the ICC","icc","cc","International Criminal Court"],
      ["President of the World Bank","wb","cc","World Bank"],
    ]),
  },
  {
    id: "PNA", title: "Pakistan National Assembly", category: "Open Category", delegation: "National Portfolio", language: "English / Urdu (bilingual)", guide: "Coming Soon",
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
    id: "UNHRC", title: "United Nations Human Rights Council", category: "Seniors Category", delegation: "Single Delegation", language: "English", guide: "Coming Soon",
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
    id: "FIFA", title: "Fédération Internationale de Football Association", category: "Juniors Category", delegation: "Single Delegation", language: "English", guide: "Coming Soon",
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
  { q: "Who can register?", a: "Juniors (ages 12–15) can register for WHO, FIFA or UN Women (UNW). Seniors (ages 16–22) can register for UNSC, UNHRC or the Crisis Committee (CC). Both groups can register for the Pakistan National Assembly (PNA)." },
  { q: "When is my country or portfolio confirmed?", a: "Seats are first come, first served. A country or portfolio is held only after the Secretariat confirms payment. Until then, the seat stays open to other delegates." },
  { q: "How do I pay?", a: "After you submit the form, a payment page shows the QR code and account details, and the same link is emailed to you. Upload your receipt there. Quote your reference ID (MMUN-27-…) in every message." },
  { q: "How many delegations can each campus send?", a: "Each campus may send up to two institutional delegations. There is no campus limit on individual or private delegates. Register institutional delegations exclusively through WhatsApp. Individual and private delegates can use the online form." },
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
      { kicker: "Seven committees", title: "UNSC · WHO · CC · PNA · UNHRC · UNW · FIFA", line: "Juniors 12–15 · Seniors 16–22" },
      { kicker: "Registration open", title: "Take your seat in the Assembly", line: "First come, first served. Seats are held after payment." },
    ],
  },
  texts: {
    overviewTitle: "MAARIF Model United Nations",
    overviewLede: "An academic Model United Nations conference for delegates aged 12–22, organised by the International Qualifications Section at Pak-Turk Maarif International Schools & Colleges, Hayatabad Campus, Peshawar.",
    overviewCta: "Register now",
    overviewCta2: "View the committees",
    countdownNote: "Registration is open to delegates aged 12–22. Seats are confirmed once payment is verified.",
    aboutTitle: "Diplomacy, in session",
    aboutBody: [
      "The conference is hosted by Pak-Turk Maarif International Schools & Colleges at the Hayatabad Campus in Peshawar, and run by the International Qualifications Section.",
      "The Secretariat plans the programme, appoints committee chairs and confirms every seat. Academic standards follow the rules of procedure used at international Model United Nations conferences: formal debate, written resolutions and a recorded vote.",
      "Delegates represent member states, ministries or historical cabinets. Each committee meets in its own room, and all three days take place on one campus.",
    ],
    disciplinesTitle: "Judged across three days",
    eligibilityTitle: "Two categories, one standard",
    eligibilityLede: "Your age determines your category. The Secretariat confirms your seat based on your committee preferences, experience and available places.",
    experiencesTitle: "Four signature experiences",
    committeesTitle: "Seven committees",
    committeesLede: "Juniors (12–15) can choose WHO, FIFA or UN Women (UNW). Seniors (16–22) can choose UNSC, UNHRC or the Crisis Committee (CC). PNA is open to both groups.",
    scheduleTitle: "Three days, one campus",
    scheduleLede: "Committee sessions, an evening concert, the delegates' dinner and the awards ceremony.",
    advisersTitle: "Bringing a delegation?",
    advisersLede: "Each campus may send up to two delegations of seven members each. Register delegations exclusively through WhatsApp. Individual and private delegates can register online without a campus quota.",
    advisersCta: "Request the liaison pack",
    registerTitle: "Delegate registration",
    registerLede: "Enter your age to see your committee options. PNA is open to both Juniors (12–15) and Seniors (16–22). After you submit, you’ll see the payment details and receive them by email.",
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
