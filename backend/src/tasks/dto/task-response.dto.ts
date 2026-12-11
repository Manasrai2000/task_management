import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AttachmentStatus,
  DelayReviewStatus,
  TaskPriority,
  TaskStatus,
} from '@prisma/client';

export class TaskMemberSummaryDto {
  @ApiProperty({ format: 'uuid' })
  membershipId!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'Charlie Employee' })
  fullName!: string;

  @ApiProperty({ example: 'employee@acme.local' })
  email!: string;

  @ApiPropertyOptional({ nullable: true })
  designation!: string | null;
}

export class TaskProjectSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Platform Launch' })
  name!: string;
}

export class TaskExtensionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  previousDeadline!: Date;

  @ApiProperty()
  newDeadline!: Date;

  @ApiPropertyOptional({ nullable: true })
  reason!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  grantedBy!: TaskMemberSummaryDto | null;
}

export class TaskBlockDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty()
  blockedAt!: Date;

  @ApiPropertyOptional({ nullable: true })
  unblockedAt!: Date | null;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  blockedBy!: TaskMemberSummaryDto | null;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  blocking!: TaskMemberSummaryDto | null;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  resolvedBy!: TaskMemberSummaryDto | null;
}

export class TaskCommentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentCommentId!: string | null;

  @ApiProperty()
  body!: string;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  author!: TaskMemberSummaryDto | null;
}

export class TaskDelayReasonSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ enum: DelayReviewStatus })
  reviewStatus!: DelayReviewStatus;

  @ApiPropertyOptional({ nullable: true })
  managerComment!: string | null;

  @ApiPropertyOptional({ nullable: true })
  reviewedAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  submittedBy!: TaskMemberSummaryDto | null;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  reviewedBy!: TaskMemberSummaryDto | null;
}

export class TaskDependencyRelatedTaskDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ enum: TaskStatus })
  status!: TaskStatus;

  @ApiProperty()
  currentDeadline!: Date;
}

export class TaskDependencyLinkDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  taskId!: string;

  @ApiProperty({ format: 'uuid' })
  dependsOnTaskId!: string;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ type: TaskDependencyRelatedTaskDto })
  relatedTask!: TaskDependencyRelatedTaskDto;
}

export class TaskAttachmentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  taskId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  commentId!: string | null;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  mimeType!: string;

  @ApiProperty()
  sizeBytes!: number;

  @ApiProperty()
  storageKey!: string;

  @ApiPropertyOptional({ nullable: true })
  url!: string | null;

  @ApiProperty({ enum: AttachmentStatus })
  status!: AttachmentStatus;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  uploadedBy!: TaskMemberSummaryDto | null;
}

export class TaskItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty({ format: 'uuid' })
  projectId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentTaskId!: string | null;

  @ApiProperty({ example: 'Implement JWT rotation guard' })
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ nullable: true })
  notes!: string | null;

  @ApiProperty({ enum: TaskStatus, example: TaskStatus.IN_PROGRESS })
  status!: TaskStatus;

  @ApiProperty({ enum: TaskPriority, example: TaskPriority.NORMAL })
  priority!: TaskPriority;

  @ApiProperty()
  originalDeadline!: Date;

  @ApiProperty()
  currentDeadline!: Date;

  @ApiProperty({ example: false })
  wasDelayed!: boolean;

  @ApiPropertyOptional({ nullable: true })
  delayedAt!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  completedAt!: Date | null;

  @ApiProperty({ example: false })
  isBlocked!: boolean;

  @ApiPropertyOptional({ nullable: true })
  externalAssignmentId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  leadId?: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiProperty({ type: TaskProjectSummaryDto })
  project!: TaskProjectSummaryDto;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  assignee!: TaskMemberSummaryDto | null;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  createdBy!: TaskMemberSummaryDto | null;

  @ApiPropertyOptional({ type: () => [TaskItemDto] })
  subTasks?: TaskItemDto[];

  @ApiPropertyOptional({ type: [TaskExtensionDto] })
  extensions?: TaskExtensionDto[];

  @ApiPropertyOptional({ type: [TaskBlockDto] })
  blocks?: TaskBlockDto[];

  @ApiPropertyOptional({ type: [TaskCommentDto] })
  comments?: TaskCommentDto[];

  @ApiPropertyOptional({ type: [TaskDelayReasonSummaryDto] })
  delayReasons?: TaskDelayReasonSummaryDto[];

  @ApiPropertyOptional({ type: [TaskDependencyLinkDto] })
  dependencies?: TaskDependencyLinkDto[];

  @ApiPropertyOptional({ type: [TaskDependencyLinkDto] })
  dependents?: TaskDependencyLinkDto[];

  @ApiPropertyOptional({ type: [TaskAttachmentDto] })
  attachments?: TaskAttachmentDto[];
}

export class TaskDashboardSummaryDto {
  @ApiProperty({ example: 12 })
  total!: number;

  @ApiProperty({ example: 2 })
  unassigned!: number;

  @ApiProperty({ example: 5 })
  inProgress!: number;

  @ApiProperty({ example: 3 })
  completed!: number;

  @ApiProperty({ example: 2 })
  delayed!: number;

  @ApiProperty({ example: 1 })
  blocked!: number;
}

export class TaskDashboardResponseDto {
  @ApiProperty({ type: TaskDashboardSummaryDto })
  summary!: TaskDashboardSummaryDto;

  @ApiProperty({ type: [TaskItemDto] })
  tasks!: TaskItemDto[];
}
