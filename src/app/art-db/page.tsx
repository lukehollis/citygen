import type { Metadata } from "next";
import ArtDatabaseApp from "@/components/ArtDatabaseApp";

export const metadata: Metadata = {
  title: "Urbs Aeterna Architectural Archive — Historical Rome Asset Compendium",
  description:
    "Live 3D asset browser, historical comparanda dossier, and architectural quality inspector for Roman monuments, vernacular buildings, props, flora, and citizens.",
};

export default function ArtDatabasePage() {
  return <ArtDatabaseApp />;
}
