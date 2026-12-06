import type {
  FaqItem,
  Feature,
  LocationPin,
  NavLink,
  Step,
  UseCase,
} from "@/types";

export const SITE = {
  name: "SnapBooth",
  tagline: "The online photobooth for moments together.",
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
  eyebrow: "Photobooths that travel at the speed of a link",
  headline: {
    before: "The online photobooth for",
    accent: "moments",
    after: "together.",
  },
  body: "One link, one countdown, every camera in sync. Snap a strip with the people you miss — no app, no account, and nothing ever uploaded.",
  primaryCta: { label: "Enter Photobooth", href: "/booths" },
  secondaryCta: { label: "Explore Styles", href: "/studio" },
} as const;

export const FEATURES: Feature[] = [
  {
    id: "browser",
    tone: "pink",
    title: "Instant in your browser",
    body: "Open a link and the booth is live — no download, no sign-up, no wait. It runs on the phone already in your hand.",
  },
  {
    id: "distance",
    tone: "taupe",
    title: "Built for distance",
    body: "Share a room code and a single countdown fires every camera at once, so the strip lines up across any time zone.",
  },
  {
    id: "privacy",
    tone: "maroon",
    title: "Private by default",
    body: "Strips are stitched together on your device. Photos never touch our servers and are never used to train anything.",
  },
];

export const STEPS: Step[] = [
  {
    id: "choose",
    tone: "pink",
    title: "Choose booth",
    body: "Pick Solo, Duo, or Squad — one person, a pair, or a full group of four. The booth swaps frames to fit the room.",
  },
  {
    id: "style",
    tone: "pink",
    title: "Set up and pick a style",
    body: "Allow the camera, then choose a frame, a filter, and a backdrop. Everyone in the room sees the same look.",
  },
  {
    id: "pose",
    tone: "taupe",
    title: "Pose for the countdown",
    body: "The shutter fires in sync across every screen, four shots in a row, so the whole group lands in the same strip.",
  },
  {
    id: "save",
    tone: "noir",
    title: "Save and print",
    body: "Download a high-resolution strip with no watermark, ready to post, print, or tuck into a journal.",
  },
];

export const USE_CASES: UseCase[] = [
  {
    id: "couples",
    tone: "pink",
    title: "Long-distance couples",
    body: "Turn a weekly call into a ritual: one strip, two cities, saved side by side.",
  },
  {
    id: "friends",
    tone: "taupe",
    title: "Friends in different cities",
    body: "Four faces in one frame instead of another screenshot dump in the group chat.",
  },
  {
    id: "parties",
    tone: "maroon",
    title: "Parties and celebrations",
    body: "Hand every guest a free booth for birthdays and weddings — no rented hardware, no attendant.",
  },
  {
    id: "solo",
    tone: "noir",
    title: "Solo keepsakes",
    body: "Play with a new look or print a strip for the back of your phone case.",
  },
];

export const FAQS: FaqItem[] = [
  {
    id: "account",
    question: "Do I need to create an account?",
    answer:
      "No. The booth opens in your browser and a room code is all you need to invite someone. There is no sign-up and no email required.",
  },
  {
    id: "uploads",
    question: "Are my photos uploaded anywhere?",
    answer:
      "No. Frames are assembled on your device and the strip is generated in the browser, so nothing is sent to a server or stored in the cloud.",
  },
  {
    id: "group",
    question: "How many people can join one booth?",
    answer:
      "Solo, Duo, and Squad booths support one, two, and up to four people per strip. Everyone joins with the same room code and one shared countdown.",
  },
  {
    id: "devices",
    question: "Does it work on my phone?",
    answer:
      "Yes. The booth is built mobile-first and runs on any modern phone, tablet, or laptop with a front-facing camera and a browser.",
  },
  {
    id: "print",
    question: "Can I print my strip?",
    answer:
      "Every download is a high-resolution image with no watermark, sized to print as a classic photo strip or to post straight from your camera roll.",
  },
];

export const LOCATION_PINS: LocationPin[] = [
  {
    id: "toronto",
    city: "Toronto",
    region: "Canada",
    photo: "/assets/boy.jpeg",
  },
  {
    id: "sydney",
    city: "Sydney",
    region: "Australia",
    photo: "/assets/girl.jpeg",
  },
];

export const SECTION_PAGES = [
  {
    slug: "booths",
    headline: {
      before: "Pick the booth that fits the",
      accent: "room",
    },
    body: "Solo keeps one camera live. Duo locks two cameras to a single countdown. Squad stretches to four faces with a shared strip. Every booth runs in the browser, keeps photos on your device, and hands you a print-ready download.",
    action: { label: "Back to the landing page", href: "/" },
  },
  {
    slug: "studio",
    headline: {
      before: "Design a frame you will",
      accent: "reuse",
    },
    body: "Studio is the frame editor: pick a paper stock, set the margins, drop in a caption, and save the layout for every future strip. Your designs stay in this browser and sync to the booths you run.",
    action: { label: "Back to the landing page", href: "/" },
  },
  {
    slug: "how-it-works",
    headline: {
      before: "Four steps from tab to",
      accent: "keepsake",
    },
    body: "Choose a booth, dress the strip, beat the countdown, then save the result. The whole flow runs without an account, and each step is reversible until you download.",
    action: { label: "See the steps", href: "/#how-it-works" },
  },
  {
    slug: "blog",
    headline: { before: "Notes from the", accent: "booth" },
    body: "Field notes on lighting a laptop camera, posing four people into one frame, and keeping a long-distance ritual alive. New entries land here as the booths ship.",
    action: { label: "Back to the landing page", href: "/" },
  },
  {
    slug: "contact",
    headline: { before: "Tell us what to build", accent: "next" },
    body: "Bug reports, frame requests, and accessibility notes all reach the same inbox. Write to hello@snapbooth.example and include your browser and the booth you were running.",
    action: { label: "Back to the landing page", href: "/" },
  },
] as const;
