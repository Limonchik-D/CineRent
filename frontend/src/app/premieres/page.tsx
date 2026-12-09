import { Suspense } from "react";
import { CineHeader } from "@/components/layout/cine-header";
import { Footer } from "@/components/layout/footer";
import { PremieresCalendarView } from "@/components/movies/premieres-calendar-view";

export default function PremieresPage() {
  return (
    <>
      <CineHeader />
      <main id="main-content" className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto w-[min(100%-32px,1360px)] py-16 text-xs text-[#8E8E98]">
              Загрузка календаря премьер...
            </div>
          }
        >
          <PremieresCalendarView />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
