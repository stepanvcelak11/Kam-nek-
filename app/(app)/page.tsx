import { HomeScreen } from "@/components/screens/HomeScreen";

// Obsah se vykresluje až v prohlížeči po načtení přihlášeného páru.
export const instant = false;

export default function Page() {
  return <HomeScreen />;
}
