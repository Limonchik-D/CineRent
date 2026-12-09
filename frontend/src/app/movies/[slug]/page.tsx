import { Suspense } from "react";
import { CineHeader } from "@/components/layout/cine-header";
import { Footer } from "@/components/layout/footer";
import { MovieDetailView } from "@/components/movies/movie-detail-view";

async function MovieDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <MovieDetailView slug={slug} />;
}

export default function MovieDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <>
      <CineHeader />
      <main id="main-content" className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto w-[min(100%-32px,1240px)] py-16 text-xs text-[#8E8E98]">
              Загрузка...
            </div>
          }
        >
          <MovieDetailContent params={params} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
