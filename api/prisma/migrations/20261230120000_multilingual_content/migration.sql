-- AlterTable
ALTER TABLE "User" ADD COLUMN     "preferredLanguage" TEXT NOT NULL DEFAULT 'en';

-- CreateTable
CREATE TABLE "VehicleSystemTranslation" (
    "id" UUID NOT NULL,
    "systemId" UUID NOT NULL,
    "language" TEXT NOT NULL,
    "name" TEXT,
    "description" TEXT,
    "category" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleSystemTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleComponentTranslation" (
    "id" UUID NOT NULL,
    "componentId" UUID NOT NULL,
    "language" TEXT NOT NULL,
    "name" TEXT,
    "description" TEXT,
    "purpose" TEXT,
    "location" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleComponentTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuideTranslation" (
    "id" UUID NOT NULL,
    "guideId" UUID NOT NULL,
    "language" TEXT NOT NULL,
    "title" TEXT,
    "summary" TEXT,
    "content" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuideTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaintenanceProcedureTranslation" (
    "id" UUID NOT NULL,
    "procedureId" UUID NOT NULL,
    "language" TEXT NOT NULL,
    "title" TEXT,
    "summary" TEXT,
    "content" TEXT,
    "safetyNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MaintenanceProcedureTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleProblemTranslation" (
    "id" UUID NOT NULL,
    "problemId" UUID NOT NULL,
    "language" TEXT NOT NULL,
    "title" TEXT,
    "summary" TEXT,
    "symptoms" TEXT,
    "possibleCauses" TEXT[],
    "diagnosticSteps" TEXT[],
    "repairGuidance" TEXT,
    "safetyWarnings" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleProblemTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaAssetTranslation" (
    "id" UUID NOT NULL,
    "mediaId" UUID NOT NULL,
    "language" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "altText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaAssetTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VehicleSystemTranslation_language_idx" ON "VehicleSystemTranslation"("language");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleSystemTranslation_systemId_language_key" ON "VehicleSystemTranslation"("systemId", "language");

-- CreateIndex
CREATE INDEX "VehicleComponentTranslation_language_idx" ON "VehicleComponentTranslation"("language");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleComponentTranslation_componentId_language_key" ON "VehicleComponentTranslation"("componentId", "language");

-- CreateIndex
CREATE INDEX "GuideTranslation_language_idx" ON "GuideTranslation"("language");

-- CreateIndex
CREATE UNIQUE INDEX "GuideTranslation_guideId_language_key" ON "GuideTranslation"("guideId", "language");

-- CreateIndex
CREATE INDEX "MaintenanceProcedureTranslation_language_idx" ON "MaintenanceProcedureTranslation"("language");

-- CreateIndex
CREATE UNIQUE INDEX "MaintenanceProcedureTranslation_procedureId_language_key" ON "MaintenanceProcedureTranslation"("procedureId", "language");

-- CreateIndex
CREATE INDEX "VehicleProblemTranslation_language_idx" ON "VehicleProblemTranslation"("language");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleProblemTranslation_problemId_language_key" ON "VehicleProblemTranslation"("problemId", "language");

-- CreateIndex
CREATE INDEX "MediaAssetTranslation_language_idx" ON "MediaAssetTranslation"("language");

-- CreateIndex
CREATE UNIQUE INDEX "MediaAssetTranslation_mediaId_language_key" ON "MediaAssetTranslation"("mediaId", "language");

-- AddForeignKey
ALTER TABLE "VehicleSystemTranslation" ADD CONSTRAINT "VehicleSystemTranslation_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "VehicleSystem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleComponentTranslation" ADD CONSTRAINT "VehicleComponentTranslation_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "VehicleComponent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideTranslation" ADD CONSTRAINT "GuideTranslation_guideId_fkey" FOREIGN KEY ("guideId") REFERENCES "Guide"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceProcedureTranslation" ADD CONSTRAINT "MaintenanceProcedureTranslation_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "MaintenanceProcedure"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleProblemTranslation" ADD CONSTRAINT "VehicleProblemTranslation_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "VehicleProblem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAssetTranslation" ADD CONSTRAINT "MediaAssetTranslation_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "MediaAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

