// Typefaces for the Rome HUD's dark kit, self-hosted by next/font and exposed as CSS variables:
// Cinzel for inscriptions (titles, labels, numerals) and EB Garamond for everything read as text.
import { Cinzel, EB_Garamond } from "next/font/google";

const cinzel = Cinzel({
  subsets: ["latin"],
  variable: "--font-cinzel",
  display: "swap",
});

const ebGaramond = EB_Garamond({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-eb-garamond",
  display: "swap",
});

/** Class list that defines every HUD font variable; put it on the shell element. */
export const hudFontClass = [cinzel.variable, ebGaramond.variable].join(" ");
