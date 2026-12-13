import { TodayScreen } from "@/components/screens/TodayScreen";

// Obsah se vykresluje až v prohlížeči po načtení přihlášeného páru.
export const instant = false;

export default function Page() {
  return <TodayScreen />;
}
