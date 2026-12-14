export type RecordStatus = 'ACTIVE' | 'INACTIVE';
export type CompanyRole = 'COMPANY_ADMIN' | 'EMPLOYEE';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: string;
  refreshExpiresIn: string;
}

export interface ManagerSummary {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  designation: string | null;
}

export interface UserMembershipProfile {
  membershipId: string;
  companyId: string;
  companyName: string;
  companySlug: string;
  companyStatus: RecordStatus;
  role: CompanyRole;
  designation: string | null;
  status: RecordStatus;
  joinedAt: string;
  manager: ManagerSummary | null;
  crmPermissions?: string[];
  crmPreset?: string | null;
}

export interface ActiveCompanyContext {
  companyId: string;
  companyName: string;
  companySlug: string;
  companyStatus: RecordStatus;
  membershipId: string | null;
  role: CompanyRole | null;
  designation: string | null;
  isSuperAdminOverride: boolean;
  capabilities: string[];
  crmPermissions?: string[];
  crmPreset?: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  timezone: string;
  isSuperAdmin: boolean;
  status: RecordStatus;
  lastLoginAt: string | null;
  createdAt: string;
  activeCompany: ActiveCompanyContext | null;
  memberships: UserMembershipProfile[];
}

export interface AuthResponse {
  tokens: AuthTokens;
  user: UserProfile;
}

export interface SwitchCompanyResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: string;
  user: UserProfile;
}

export interface CompanySettings {
  earlyCompletionHours: number;
  weightBeforeTime: number;
  weightOnTime: number;
  weightDelayed: number;
  minTasksForRanking: number;
  allowProjectOwnersCreateProjects: boolean;
  defaultTimezone: string;
  dailySummaryHour: number;
  slackWebhookUrl?: string | null;
  emailDigestEnabled?: boolean;
  currency?: string;
  leadAutoAssign?: boolean;
  notifyOnLeadAssignment?: boolean;
  defaultLeadProjectId?: string | null;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
  settings?: CompanySettings | null;
  myRole?: CompanyRole | null;
}

export interface MemberUserSummary {
  id: string;
  email: string;
  fullName: string;
  timezone: string;
  status: RecordStatus;
}

export interface MemberManagerInfo {
  id: string;
  designation: string | null;
  user: MemberUserSummary;
}

export interface CompanyMembershipItem {
  id: string;
  companyId: string;
  userId: string;
  role: CompanyRole;
  designation: string | null;
  managerMembershipId: string | null;
  status: RecordStatus;
  joinedAt: string;
  deactivatedAt: string | null;
  user: MemberUserSummary;
  manager?: MemberManagerInfo | null;
  crmPermissions?: string[];
  crmPreset?: string | null;
}

export interface PermissionMatrixEntry {
  capability: string;
  description: string;
  superAdmin: boolean;
  companyAdmin: boolean;
  projectOwner: boolean | string;
  employee: boolean | string;
  notes?: string;
}

export interface PermissionsMatrixResponse {
  roles: string[];
  capabilities: PermissionMatrixEntry[];
}

export type ProjectStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface ProjectParticipant {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  designation: string | null;
  companyRole: CompanyRole;
  membershipStatus: RecordStatus;
}

export interface Project {
  id: string;
  companyId: string;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  status: ProjectStatus;
  createdByMembershipId: string | null;
  createdAt: string;
  updatedAt: string;
  owners: ProjectParticipant[];
  members: ProjectParticipant[];
}

export type TaskStatus = 'UNASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'DELAYED';
export type TaskPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type DelayReviewStatus = 'PENDING_REVIEW' | 'ACKNOWLEDGED';

export interface TaskDelayReasonSummary {
  id: string;
  reason: string;
  reviewStatus: DelayReviewStatus;
  managerComment: string | null;
  reviewedAt: string | null;
  createdAt: string;
  submittedBy: TaskMemberSummary | null;
  reviewedBy: TaskMemberSummary | null;
}

export interface TaskMemberSummary {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  designation: string | null;
}

export interface TaskExtension {
  id: string;
  previousDeadline: string;
  newDeadline: string;
  reason: string | null;
  createdAt: string;
  grantedBy: TaskMemberSummary | null;
}

export interface TaskBlock {
  id: string;
  reason: string;
  blockedAt: string;
  unblockedAt: string | null;
  blockedBy: TaskMemberSummary | null;
  blocking: TaskMemberSummary | null;
  resolvedBy: TaskMemberSummary | null;
}

export interface TaskComment {
  id: string;
  parentCommentId: string | null;
  body: string;
  createdAt: string;
  author: TaskMemberSummary | null;
}

export type RecurrenceFrequency = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type AttachmentStatus = 'PENDING' | 'READY';

