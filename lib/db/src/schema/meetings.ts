import { pgTable, text, serial, integer, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const meetingsTable = pgTable("meetings", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  duration: integer("duration").notNull(),
  participantCount: integer("participant_count").notNull(),
  totalCost: numeric("total_cost", { precision: 12, scale: 2 }).notNull(),
  agenda: text("agenda"),
  recommendation: text("recommendation").notNull(),
  efficiencyScore: integer("efficiency_score").notNull(),
  currency: text("currency").notNull().default("USD"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const participantsTable = pgTable("participants", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull().references(() => meetingsTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  role: text("role"),
  hourlyCost: numeric("hourly_cost", { precision: 10, scale: 2 }).notNull(),
  individualCost: numeric("individual_cost", { precision: 10, scale: 2 }).notNull(),
});

export const insertMeetingSchema = createInsertSchema(meetingsTable).omit({ id: true, createdAt: true });
export type InsertMeeting = z.infer<typeof insertMeetingSchema>;
export type Meeting = typeof meetingsTable.$inferSelect;

export const insertParticipantSchema = createInsertSchema(participantsTable).omit({ id: true });
export type InsertParticipant = z.infer<typeof insertParticipantSchema>;
export type Participant = typeof participantsTable.$inferSelect;
