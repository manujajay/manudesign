// Pure CSS-mock previews per marketing style — no API calls.
import type { MarketingStyleId } from "./marketing-styles";

export type StylePreview = {
  headline: string;
  bg: string; // any css background
  textColor: string;
  font: string;
  weight: 400 | 600 | 800 | 900;
  italic?: boolean;
  uppercase?: boolean;
  align: "left" | "center" | "right";
  position: "top" | "middle" | "bottom";
  bgText?: string; // bg block under headline
  hint?: string; // tiny corner badge
};

export const STYLE_PREVIEWS: Record<MarketingStyleId, StylePreview> = {
  none: {
    headline: "Your subject",
    bg: "linear-gradient(135deg,#23204a,#15102e)",
    textColor: "#ffffff",
    font: "Inter",
    weight: 600,
    align: "center",
    position: "middle",
  },
  "editorial-chromatic": {
    headline: "A cover\nstory",
    bg: "linear-gradient(135deg,#ff5a3d 0%,#c8341c 45%,#1a3a6b 100%)",
    textColor: "#fff4e8",
    font: "Instrument Serif",
    weight: 400,
    italic: true,
    align: "left",
    position: "bottom",
  },
  "warm-analog-film": {
    headline: "Golden\nhour",
    bg: "linear-gradient(160deg,#e8c08a 0%,#d99a5b 50%,#8a5a32 100%)",
    textColor: "#3a2410",
    font: "Instrument Serif",
    weight: 400,
    italic: true,
    align: "left",
    position: "bottom",
  },
  "mobile-editing-club": {
    headline: "POV: you finally\nstart editing",
    bg: "linear-gradient(135deg,#ff3d8a,#ffbe3d)",
    textColor: "#0a0a0a",
    bgText: "#ffe14a",
    font: "Archivo Black",
    weight: 900,
    uppercase: true,
    align: "center",
    position: "bottom",
  },
  "jordi-colin-samir": {
    headline: "We tested every camera",
    bg: "radial-gradient(circle at 30% 40%,#3a4055,#1a1d28)",
    textColor: "#ffffff",
    font: "Inter",
    weight: 800,
    align: "center",
    position: "bottom",
  },
  "tiktok-native": {
    headline: "wait til the end 😳",
    bg: "linear-gradient(180deg,#1a1a1a,#2d2d2d)",
    textColor: "#ffffff",
    font: "Inter",
    weight: 600,
    align: "center",
    position: "middle",
    hint: "9:16",
  },
  "hormozi-yellow": {
    headline: "Make. More. Money.",
    bg: "#000000",
    textColor: "#ffd400",
    font: "Archivo Black",
    weight: 900,
    uppercase: true,
    align: "center",
    position: "middle",
  },
  "gary-vee-hustle": {
    headline: "STOP overthinking",
    bg: "linear-gradient(135deg,#2a1a1a,#0a0a0a)",
    textColor: "#ffffff",
    bgText: "#e8332b",
    font: "Bebas Neue",
    weight: 800,
    uppercase: true,
    align: "left",
    position: "bottom",
  },
  "bartlett-editorial": {
    headline: "The cost of\nambition",
    bg: "radial-gradient(circle at 70% 30%,#3a2a18,#0a0604)",
    textColor: "#e8d8b8",
    font: "Instrument Serif",
    weight: 400,
    italic: true,
    align: "left",
    position: "bottom",
  },
  "apple-minimal": {
    headline: "Less. But better.",
    bg: "#f5f5f7",
    textColor: "#1d1d1f",
    font: "Inter",
    weight: 600,
    align: "center",
    position: "middle",
  },
  "nike-bold": {
    headline: "RUN.",
    bg: "linear-gradient(135deg,#1a1a1a,#3a3a3a)",
    textColor: "#ffffff",
    font: "Archivo Black",
    weight: 900,
    uppercase: true,
    align: "center",
    position: "middle",
  },
  "liquid-death": {
    headline: "DEATH TO\nTHIRST",
    bg: "linear-gradient(180deg,#0a0a0a,#1a0a1a)",
    textColor: "#00ff88",
    font: "Archivo Black",
    weight: 900,
    uppercase: true,
    align: "center",
    position: "middle",
  },
  "mrbeast-thumbnail": {
    headline: "I gave away $1,000,000",
    bg: "linear-gradient(135deg,#ff1f1f,#ffb800)",
    textColor: "#ffffff",
    font: "Archivo Black",
    weight: 900,
    uppercase: true,
    align: "center",
    position: "bottom",
  },
  "linear-vercel-saas": {
    headline: "Ship faster.",
    bg: "linear-gradient(135deg,#0a0a18,#1a1238)",
    textColor: "#ffffff",
    font: "Inter",
    weight: 600,
    align: "left",
    position: "bottom",
  },
  "aesop-jacquemus": {
    headline: "Objects of\ndaily ritual",
    bg: "linear-gradient(135deg,#e8dcc8,#c9b89a)",
    textColor: "#2a1f15",
    font: "Instrument Serif",
    weight: 400,
    italic: true,
    align: "left",
    position: "bottom",
  },
};
