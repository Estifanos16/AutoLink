-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'DIAGRAM', 'VIDEO', 'AUDIO', 'DOCUMENT');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('VALIDATED', 'IMPORTED', 'FAILED');

-- CreateTable
CREATE TABLE "VehicleGeneration" (
    "id" UUID NOT NULL,
    "modelId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "chassisCode" TEXT,
    "yearStart" INTEGER,
    "yearEnd" INTEGER,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleGeneration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleConfiguration" (
    "id" UUID NOT NULL,
    "modelId" UUID NOT NULL,
    "generationId" UUID,
    "name" TEXT NOT NULL,
    "engineType" TEXT,
    "fuelType" TEXT,
    "displacementCc" INTEGER,
    "cylinders" INTEGER,
    "horsepower" INTEGER,
    "torqueNm" INTEGER,
    "transmission" TEXT,
    "drivetrain" TEXT,
    "trim" TEXT,
    "yearStart" INTEGER,
    "yearEnd" INTEGER,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleSystem" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleSystem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleComponent" (
    "id" UUID NOT NULL,
    "systemId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "purpose" TEXT,
    "location" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaintenanceProcedure" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "content" TEXT NOT NULL,
    "systemId" UUID,
    "componentId" UUID,
    "intervalKm" INTEGER,
    "intervalMonths" INTEGER,
    "safetyNotes" TEXT,
    "source" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MaintenanceProcedure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleProblem" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "symptoms" TEXT,
    "possibleCauses" TEXT[],
    "diagnosticSteps" TEXT[],
    "repairGuidance" TEXT,
    "safetyWarnings" TEXT[],
    "severity" TEXT,
    "systemId" UUID,
    "componentId" UUID,
    "source" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleProblem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcedureVehicle" (
    "procedureId" UUID NOT NULL,
    "modelId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcedureVehicle_pkey" PRIMARY KEY ("procedureId","modelId")
);

-- CreateTable
CREATE TABLE "ProblemVehicle" (
    "problemId" UUID NOT NULL,
    "modelId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProblemVehicle_pkey" PRIMARY KEY ("problemId","modelId")
);

-- CreateTable
CREATE TABLE "GuideVehicle" (
    "guideId" UUID NOT NULL,
    "modelId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuideVehicle_pkey" PRIMARY KEY ("guideId","modelId")
);

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" UUID NOT NULL,
    "type" "MediaType" NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "altText" TEXT,
    "source" TEXT,
    "license" TEXT,
    "attribution" TEXT,
    "ownerType" TEXT,
    "ownerId" UUID,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DatasetSource" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "license" TEXT,
    "attribution" TEXT,
    "url" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DatasetSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" UUID NOT NULL,
    "entityType" TEXT NOT NULL,
    "status" "ImportStatus" NOT NULL DEFAULT 'VALIDATED',
    "dryRun" BOOLEAN NOT NULL DEFAULT false,
    "sourceId" UUID,
    "sourceName" TEXT,
    "license" TEXT,
    "attribution" TEXT,
    "fileName" TEXT,
    "totalRecords" INTEGER NOT NULL DEFAULT 0,
    "imported" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "errors" JSONB,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VehicleGeneration_modelId_name_key" ON "VehicleGeneration"("modelId", "name");

-- CreateIndex
CREATE INDEX "VehicleGeneration_modelId_idx" ON "VehicleGeneration"("modelId");

-- CreateIndex
CREATE INDEX "VehicleGeneration_isActive_idx" ON "VehicleGeneration"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleConfiguration_modelId_name_key" ON "VehicleConfiguration"("modelId", "name");

-- CreateIndex
CREATE INDEX "VehicleConfiguration_modelId_idx" ON "VehicleConfiguration"("modelId");

-- CreateIndex
CREATE INDEX "VehicleConfiguration_generationId_idx" ON "VehicleConfiguration"("generationId");

-- CreateIndex
CREATE INDEX "VehicleConfiguration_isActive_idx" ON "VehicleConfiguration"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleSystem_name_key" ON "VehicleSystem"("name");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleSystem_slug_key" ON "VehicleSystem"("slug");

-- CreateIndex
CREATE INDEX "VehicleSystem_isActive_idx" ON "VehicleSystem"("isActive");

-- CreateIndex
CREATE INDEX "VehicleSystem_category_idx" ON "VehicleSystem"("category");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleComponent_systemId_name_key" ON "VehicleComponent"("systemId", "name");

-- CreateIndex
CREATE INDEX "VehicleComponent_systemId_idx" ON "VehicleComponent"("systemId");

-- CreateIndex
CREATE INDEX "VehicleComponent_isActive_idx" ON "VehicleComponent"("isActive");

-- CreateIndex
CREATE INDEX "MaintenanceProcedure_systemId_idx" ON "MaintenanceProcedure"("systemId");

-- CreateIndex
CREATE INDEX "MaintenanceProcedure_componentId_idx" ON "MaintenanceProcedure"("componentId");

-- CreateIndex
CREATE INDEX "MaintenanceProcedure_isPublished_idx" ON "MaintenanceProcedure"("isPublished");

-- CreateIndex
CREATE INDEX "VehicleProblem_systemId_idx" ON "VehicleProblem"("systemId");

-- CreateIndex
CREATE INDEX "VehicleProblem_componentId_idx" ON "VehicleProblem"("componentId");

-- CreateIndex
CREATE INDEX "VehicleProblem_isPublished_idx" ON "VehicleProblem"("isPublished");

-- CreateIndex
CREATE INDEX "ProcedureVehicle_modelId_idx" ON "ProcedureVehicle"("modelId");

-- CreateIndex
CREATE INDEX "ProblemVehicle_modelId_idx" ON "ProblemVehicle"("modelId");

-- CreateIndex
CREATE INDEX "GuideVehicle_modelId_idx" ON "GuideVehicle"("modelId");

-- CreateIndex
CREATE INDEX "MediaAsset_ownerType_ownerId_idx" ON "MediaAsset"("ownerType", "ownerId");

-- CreateIndex
CREATE INDEX "MediaAsset_isActive_idx" ON "MediaAsset"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "DatasetSource_name_key" ON "DatasetSource"("name");

-- CreateIndex
CREATE INDEX "ImportBatch_entityType_idx" ON "ImportBatch"("entityType");

-- CreateIndex
CREATE INDEX "ImportBatch_status_idx" ON "ImportBatch"("status");

-- CreateIndex
CREATE INDEX "ImportBatch_createdAt_idx" ON "ImportBatch"("createdAt");

-- AddForeignKey
ALTER TABLE "VehicleGeneration" ADD CONSTRAINT "VehicleGeneration_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "VehicleModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleConfiguration" ADD CONSTRAINT "VehicleConfiguration_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "VehicleModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleConfiguration" ADD CONSTRAINT "VehicleConfiguration_generationId_fkey" FOREIGN KEY ("generationId") REFERENCES "VehicleGeneration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleComponent" ADD CONSTRAINT "VehicleComponent_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "VehicleSystem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceProcedure" ADD CONSTRAINT "MaintenanceProcedure_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "VehicleSystem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceProcedure" ADD CONSTRAINT "MaintenanceProcedure_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "VehicleComponent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleProblem" ADD CONSTRAINT "VehicleProblem_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "VehicleSystem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleProblem" ADD CONSTRAINT "VehicleProblem_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "VehicleComponent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcedureVehicle" ADD CONSTRAINT "ProcedureVehicle_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "MaintenanceProcedure"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcedureVehicle" ADD CONSTRAINT "ProcedureVehicle_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "VehicleModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemVehicle" ADD CONSTRAINT "ProblemVehicle_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "VehicleProblem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemVehicle" ADD CONSTRAINT "ProblemVehicle_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "VehicleModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideVehicle" ADD CONSTRAINT "GuideVehicle_guideId_fkey" FOREIGN KEY ("guideId") REFERENCES "Guide"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideVehicle" ADD CONSTRAINT "GuideVehicle_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "VehicleModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DatasetSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
