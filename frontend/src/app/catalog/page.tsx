import { Suspense } from "react";
import { CineHeader } from "@/components/layout/cine-header";
import { Footer } from "@/components/layout/footer";
import { CatalogView } from "@/components/movies/catalog-view";

export default function CatalogPage() {
  return (
    <>
      <CineHeader />
      <main id="main-content" className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto w-[min(100%-32px,1240px)] py-12 text-xs text-[#8E8E98]">
              Загрузка каталога...
            </div>
          }
        >
          <CatalogView />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