export interface TaskDependencyRelatedTask {
  id: string;
  title: string;
  status: TaskStatus;
  currentDeadline: string;
}

export interface TaskDependencyLink {
  id: string;
  taskId: string;
  dependsOnTaskId: string;
  createdAt: string;
  relatedTask: TaskDependencyRelatedTask;
}

export interface TaskAttachment {
  id: string;
  taskId: string;
  commentId: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  url: string | null;
  status: AttachmentStatus;
  createdAt: string;
  uploadedBy: TaskMemberSummary | null;
}

export interface PresignAttachmentResponse {
  mode: 's3_presigned' | 'direct_link';
  uploadUrl: string | null;
  objectUrl: string | null;
  headers: Record<string, string>;
  attachment: TaskAttachment;
}

export interface TaskTemplateItem {
  id: string;
  companyId: string;
  projectId: string;
  projectName: string;
  title: string;
  description: string | null;
  notes: string | null;
  recurrenceFrequency: RecurrenceFrequency;
  dueOffsetDays: number;
  nextRunAt: string | null;
  lastRunAt: string | null;
  isActive: boolean;
  createdAt: string;
  defaultAssignee: TaskMemberSummary | null;
}

export interface TaskItem {
  id: string;
  companyId: string;
  projectId: string;
  parentTaskId: string | null;
  title: string;
  description: string | null;
  notes: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  originalDeadline: string;
  currentDeadline: string;
  wasDelayed: boolean;
  delayedAt: string | null;
  completedAt: string | null;
  isBlocked: boolean;
  externalAssignmentId?: string | null;
  leadId?: string | null;
  createdAt: string;
  updatedAt: string;
  project: { id: string; name: string };
  assignee: TaskMemberSummary | null;
  createdBy: TaskMemberSummary | null;
  subTasks?: TaskItem[];
  extensions?: TaskExtension[];
  blocks?: TaskBlock[];
  comments?: TaskComment[];
  delayReasons?: TaskDelayReasonSummary[];
  dependencies?: TaskDependencyLink[];
  dependents?: TaskDependencyLink[];
  attachments?: TaskAttachment[];
}

export interface DelayReviewQueueItem extends TaskDelayReasonSummary {
  taskId: string;
  taskTitle: string;
  originalDeadline: string;
  currentDeadline: string;
  daysOverdue: number;
  isBlocked: boolean;
  project: { id: string; name: string };
  routedToType: 'MANAGER' | 'COMPANY_ADMIN_FALLBACK';
  assignedManager: TaskMemberSummary | null;
}

export interface UnexplainedDelayedTask {
  taskId: string;
  taskTitle: string;
  originalDeadline: string;
  daysOverdue: number;
  isBlocked: boolean;
  project: { id: string; name: string };
  assignee: TaskMemberSummary | null;
  routedToType: 'MANAGER' | 'COMPANY_ADMIN_FALLBACK';
}

export interface DelayReviewQueueResponse {
  summary: {
    pendingReview: number;
    acknowledged: number;
    unexplainedDelayed: number;
  };
  reviews: DelayReviewQueueItem[];
  unexplainedTasks: UnexplainedDelayedTask[];
}

export interface OverdueTaskDetail {
  taskId: string;
  title: string;
  projectId: string;
  projectName: string;
  originalDeadline: string;
  currentDeadline: string;
  daysOverdue: number;
  isBlocked: boolean;
}

export interface OverdueEmployeeReport {
  employee: TaskMemberSummary;
  overdueCount: number;
  averageDaysOverdue: number;
  oldestOverdueTask: OverdueTaskDetail;
  tasks: OverdueTaskDetail[];
}

export interface OverduePendingResponse {
  totalOverdueTasks: number;
  employeesWithOverdue: number;
  employees: OverdueEmployeeReport[];
}

export interface PerformanceSettingsMeta {
  earlyCompletionHours: number;
  weightBeforeTime: number;
  weightOnTime: number;
  weightDelayed: number;
  minTasksForRanking: number;
}

export interface EmployeePerformanceItem {
  employee: TaskMemberSummary;
  totalTasks: number;
  earlyCompletions: number;
  onTimeCompletions: number;
  delayedTasks: number;
  completedCount: number;
  currentlyOverdueCount: number;
  pctBeforeTime: number;
  pctOnTime: number;
  pctDelayed: number;
  delayedWithBlockCount: number;
  totalBlockedHours: number;
}

export interface EmployeePerformanceResponse {
  settings: PerformanceSettingsMeta;
  employees: EmployeePerformanceItem[];
}

export interface LeaderboardEntry extends EmployeePerformanceItem {
  rank: number | null;
  timelinessScore: number;
  meetsMinimumThreshold: boolean;
}

