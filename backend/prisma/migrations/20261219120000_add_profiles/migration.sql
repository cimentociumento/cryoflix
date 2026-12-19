BEGIN;

CREATE TABLE "profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(20) NOT NULL,
    "color" TEXT NOT NULL,
    "preferences" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "profiles_userId_idx" ON "profiles"("userId");

ALTER TABLE "profiles" ADD CONSTRAINT "profiles_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Um perfil padrão por conta ativa, levando os títulos ocultos que estavam na conta.
INSERT INTO "profiles" ("id", "userId", "name", "color", "preferences", "updatedAt")
SELECT
    gen_random_uuid()::text,
    u."id",
    LEFT(COALESCE(NULLIF(BTRIM(u."displayName"), ''), u."username"), 20),
    '#ff3d5a',
    CASE
        WHEN jsonb_typeof(u."preferences" -> 'hiddenMovieIds') = 'array'
        THEN jsonb_build_object('hiddenMovieIds', u."preferences" -> 'hiddenMovieIds')
        ELSE NULL
    END,
    CURRENT_TIMESTAMP
FROM "users" u
WHERE u."deletedAt" IS NULL;

COMMIT;
