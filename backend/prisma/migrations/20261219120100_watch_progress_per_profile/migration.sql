BEGIN;

ALTER TABLE "watch_progress" ADD COLUMN "profileId" TEXT;

-- Progresso existente vai para o perfil mais antigo (o padrão) do dono.
UPDATE "watch_progress" wp
SET "profileId" = p."id"
FROM (
    SELECT DISTINCT ON ("userId") "id", "userId"
    FROM "profiles"
    ORDER BY "userId", "createdAt"
) p
WHERE p."userId" = wp."userId";

-- Linhas de contas excluídas (sem perfil) não têm para onde ir.
DELETE FROM "watch_progress" WHERE "profileId" IS NULL;

-- Histórico legado (users.preferences.__cf.history) que ainda não tem linha em watch_progress.
-- progress no JSON é 0-1; a coluna guarda 0-100. A chave única ainda é (userId, movieId) aqui.
INSERT INTO "watch_progress" ("id", "userId", "profileId", "movieId", "progress", "timestamp", "updatedAt")
SELECT
    gen_random_uuid()::text,
    u."id",
    p."id",
    h ->> 'videoId',
    LEAST(100, GREATEST(0, COALESCE((h ->> 'progress')::double precision, 0) * 100)),
    COALESCE((h ->> 'timestamp')::integer, 0),
    COALESCE((h ->> 'watchedAt')::timestamptz, CURRENT_TIMESTAMP)
FROM "users" u
JOIN LATERAL (
    SELECT "id" FROM "profiles" WHERE "userId" = u."id" ORDER BY "createdAt" LIMIT 1
) p ON TRUE
CROSS JOIN LATERAL jsonb_array_elements(
    CASE
        WHEN jsonb_typeof(u."preferences" -> '__cf' -> 'history') = 'array'
        THEN u."preferences" -> '__cf' -> 'history'
        ELSE '[]'::jsonb
    END
) h
WHERE u."deletedAt" IS NULL
  AND (h ->> 'videoId') ~ '^[0-9]+$'
ON CONFLICT ("userId", "movieId") DO NOTHING;

ALTER TABLE "watch_progress" ALTER COLUMN "profileId" SET NOT NULL;

DROP INDEX "watch_progress_userId_movieId_key";
CREATE UNIQUE INDEX "watch_progress_profileId_movieId_key" ON "watch_progress"("profileId", "movieId");

ALTER TABLE "watch_progress" ADD CONSTRAINT "watch_progress_profileId_fkey"
    FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
