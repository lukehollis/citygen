// Typefaces for the three HUD skins, self-hosted by next/font and exposed as CSS variables.
import { Alegreya_Sans, Barlow, Barlow_Condensed, Cinzel, EB_Garamond } from "next/font/google";

const cinzel = Cinzel({
  subsets: ["latin"],
  variable: "--font-cinzel",
  display: "swap",
});

const alegreyaSans = Alegreya_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-alegreya-sans",
  display: "swap",
});

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-barlow",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const ebGaramond = EB_Garamond({
  subsets: ["latin"],
  variable: "--font-eb-garamond",
  display: "swap",
});

/** Class list that defines every HUD font variable; put it on the shell element. */
export const hudFontClass = [
  cinzel.variable,
  alegreyaSans.variable,
  barlow.variable,
  barlowCondensed.variable,
  ebGaramond.variable,
].join(" ");