export interface LeaderboardResponse {
  settings: PerformanceSettingsMeta;
  ranked: LeaderboardEntry[];
  unranked: LeaderboardEntry[];
}

export interface PersonalTaskCard {
  id: string;
  projectId: string;
  parentTaskId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  originalDeadline: string;
  currentDeadline: string;
  wasDelayed: boolean;
  isBlocked: boolean;
  activeBlockReason: string | null;
  blockingUser: TaskMemberSummary | null;
  project: { id: string; name: string };
}

export interface BlockingOtherItem {
  blockId: string;
  taskId: string;
  taskTitle: string;
  taskStatus: TaskStatus;
  currentDeadline: string;
  reason: string;
  blockedAt: string;
  project: { id: string; name: string };
  waitingUser: TaskMemberSummary | null;
}

export interface MeDashboardResponse {
  timezone: string;
  summary: {
    myTotal: number;
    overdueCount: number;
    dueTodayCount: number;
    dueThisWeekCount: number;
    blockingOthersCount: number;
    myBlockedCount: number;
  };
  myTasks: PersonalTaskCard[];
  upcomingDeadlines: {
    today: PersonalTaskCard[];
    thisWeek: PersonalTaskCard[];
    later: PersonalTaskCard[];
  };
  overdueTasks: PersonalTaskCard[];
  blockingOthers: BlockingOtherItem[];
  myBlockedTasks: PersonalTaskCard[];
}

export interface CalendarTaskItem {
  id: string;
  projectId: string;
  parentTaskId: string | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  isBlocked: boolean;
  wasDelayed: boolean;
  currentDeadline: string;
  originalDeadline: string;
  localDateKey: string;
  localTimeLabel: string;
  activeBlockReason: string | null;
  project: { id: string; name: string };
  assignee: TaskMemberSummary | null;
}

export interface MeCalendarResponse {
  timezone: string;
  items: CalendarTaskItem[];
}

export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'TASK_URGENT'
  | 'TASK_STATUS_CHANGED'
  | 'TASK_COMPLETED'
  | 'TASK_UNASSIGNED'
  | 'COMMENT_ADDED'
  | 'DEADLINE_APPROACHING'
  | 'TASK_DELAYED'
  | 'DEADLINE_EXTENDED'
  | 'TASK_BLOCKED'
  | 'BLOCKER_RESOLVED'
  | 'DELAY_REASON_SUBMITTED'
  | 'DELAY_REASON_ACKNOWLEDGED'
  | 'DAILY_TASK_SUMMARY';

export type PushPlatform = 'ANDROID_FCM' | 'WEB_PUSH' | 'IOS_APNS';

export interface PushConfig {
  webPushEnabled: boolean;
  vapidPublicKey: string | null;
  fcmEnabled: boolean;
}

export interface PushDeviceSummary {
  id: string;
  platform: PushPlatform;
  deviceLabel: string | null;
  isActive: boolean;
  lastUsedAt: string;
}

export interface NotificationPreference {
  pushEnabled: boolean;
  webPushEnabled: boolean;
  urgentOnly: boolean;
  mutedTypes: NotificationType[];
  devices: PushDeviceSummary[];
}

export interface PushTestResponse {
  sentCount: number;
  failedCount: number;
  totalDevices: number;
}

