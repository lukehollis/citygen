import RomanGladeApp from "@/components/RomanGladeApp";
import RomeTinyGladeApp from "@/components/RomeTinyGladeApp";

const IS_ROME_ROOT = process.env.NEXT_PUBLIC_ROOT_WORLD === "rome";

export default function HomePage() {
  return IS_ROME_ROOT ? <RomeTinyGladeApp /> : <RomanGladeApp />;
}
