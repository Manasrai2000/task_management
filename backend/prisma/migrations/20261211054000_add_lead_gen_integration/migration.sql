-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "external_assignment_id" TEXT,
ADD COLUMN     "lead_id" TEXT;

-- CreateTable
CREATE TABLE "integration_clients" (
    "id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "client_secret_hash" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "default_project_id" TEXT,
    "allowed_scopes" TEXT[],
    "audience" TEXT NOT NULL DEFAULT 'task-management-integrations',
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integration_clients_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "integration_clients_client_id_key" ON "integration_clients"("client_id");

-- CreateIndex
CREATE INDEX "integration_clients_company_id_status_idx" ON "integration_clients"("company_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "tasks_external_assignment_id_key" ON "tasks"("external_assignment_id");

-- CreateIndex
CREATE INDEX "tasks_company_id_lead_id_idx" ON "tasks"("company_id", "lead_id");

-- AddForeignKey
ALTER TABLE "integration_clients" ADD CONSTRAINT "integration_clients_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integration_clients" ADD CONSTRAINT "integration_clients_default_project_id_fkey" FOREIGN KEY ("default_project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

