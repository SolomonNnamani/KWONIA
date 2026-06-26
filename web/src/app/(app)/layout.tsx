import Navbar from "@/components/Navbar";
import QueueBanner from "@/components/play/QueueBanner";
import MatchFoundModal from "@/components/play/MatchFoundModal"

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden">
      <Navbar />
      <QueueBanner/>
      <MatchFoundModal/>
      <main className="flex-1 overflow-y-auto lg:ml-[256px] sm:ml-17 ml-0 pt-14">
        {children}
      </main>
    </div>
  );
}