-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('UNASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'DELAYED');

-- CreateTable
CREATE TABLE "tasks" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "parent_task_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "notes" TEXT,
    "assignee_membership_id" TEXT,
    "created_by_membership_id" TEXT,
    "status" "TaskStatus" NOT NULL DEFAULT 'UNASSIGNED',
    "original_deadline" TIMESTAMP(3) NOT NULL,
    "current_deadline" TIMESTAMP(3) NOT NULL,
    "was_delayed" BOOLEAN NOT NULL DEFAULT false,
    "delayed_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "is_blocked" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_extensions" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "previous_deadline" TIMESTAMP(3) NOT NULL,
    "new_deadline" TIMESTAMP(3) NOT NULL,
    "granted_by_membership_id" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_extensions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_blocks" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "blocked_by_membership_id" TEXT,
    "blocking_membership_id" TEXT,
    "reason" TEXT NOT NULL,
    "blocked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unblocked_at" TIMESTAMP(3),
    "resolved_by_membership_id" TEXT,

    CONSTRAINT "task_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_comments" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "parent_comment_id" TEXT,
    "author_membership_id" TEXT,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "task_comments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tasks_company_id_project_id_status_idx" ON "tasks"("company_id", "project_id", "status");

-- CreateIndex
CREATE INDEX "tasks_company_id_assignee_membership_id_status_idx" ON "tasks"("company_id", "assignee_membership_id", "status");

-- CreateIndex
CREATE INDEX "tasks_company_id_status_original_deadline_idx" ON "tasks"("company_id", "status", "original_deadline");

-- CreateIndex
CREATE INDEX "tasks_parent_task_id_idx" ON "tasks"("parent_task_id");

-- CreateIndex
CREATE INDEX "task_extensions_task_id_created_at_idx" ON "task_extensions"("task_id", "created_at");

-- CreateIndex
CREATE INDEX "task_blocks_task_id_unblocked_at_idx" ON "task_blocks"("task_id", "unblocked_at");

-- CreateIndex
CREATE INDEX "task_blocks_company_id_blocking_membership_id_unblocked_at_idx" ON "task_blocks"("company_id", "blocking_membership_id", "unblocked_at");

-- CreateIndex
CREATE INDEX "task_comments_task_id_created_at_idx" ON "task_comments"("task_id", "created_at");

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_parent_task_id_fkey" FOREIGN KEY ("parent_task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_membership_id_fkey" FOREIGN KEY ("assignee_membership_id") REFERENCES "company_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_membership_id_fkey" FOREIGN KEY ("created_by_membership_id") REFERENCES "company_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_extensions" ADD CONSTRAINT "task_extensions_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_extensions" ADD CONSTRAINT "task_extensions_granted_by_membership_id_fkey" FOREIGN KEY ("granted_by_membership_id") REFERENCES "company_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_blocks" ADD CONSTRAINT "task_blocks_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_blocks" ADD CONSTRAINT "task_blocks_blocked_by_membership_id_fkey" FOREIGN KEY ("blocked_by_membership_id") REFERENCES "company_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_blocks" ADD CONSTRAINT "task_blocks_blocking_membership_id_fkey" FOREIGN KEY ("blocking_membership_id") REFERENCES "company_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_blocks" ADD CONSTRAINT "task_blocks_resolved_by_membership_id_fkey" FOREIGN KEY ("resolved_by_membership_id") REFERENCES "company_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_parent_comment_id_fkey" FOREIGN KEY ("parent_comment_id") REFERENCES "task_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_author_membership_id_fkey" FOREIGN KEY ("author_membership_id") REFERENCES "company_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;
