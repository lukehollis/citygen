import type { Metadata } from "next";
import RomanWardrobeStudioApp from "@/components/RomanWardrobeStudioApp";

export const metadata: Metadata = {
  title: "Roman Wardrobe Studio",
  description: "Close-up review studio for every wearable piece of Roman gear, drawn from the in-game meshes.",
};

export default function RomanWardrobeStudioPage() {
  return <RomanWardrobeStudioApp />;
}
