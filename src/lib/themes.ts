import type { EmbedColors } from "./api";

export type ThemeId =
  | "kids"
  | "mobile"
  | "vr"
  | "retro"
  | "luxe";

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  emoji: string;
  brandName: string;
  heroTitle: string;
  heroSubtitle: string;
  framed: boolean;
  embedColors: EmbedColors;
}

export const THEMES: ThemeMeta[] = [
  {
    id: "kids",
    name: "Kids",
    tagline: "Playful learning",
    emoji: "🎨",
    brandName: "LearnyLand",
    heroTitle: "Let's learn something fun!",
    heroSubtitle: "Pick an adventure and start exploring. Every day is a new quest!",
    framed: false,
    embedColors: {
      bgcolor: "FFFFFF",
      textcolor: "2D1B4E",
      accentcolor: "FF6B9D",
      bordercolor: "2D1B4E",
    },
  },
  {
    id: "mobile",
    name: "Mobile App",
    tagline: "iOS preview",
    emoji: "📱",
    brandName: "Pocket Courses",
    heroTitle: "Learn on the go",
    heroSubtitle: "Bite-sized lessons that fit in your pocket.",
    framed: true,
    embedColors: {
      bgcolor: "F2F2F7",
      textcolor: "1C1C1E",
      accentcolor: "5E5CE6",
      bordercolor: "D1D1D6",
    },
  },
  {
    id: "vr",
    name: "VR Experience",
    tagline: "Immersive space",
    emoji: "🥽",
    brandName: "Nebula XR",
    heroTitle: "Step into the curriculum",
    heroSubtitle: "Immersive, spatial learning — projected directly onto your retina.",
    framed: true,
    embedColors: {
      bgcolor: "0A0520",
      textcolor: "E0E0FF",
      accentcolor: "80E0FF",
      bordercolor: "8C64FF",
    },
  },
  {
    id: "retro",
    name: "Retro Terminal",
    tagline: "CRT vibes",
    emoji: "🖥️",
    brandName: "LEARN.EXE",
    heroTitle: "> COURSES.DAT LOADED",
    heroSubtitle: "SELECT A MODULE TO BEGIN TRAINING SEQUENCE. PRESS ANY KEY TO CONTINUE_",
    framed: false,
    embedColors: {
      bgcolor: "0A120A",
      textcolor: "4AFF7A",
      accentcolor: "4AFF7A",
      bordercolor: "4AFF7A",
    },
  },
  {
    id: "luxe",
    name: "Luxury Magazine",
    tagline: "Editorial",
    emoji: "🕯️",
    brandName: "Atelier Académie",
    heroTitle: "The craft of mastery",
    heroSubtitle: "A curated anthology of courses for the discerning learner.",
    framed: false,
    embedColors: {
      bgcolor: "FAF6ED",
      textcolor: "1A1816",
      accentcolor: "8B4513",
      bordercolor: "1A1816",
    },
  },
];

export const DEFAULT_THEME: ThemeId = "kids";
