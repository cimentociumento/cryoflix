-- Addons (protocolo do Stremio) instalados por perfil. O servidor só guarda a URL; quem consulta é o navegador.
CREATE TABLE "profile_addons" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "manifestUrl" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "profile_addons_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "profile_addons_profileId_manifestUrl_key" ON "profile_addons"("profileId", "manifestUrl");

ALTER TABLE "profile_addons" ADD CONSTRAINT "profile_addons_profileId_fkey"
    FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
