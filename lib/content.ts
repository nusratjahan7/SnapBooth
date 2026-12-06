import type {
  Feature,
  LocationPin,
  NavLink,
  Step,
  UseCase,
} from "@/types";

export const SITE = {
  name: "SnapBooth",
  tagline: "A browser photo booth for people who can't share a couch.",
  entryHref: "/booths",
  studioHref: "/studio",
} as const;

export const ANNOUNCEMENT = {
  label: "Studio is open",
  text: "Build a frame from your own photos and reuse it in every booth.",
  href: "/studio",
} as const;

export const NAV_LINKS: NavLink[] = [
  { label: "Booths", href: "/booths" },
  { label: "Studio", href: "/studio" },
  { label: "How it works", href: "/how-it-works" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

export const HERO = {
  eyebrow: "The original browser booth for two time zones",
  headline: {
    before: "Same strip, same",
    accent: "moment",
    after: "different cities.",
  },
  body: "Solo, duo, or squad — snap a synchronized strip straight from your browser. No install, no account, and no photo ever leaves your device.",
} as const;

export const FEATURES: Feature[] = [
  {
    id: "browser",
    tone: "pink",
    title: "Ready in your browser",
    body: "No install and no sign-up. Open a link on any phone, tablet, or laptop and the booth is live in seconds.",
  },
  {
    id: "distance",
    tone: "taupe",
    title: "Built for distance",
    body: "Share one room code and one countdown. Every camera fires at the same instant so nobody blinks alone.",
  },
  {
    id: "privacy",
    tone: "maroon",
    title: "Private by design",
    body: "Frames are assembled on your device. Photos never reach our servers and are never used to train models.",
  },
];

export const STEPS: Step[] = [
  {
    id: "choose",
    tone: "pink",
    title: "Pick your booth",
    body: "Solo for one, Duo for two, Squad for up to four. Create a room, send the code, wait for the green light.",
  },
  {
    id: "style",
    tone: "pink",
    title: "Dress the strip",
    body: "Allow camera access, then choose a frame, a filter, and a backdrop that suits the occasion.",
  },
  {
    id: "pose",
    tone: "taupe",
    title: "Beat the countdown",
    body: "The shutter fires in sequence, synced to the second across every screen in the room.",
  },
  {
    id: "save",
    tone: "noir",
    title: "Save your strip",
    body: "Download a high-resolution strip with no watermark and no account, ready to print or post.",
  },
];

export const USE_CASES: UseCase[] = [
  {
    id: "couples",
    tone: "pink",
    title: "Long-distance couples",
    body: "Make a date of it: stack a shared strip, swap a 3D scene, or leave a morning voice note for another time zone.",
  },
  {
    id: "friends",
    tone: "taupe",
    title: "Friends in different cities",
    body: "Four faces, one strip. Keep the group chat fed with something better than screenshots.",
  },
  {
    id: "parties",
    tone: "maroon",
    title: "Parties and celebrations",
    body: "Hand guests a free booth for birthdays and weddings without renting hardware or hiring an attendant.",
  },
  {
    id: "solo",
    tone: "noir",
    title: "Solo keepsakes",
    body: "Try a new look, sketch a mood board, or print a strip for the back of your phone case.",
  },
];

export const LOCATION_PINS: LocationPin[] = [
  {
    id: "porto",
    city: "Porto",
    region: "Portugal",
    position: { x: 47, y: 30 },
    avatar: "short-hair",
  },
  {
    id: "seoul",
    city: "Seoul",
    region: "South Korea",
    position: { x: 86, y: 55 },
    avatar: "waves",
  },
];

export const SECTION_PAGES = [
  {
    slug: "booths",
    title: "Pick the booth that fits the room",
    accent: "booth",
    body: "Solo keeps one camera live. Duo locks two cameras to a single countdown. Squad stretches to four faces with a shared strip. Every booth runs in the browser, keeps photos on your device, and hands you a print-ready download.",
    action: { label: "Back to the landing page", href: "/" },
  },
  {
    slug: "studio",
    title: "Design a frame you will reuse",
    accent: "frame",
    body: "Studio is the frame editor: pick a paper stock, set the margins, drop in a caption, and save the layout for every future strip. Your designs stay in this browser and sync to the booths you run.",
    action: { label: "Back to the landing page", href: "/" },
  },
  {
    slug: "how-it-works",
    title: "Four steps from tab to keepsake",
    accent: "steps",
    body: "Choose a booth, dress the strip, beat the countdown, then save the result. The whole flow runs without an account, and each step is reversible until you download.",
    action: { label: "See the steps", href: "/#how-it-works" },
  },
  {
    slug: "blog",
    title: "Notes from the booth",
    accent: "notes",
    body: "Field notes on lighting a laptop camera, posing four people into one frame, and keeping a long-distance ritual alive. New entries land here as the booths ship.",
    action: { label: "Back to the landing page", href: "/" },
  },
  {
    slug: "contact",
    title: "Tell us what to build next",
    accent: "next",
    body: "Bug reports, frame requests, and accessibility notes all reach the same inbox. Write to hello@snapbooth.example and include your browser and the booth you were running.",
    action: { label: "Back to the landing page", href: "/" },
  },
] as const;
