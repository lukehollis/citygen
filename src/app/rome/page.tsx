import type { Metadata } from "next";
import RomeTinyGladeApp from "@/components/RomeTinyGladeApp";

export const metadata: Metadata = {
  title: "Urbs Aeterna — Tiny Glade × Mused Historical Rome",
  description:
    "Interactive 3D historical reconstruction of Ancient & Imperial Rome rendered in the sunlit, painterly miniature diorama art style of Tiny Glade.",
};

export default function RomePage() {
  return <RomeTinyGladeApp />;
}
