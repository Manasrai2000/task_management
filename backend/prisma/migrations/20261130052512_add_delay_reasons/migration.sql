-- CreateEnum
CREATE TYPE "DelayReviewStatus" AS ENUM ('PENDING_REVIEW', 'ACKNOWLEDGED');

-- CreateTable
CREATE TABLE "task_delay_reasons" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "submitted_by_membership_id" TEXT,
    "reason" TEXT NOT NULL,
    "review_status" "DelayReviewStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewed_by_membership_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "manager_comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_delay_reasons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "task_delay_reasons_company_id_review_status_created_at_idx" ON "task_delay_reasons"("company_id", "review_status", "created_at");

-- CreateIndex
CREATE INDEX "task_delay_reasons_task_id_created_at_idx" ON "task_delay_reasons"("task_id", "created_at");

-- AddForeignKey
ALTER TABLE "task_delay_reasons" ADD CONSTRAINT "task_delay_reasons_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_delay_reasons" ADD CONSTRAINT "task_delay_reasons_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_delay_reasons" ADD CONSTRAINT "task_delay_reasons_submitted_by_membership_id_fkey" FOREIGN KEY ("submitted_by_membership_id") REFERENCES "company_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_delay_reasons" ADD CONSTRAINT "task_delay_reasons_reviewed_by_membership_id_fkey" FOREIGN KEY ("reviewed_by_membership_id") REFERENCES "company_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;
