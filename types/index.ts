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
  position: { x: number; y: number };
  avatar: "short-hair" | "curls" | "waves" | "bun";
};
