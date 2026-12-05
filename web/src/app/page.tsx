import { ClientIsland } from "@/components/client-island";
import { HomeView } from "@/components/necro/home-view";

export default function Home() {
  return (
    <ClientIsland fallback={<div className="min-h-[80vh]" />}>
      <HomeView />
    </ClientIsland>
  );
}
