-- Minha lista por perfil. Título e pôster são copiados do TMDb na adição.
CREATE TABLE "my_list" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "mediaType" TEXT NOT NULL,
    "tmdbId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "posterPath" TEXT,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "my_list_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "my_list_profileId_mediaType_tmdbId_key" ON "my_list"("profileId", "mediaType", "tmdbId");

CREATE INDEX "my_list_profileId_addedAt_idx" ON "my_list"("profileId", "addedAt");

ALTER TABLE "my_list" ADD CONSTRAINT "my_list_profileId_fkey"
    FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
