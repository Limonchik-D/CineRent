import { Suspense } from "react";
import { VideoPlayerView } from "@/components/player/video-player-view";

async function WatchContent({
  params,
}: {
  params: Promise<{ movieId: string }>;
}) {
  const { movieId } = await params;
  return <VideoPlayerView slug={movieId} />;
}

export default function WatchPage({
  params,
}: {
  params: Promise<{ movieId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090B] p-10 text-xs text-[#A1A1AA]">
          Загрузка кинозала...
        </div>
      }
    >
      <WatchContent params={params} />
    </Suspense>
  );
}
