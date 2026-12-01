-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('TASK_ASSIGNED', 'COMMENT_ADDED', 'DEADLINE_APPROACHING', 'TASK_DELAYED', 'DEADLINE_EXTENDED', 'TASK_BLOCKED', 'BLOCKER_RESOLVED', 'DELAY_REASON_SUBMITTED', 'DELAY_REASON_ACKNOWLEDGED', 'DAILY_TASK_SUMMARY');

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "deadline_warning_sent_for" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "recipient_membership_id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "payload" JSONB,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_company_id_recipient_membership_id_is_read_cr_idx" ON "notifications"("company_id", "recipient_membership_id", "is_read", "created_at");

-- CreateIndex
CREATE INDEX "notifications_company_id_type_created_at_idx" ON "notifications"("company_id", "type", "created_at");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_membership_id_fkey" FOREIGN KEY ("recipient_membership_id") REFERENCES "company_memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;
