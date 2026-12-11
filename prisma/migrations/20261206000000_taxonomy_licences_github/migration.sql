-- Fixed taxonomy (subcategories/audiences), SPDX licences, GitHub metadata and harvested projects.
-- The HNSW embedding indexes from the init migration are managed by hand and intentionally kept.

-- CreateEnum
CREATE TYPE "ProjectSource" AS ENUM ('AUTHOR', 'GITHUB');

-- AlterTable
ALTER TABLE "Need" ADD COLUMN     "audiences" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "subcategories" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "audiences" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "githubLanguage" TEXT,
ADD COLUMN     "githubOwnerAvatar" TEXT,
ADD COLUMN     "githubOwnerLogin" TEXT,
ADD COLUMN     "githubPushedAt" TIMESTAMP(3),
ADD COLUMN     "githubStars" INTEGER,
ADD COLUMN     "githubTopics" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "source" "ProjectSource" NOT NULL DEFAULT 'AUTHOR',
ADD COLUMN     "subcategories" TEXT[] DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "ownerId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "Project_source_idx" ON "Project"("source");

-- CreateIndex
CREATE INDEX "Project_repoFullName_idx" ON "Project"("repoFullName");

-- CreateIndex
CREATE INDEX "Project_subcategories_idx" ON "Project" USING GIN ("subcategories");

-- CreateIndex
CREATE INDEX "Project_audiences_idx" ON "Project" USING GIN ("audiences");

-- Normalise legacy licence labels to SPDX ids.
UPDATE "Project" SET "licence" = 'BSD-3-Clause' WHERE "licence" = 'BSD-3';
UPDATE "Project" SET "licence" = 'NOASSERTION' WHERE "licence" IN ('Inna/Brak', '');
