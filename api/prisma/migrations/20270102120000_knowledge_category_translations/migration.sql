-- Category labels are managed centrally per (scope, category, language)
-- instead of per entity translation row. Drops the per-system category
-- translation column added in 20261230120000_multilingual_content (unused
-- feature branch data only) and creates the shared category table.

-- DropColumn
ALTER TABLE "VehicleSystemTranslation" DROP COLUMN "category";

-- CreateTable
CREATE TABLE "KnowledgeCategoryTranslation" (
    "id" UUID NOT NULL,
    "scope" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KnowledgeCategoryTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KnowledgeCategoryTranslation_scope_category_idx" ON "KnowledgeCategoryTranslation"("scope", "category");

-- CreateIndex
CREATE INDEX "KnowledgeCategoryTranslation_language_idx" ON "KnowledgeCategoryTranslation"("language");

-- CreateIndex
CREATE UNIQUE INDEX "KnowledgeCategoryTranslation_scope_category_language_key" ON "KnowledgeCategoryTranslation"("scope", "category", "language");
