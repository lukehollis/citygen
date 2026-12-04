import type { Metadata } from "next";
import RomeTinyGladeApp from "@/components/RomeTinyGladeApp";

export const metadata: Metadata = {
  title: "Urbs Aeterna — Historical Rome | Mused",
  description:
    "Interactive 3D historical reconstruction of Ancient, Imperial, and Medieval Rome from 700 BC to AD 1420. Walk the streets, explore buildings and monuments, and speak with the people who lived there.",
};

export default function RomePage() {
  return <RomeTinyGladeApp />;
}
