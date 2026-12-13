import { ArchiveScreen } from "@/components/screens/ArchiveScreen";

// Obsah se vykresluje až v prohlížeči po načtení přihlášeného páru.
export const instant = false;

export default function Page() {
  return <ArchiveScreen />;
}
