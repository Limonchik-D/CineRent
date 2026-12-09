import { CineHeader } from "@/components/layout/cine-header";
import { Footer } from "@/components/layout/footer";
import { HomeShowcase } from "@/components/movies/home-showcase";

export default function HomePage() {
  return (
    <>
      <CineHeader />
      <main id="main-content" className="flex-1">
        <HomeShowcase />
      </main>
      <Footer />
    </>
  );
}
