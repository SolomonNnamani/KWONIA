import Navbar from "@/components/Navbar";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden">
      <Navbar />
      <main className="flex-1 overflow-y-auto lg:ml-[256px] sm:ml-17 ml-0 mt-14 sm:mt-0">
        {children}
      </main>
    </div>
  );
}