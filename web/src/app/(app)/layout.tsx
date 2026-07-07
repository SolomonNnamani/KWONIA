import Navbar from "@/components/Navbar";
import QueueBanner from "@/components/play/QueueBanner";
import MatchFoundModal from "@/components/play/MatchFoundModal"
import SessionRejoinPrompt from "@/components/play/SessionRejoinPrompt";
import CooldownBanner from "@/components/play/Cooldownbanner";
import QueueTimeoutPrompt from "@/components/play/QueueTimeoutPrompt";
import AuthInitializer from "@/components/AuthInitializer";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {

  //console.log("PLAY LAYOUT");
  return (
    <div className="flex h-screen overflow-hidden">
      <AuthInitializer/>
      <Navbar />
      <QueueBanner/>
      <CooldownBanner />
      <MatchFoundModal/>
      <SessionRejoinPrompt />
      <QueueTimeoutPrompt />
      <main className="flex-1 overflow-y-auto lg:ml-64 sm:ml-17 ml-0 pt-14">
        {children}
      </main>
    </div>
  );
}