export interface IntegrationClientSummary {
  id: string;
  clientId: string;
  name: string;
  companyId: string;
  companyName?: string;
  defaultProjectId: string | null;
  allowedScopes: string[];
  audience: string;
  status: RecordStatus;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface IntegrationClientCredentials extends IntegrationClientSummary {
  clientSecret: string;
  tokenEndpoint: string;
}

export interface NotificationItem {
  id: string;
  companyId: string;
  recipientMembershipId: string;
  type: NotificationType;
  entityType: string;
  entityId: string;
  title: string;
  body: string;
  payload: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsListResponse {
  unreadCount: number;
  items: NotificationItem[];
}

export interface TriggerDailySummaryResponse {
  sentCount: number;
}

export interface PlatformCompanyHealth {
  companyId: string;
  name: string;
  slug: string;
  status: RecordStatus;
  membersCount: number;
  projectsCount: number;
  tasksCount: number;
  delayedCount: number;
  blockedCount: number;
}

export interface PlatformOverview {
  totalCompanies: number;
  activeCompanies: number;
  totalUsers: number;
  activeUsers: number;
  totalProjects: number;
  totalTasks: number;
  delayedTasks: number;
  blockedTasks: number;
  pendingDelayReviews: number;
  companies: PlatformCompanyHealth[];
}

export interface PlatformUserMembership {
  membershipId: string;
  companyId: string;
  companyName: string;
  role: CompanyRole;
  status: RecordStatus;
  crmPermissions?: string[];
  crmPreset?: string | null;
}

export interface PlatformUserItem {
  id: string;
  email: string;
  fullName: string;
  timezone: string;
  isSuperAdmin: boolean;
  status: RecordStatus;
  lastLoginAt: string | null;
  createdAt: string;
  memberships: PlatformUserMembership[];
}

export interface TaskDashboardSummary {
  total: number;
  unassigned: number;
  inProgress: number;
  completed: number;
  delayed: number;
  blocked: number;
}

export interface TaskDashboardResponse {
  summary: TaskDashboardSummary;
  tasks: TaskItem[];
}

export type LeadSource = 'WEB' | 'REFERRAL' | 'EVENT' | 'OUTBOUND' | 'ADS' | 'OTHER';
export type LeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'PROPOSAL'
  | 'WON'
  | 'LOST'
  | 'ARCHIVED';
export type EventType =
  | 'WEBINAR'
  | 'CONFERENCE'
  | 'MEETUP'
  | 'INTERNAL'
  | 'EXHIBITION';
export type EventStatus = 'UPCOMING' | 'LIVE' | 'PAST' | 'CANCELLED';

export interface LeadMemberRef {
  id: string;
  designation: string | null;
  user: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface LeadItem {
  id: string;
  companyId: string;
  eventId: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  countryCode: string | null;
  country: string | null;
  state: string | null;
  companyName: string | null;
  eventName: string | null;
  source: LeadSource;
  status: LeadStatus;
  value: number | null;
  currency: string;
  ownerMembershipId: string | null;
  alternativeContact?: { name?: string; email?: string; phone?: string } | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  owner: LeadMemberRef | null;
  coAssignees: Array<{ id: string; membershipId: string; membership: LeadMemberRef }>;
  event: { id: string; name: string; status?: EventStatus; startsAt?: string } | null;
  _count?: { tasks: number; notes: number; followUps: number };
}

export interface LeadsListResponse {
  items: LeadItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface LeadDetailResponse extends LeadItem {
  notes: Array<{
    id: string;
    text: string;
    createdAt: string;
    author: LeadMemberRef | null;
  }>;
  meetingNotes: Array<{
    id: string;
    title: string;
    transcript: string;
    heldAt: string;
    createdAt: string;
    author: LeadMemberRef | null;
  }>;
  files: Array<{
    id: string;
    fileName: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: string;
    uploadedBy: LeadMemberRef | null;
  }>;
  followUps: Array<{
    id: string;
    scheduledAt: string;
    note: string;
    completedAt: string | null;
    createdAt: string;
    createdBy: LeadMemberRef | null;
  }>;
  activities: Array<{
    id: string;
    actorName: string;
    type: string;
    message: string;
    createdAt: string;
  }>;
  tasks: Array<{
    id: string;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    currentDeadline: string;
    isBlocked: boolean;
    project: { id: string; name: string } | null;
    assignee: LeadMemberRef | null;
  }>;
}

export interface CrmEventItem {
  id: string;
  companyId: string;
  ownerMembershipId: string | null;
  name: string;
  description: string | null;
  type: EventType;
  status: EventStatus;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  capacity: number;
  attendees: number;
  interestedCount: number;
  finalizedCount: number;
  leadsCaptured: number;
  wonLeads: number;
  owner: { id: string; user: { id: string; fullName: string; email: string } } | null;
}

export interface CrmDashboardKpis {
  totalLeads: number;
  wonLeads: number;
  pipelineValue: number;
  wonValue: number;
  conversionRate: number;
  activeLeadTasks: number;
  currency: string;
}

export interface CrmTrendPoint {
  date: string;
  created: number;
  won: number;
  value: number;
}

export interface CrmReportsResponse {
  pipeline: Array<{ status: string; count: number; value: number }>;
  sources: Array<{ source: string; count: number; won: number; value: number }>;
  teamPerformance: Array<{
    ownerMembershipId: string;
    ownerName: string;
    total: number;
    won: number;
    value: number;
  }>;
  eventConversion: Array<{
    id: string;
    name: string;
    status: string;
    attendees: number;
    leadsCaptured: number;
    interestedCount: number;
    finalizedCount: number;
  }>;
}

export interface GlobalSearchResponse {
  leads: Array<{
    id: string;
    name: string;
    companyName: string | null;
    status: LeadStatus;
    value: number | null;
    currency: string;
  }>;
  tasks: Array<{
    id: string;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    project: { name: string } | null;
  }>;
  users: Array<{
    id: string;
    role: CompanyRole;
    designation: string | null;
    user: { id: string; fullName: string; email: string };
  }>;
}
