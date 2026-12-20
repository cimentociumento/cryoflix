-- Progresso por episódio. As linhas existentes viram filmes (movie/0/0) pelos padrões.
ALTER TABLE "watch_progress"
  ADD COLUMN "mediaType" TEXT NOT NULL DEFAULT 'movie',
  ADD COLUMN "season" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "episode" INTEGER NOT NULL DEFAULT 0;

DROP INDEX "watch_progress_profileId_movieId_key";

CREATE UNIQUE INDEX "watch_progress_profileId_mediaType_movieId_season_episode_key"
  ON "watch_progress"("profileId", "mediaType", "movieId", "season", "episode");
