export type Tone = "pink" | "taupe" | "maroon" | "noir";

export type NavLink = {
  label: string;
  href: string;
};

export type Feature = {
  id: string;
  title: string;
  body: string;
  tone: Tone;
};

export type Step = {
  id: string;
  title: string;
  body: string;
  tone: Tone;
};

export type UseCase = {
  id: string;
  title: string;
  body: string;
  tone: Tone;
};

export type LocationPin = {
  id: string;
  city: string;
  region: string;
  avatar: "short-hair" | "curls" | "waves" | "bun";
};

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

export type BoothStyle = {
  id: string;
  label: string;
  caption: string;
  src: string;
  alt: string;
};
