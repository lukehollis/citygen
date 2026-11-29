import type { Metadata } from "next";
import ArtDatabaseApp from "@/components/ArtDatabaseApp";

export const metadata: Metadata = {
  title: "Central Tiny Glade Art Database — Roman City & Multi-World Studio",
  description:
    "Live 3D asset browser, historical comparanda dossier, and Tiny Glade quality audit inspector for monuments, vernacular buildings, props, flora, and R15 citizens.",
};

export default function ArtDatabasePage() {
  return <ArtDatabaseApp />;
}
