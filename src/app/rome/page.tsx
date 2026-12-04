import type { Metadata } from "next";
import RomeTinyGladeApp from "@/components/RomeTinyGladeApp";
import { withBasePath } from "@/lib/appBasePath";

const ROME_PAGE_TITLE = "Urbs Aeterna — Historical Rome | Mused";
const ROME_PAGE_DESCRIPTION =
  "Interactive 3D historical reconstruction of Ancient, Imperial, and Medieval Rome from 700 BC to AD 1420. Walk the streets, explore buildings and monuments, and speak with the people who lived there.";
const ROME_OG_IMAGE = withBasePath("/capsules/rome-og-1200x630.jpg");
const ROME_OG_ALT =
  "ROMA · S·P·Q·R — Roblox-inspired 3D Imperial Roman Legionary striding through the Forum Romanum before the Temple of Vesta and Colosseum on Mused.";

export const metadata: Metadata = {
  title: ROME_PAGE_TITLE,
  description: ROME_PAGE_DESCRIPTION,
  openGraph: {
    title: ROME_PAGE_TITLE,
    description: ROME_PAGE_DESCRIPTION,
    siteName: "Mused",
    type: "website",
    images: [
      {
        url: ROME_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: ROME_OG_ALT,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: ROME_PAGE_TITLE,
    description: ROME_PAGE_DESCRIPTION,
    images: [
      {
        url: ROME_OG_IMAGE,
        alt: ROME_OG_ALT,
      },
    ],
  },
};

export default function RomePage() {
  return <RomeTinyGladeApp />;
}
