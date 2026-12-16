import { CalendarScreen } from "@/components/screens/CalendarScreen";

// Obsah se vykresluje až v prohlížeči po načtení přihlášeného páru.
export const instant = false;

export default function Page() {
  return <CalendarScreen />;
}
