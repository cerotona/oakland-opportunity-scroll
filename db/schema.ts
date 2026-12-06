import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const studentProfiles = sqliteTable("student_profiles", {
  userId: text("user_id").primaryKey(),
  age: integer("age").notNull(),
  grade: text("grade").notNull(),
  gpaHundredths: integer("gpa_hundredths"),
  gpaType: text("gpa_type").notNull().default("unweighted"),
  oaklandResident: integer("oakland_resident", { mode: "boolean" }).notNull(),
  interestsJson: text("interests_json").notNull().default("[]"),
  preferredType: text("preferred_type").notNull().default("both"),
  savedIdsJson: text("saved_ids_json").notNull().default("[]"),
  updatedAt: text("updated_at").notNull(),
});

export const appUsers = sqliteTable("app_users", {
  userId: text("user_id").primaryKey(),
  role: text("role").notNull(),
  displayName: text("display_name").notNull(),
  shareCode: text("share_code").unique(),
  peerCode: text("peer_code").unique(),
  createdAt: text("created_at").notNull(),
});

export const recommendations = sqliteTable("recommendations", {
  id: text("id").primaryKey(),
  teacherUserId: text("teacher_user_id").notNull(),
  studentUserId: text("student_user_id").notNull(),
  opportunityId: text("opportunity_id").notNull(),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull(),
});

export const studentConnections = sqliteTable("student_connections", {
  id: text("id").primaryKey(),
  studentAId: text("student_a_id").notNull(),
  studentBId: text("student_b_id").notNull(),
  requestedById: text("requested_by_id").notNull(),
  status: text("status").notNull().default("pending"),
  blockedById: text("blocked_by_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, table => [
  uniqueIndex("student_connections_pair_unique").on(table.studentAId, table.studentBId),
  index("student_connections_a_idx").on(table.studentAId),
  index("student_connections_b_idx").on(table.studentBId),
]);

export const studentMessages = sqliteTable("student_messages", {
  id: text("id").primaryKey(),
  connectionId: text("connection_id").notNull(),
  senderId: text("sender_id").notNull(),
  body: text("body").notNull(),
  createdAt: text("created_at").notNull(),
}, table => [
  index("student_messages_connection_created_idx").on(table.connectionId, table.createdAt),
]);

export const studentReports = sqliteTable("student_reports", {
  id: text("id").primaryKey(),
  connectionId: text("connection_id").notNull(),
  reporterId: text("reporter_id").notNull(),
  reportedUserId: text("reported_user_id").notNull(),
  messageId: text("message_id"),
  reason: text("reason").notNull(),
  details: text("details").notNull().default(""),
  createdAt: text("created_at").notNull(),
});

export const writingDrafts = sqliteTable("writing_drafts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  opportunityId: text("opportunity_id").notNull(),
  prompt: text("prompt").notNull().default(""),
  format: text("format").notNull(),
  body: text("body").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, table => [
  index("writing_drafts_user_idx").on(table.userId),
]);

export const applicationTracker = sqliteTable("application_tracker", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  opportunityId: text("opportunity_id").notNull(),
  status: text("status").notNull().default("interested"),
  deadline: text("deadline"),
  notes: text("notes").notNull().default(""),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, table => [
  uniqueIndex("application_tracker_user_opportunity_unique").on(table.userId, table.opportunityId),
  index("application_tracker_user_deadline_idx").on(table.userId, table.deadline),
]);

export const counselorAccess = sqliteTable("counselor_access", {
  userId: text("user_id").primaryKey(),
  publicId: text("public_id").notNull().unique(),
  displayName: text("display_name").notNull(),
  role: text("role").notNull(),
});

export const counselorPostings = sqliteTable("counselor_postings", {
  id: text("id").primaryKey(),
  authorId: text("author_id").notNull(),
  title: text("title").notNull(),
  organization: text("organization").notNull(),
  type: text("type").notNull(),
  summary: text("summary").notNull(),
  eligibility: text("eligibility").notNull(),
  offer: text("offer").notNull(),
  location: text("location").notNull(),
  url: text("url").notNull(),
  minAge: integer("min_age").notNull(),
  maxAge: integer("max_age").notNull(),
  deadline: text("deadline").notNull(),
  createdAt: text("created_at").notNull(),
  archivedAt: text("archived_at"),
}, table => [
  index("counselor_public_idx").on(table.archivedAt, table.deadline, table.createdAt),
  index("counselor_author_idx").on(table.authorId, table.createdAt),
]);

export const counselorFollows = sqliteTable("counselor_follows", {
  studentId: text("student_id").notNull(),
  counselorPublicId: text("counselor_public_id").notNull().references(() => counselorAccess.publicId, { onDelete: "cascade" }),
}, t => [primaryKey({ columns: [t.studentId,t.counselorPublicId] })]);

export const verifiedSchoolMemberships = sqliteTable("verified_school_memberships", {
  userId: text("user_id").primaryKey(),
  schoolId: text("school_id").notNull(),
});
export const gpaShares = sqliteTable("gpa_shares", {
  studentId: text("student_id").notNull(),
  counselorPublicId: text("counselor_public_id").notNull().references(() => counselorAccess.publicId, { onDelete: "cascade" }),
  schoolId: text("school_id").notNull(),
}, t => [primaryKey({ columns:[t.studentId,t.counselorPublicId] }),index("gpa_shares_counselor_idx").on(t.counselorPublicId,t.schoolId)]);
