-- AlterTable
ALTER TABLE "User" ADD COLUMN     "vehicleModelId" UUID;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_vehicleModelId_fkey" FOREIGN KEY ("vehicleModelId") REFERENCES "VehicleModel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
