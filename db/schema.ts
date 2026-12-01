import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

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
