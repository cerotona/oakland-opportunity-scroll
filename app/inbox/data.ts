import { eq, inArray, or } from "drizzle-orm";
import { getDb } from "../../db";
import { appUsers, studentConnections, studentMessages, studentReports } from "../../db/schema";

export async function clearStudentInbox(db: ReturnType<typeof getDb>, userId: string) {
  const connections = await db.select({ id: studentConnections.id }).from(studentConnections)
    .where(or(eq(studentConnections.studentAId, userId), eq(studentConnections.studentBId, userId)));
  const ids = connections.map(item => item.id);
  if (ids.length) {
    await db.delete(studentMessages).where(inArray(studentMessages.connectionId, ids));
    await db.delete(studentReports).where(inArray(studentReports.connectionId, ids));
    await db.delete(studentConnections).where(inArray(studentConnections.id, ids));
  }
  await db.update(appUsers).set({ peerCode: null }).where(eq(appUsers.userId, userId));
}
