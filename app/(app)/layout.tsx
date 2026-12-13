import { CoupleProvider } from "@/components/CoupleProvider";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { TopicsDrawer } from "@/components/TopicsDrawer";
import { WelcomeSplash } from "@/components/WelcomeSplash";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <CoupleProvider>
      <Header />
      <main className="px-4 pb-28 pt-1">{children}</main>
      <BottomNav />
      <TopicsDrawer />
      <WelcomeSplash />
    </CoupleProvider>
  );
}
