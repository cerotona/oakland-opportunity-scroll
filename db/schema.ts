import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const studentProfiles = sqliteTable("student_profiles", {
  userId: text("user_id").primaryKey(),
  age: integer("age").notNull(),
  grade: text("grade").notNull(),
  gpaHundredths: integer("gpa_hundredths"),
  oaklandResident: integer("oakland_resident", { mode: "boolean" }).notNull(),
  interestsJson: text("interests_json").notNull().default("[]"),
  preferredType: text("preferred_type").notNull().default("both"),
  savedIdsJson: text("saved_ids_json").notNull().default("[]"),
  updatedAt: text("updated_at").notNull(),
});
