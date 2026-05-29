import { Router, type IRouter } from "express";
import { eq, desc, ilike, sql } from "drizzle-orm";
import { db, meetingsTable, participantsTable } from "@workspace/db";
import {
  ListMeetingsQueryParams,
  CreateMeetingBody,
  GetMeetingParams,
  DeleteMeetingParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/meetings", async (req, res): Promise<void> => {
  const parsed = ListMeetingsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, limit = 50, offset = 0 } = parsed.data;

  const baseQuery = db
    .select()
    .from(meetingsTable)
    .orderBy(desc(meetingsTable.createdAt))
    .limit(limit)
    .offset(offset);

  const meetings = search
    ? await db
        .select()
        .from(meetingsTable)
        .where(ilike(meetingsTable.title, `%${search}%`))
        .orderBy(desc(meetingsTable.createdAt))
        .limit(limit)
        .offset(offset)
    : await baseQuery;

  res.json(
    meetings.map((m) => ({
      ...m,
      totalCost: parseFloat(m.totalCost as unknown as string),
    })),
  );
});

router.get("/meetings/stats", async (_req, res): Promise<void> => {
  const meetings = await db.select().from(meetingsTable);

  if (meetings.length === 0) {
    res.json({
      totalMeetings: 0,
      totalCost: 0,
      avgCost: 0,
      avgDuration: 0,
      avgParticipants: 0,
      avgEfficiencyScore: 0,
      totalHoursSpent: 0,
      costByMonth: [],
    });
    return;
  }

  const totalMeetings = meetings.length;
  const totalCost = meetings.reduce(
    (sum, m) => sum + parseFloat(m.totalCost as unknown as string),
    0,
  );
  const avgCost = totalCost / totalMeetings;
  const avgDuration =
    meetings.reduce((sum, m) => sum + m.duration, 0) / totalMeetings;
  const avgParticipants =
    meetings.reduce((sum, m) => sum + m.participantCount, 0) / totalMeetings;
  const avgEfficiencyScore =
    meetings.reduce((sum, m) => sum + m.efficiencyScore, 0) / totalMeetings;
  const totalHoursSpent =
    meetings.reduce((sum, m) => sum + m.duration, 0) / 60;

  const monthMap: Record<string, { totalCost: number; meetingCount: number }> =
    {};
  for (const m of meetings) {
    const month = new Date(m.createdAt).toISOString().slice(0, 7);
    if (!monthMap[month]) {
      monthMap[month] = { totalCost: 0, meetingCount: 0 };
    }
    monthMap[month].totalCost += parseFloat(m.totalCost as unknown as string);
    monthMap[month].meetingCount += 1;
  }

  const costByMonth = Object.entries(monthMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({ month, ...data }));

  res.json({
    totalMeetings,
    totalCost,
    avgCost,
    avgDuration,
    avgParticipants,
    avgEfficiencyScore,
    totalHoursSpent,
    costByMonth,
  });
});

router.get("/meetings/:id", async (req, res): Promise<void> => {
  const params = GetMeetingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [meeting] = await db
    .select()
    .from(meetingsTable)
    .where(eq(meetingsTable.id, params.data.id));

  if (!meeting) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }

  const participants = await db
    .select()
    .from(participantsTable)
    .where(eq(participantsTable.meetingId, params.data.id));

  res.json({
    ...meeting,
    totalCost: parseFloat(meeting.totalCost as unknown as string),
    participants: participants.map((p) => ({
      ...p,
      hourlyCost: parseFloat(p.hourlyCost as unknown as string),
      individualCost: parseFloat(p.individualCost as unknown as string),
    })),
  });
});

router.post("/meetings", async (req, res): Promise<void> => {
  const parsed = CreateMeetingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { title, duration, agenda, currency = "USD", participants } = parsed.data;

  const participantCount = participants.length;

  const participantsWithCost = participants.map((p) => ({
    ...p,
    individualCost: (p.hourlyCost / 60) * duration,
  }));

  const totalCost = participantsWithCost.reduce(
    (sum, p) => sum + p.individualCost,
    0,
  );

  const { recommendation, efficiencyScore } = computeRecommendation({
    agenda: agenda ?? "",
    totalCost,
    participantCount,
    duration,
  });

  const [savedMeeting] = await db
    .insert(meetingsTable)
    .values({
      title,
      duration,
      participantCount,
      totalCost: totalCost.toFixed(2),
      agenda: agenda ?? null,
      recommendation,
      efficiencyScore,
      currency,
    })
    .returning();

  await db.insert(participantsTable).values(
    participantsWithCost.map((p) => ({
      meetingId: savedMeeting.id,
      name: p.name,
      role: p.role ?? null,
      hourlyCost: p.hourlyCost.toFixed(2),
      individualCost: p.individualCost.toFixed(2),
    })),
  );

  res.status(201).json({
    ...savedMeeting,
    totalCost: parseFloat(savedMeeting.totalCost as unknown as string),
  });
});

router.delete("/meetings/:id", async (req, res): Promise<void> => {
  const params = DeleteMeetingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(meetingsTable)
    .where(eq(meetingsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }

  res.sendStatus(204);
});

function computeRecommendation(opts: {
  agenda: string;
  totalCost: number;
  participantCount: number;
  duration: number;
}): { recommendation: string; efficiencyScore: number } {
  const { agenda, totalCost, participantCount, duration } = opts;
  const agendaLen = agenda.trim().length;

  if (agendaLen === 0) {
    return {
      recommendation: "Meeting is NOT recommended",
      efficiencyScore: 20,
    };
  }

  if (totalCost > 1000 && agendaLen < 50) {
    return {
      recommendation: "Consider email or Slack instead",
      efficiencyScore: 35,
    };
  }

  if (participantCount > 10) {
    return {
      recommendation: "Large meeting — consider splitting into smaller groups",
      efficiencyScore: 50,
    };
  }

  if (duration > 90) {
    return {
      recommendation: "Long meeting — consider splitting into shorter sessions",
      efficiencyScore: 55,
    };
  }

  const agendaScore = Math.min(agendaLen / 200, 1) * 20;
  const score = Math.round(70 + agendaScore);

  return {
    recommendation: "Meeting looks reasonable",
    efficiencyScore: Math.min(score, 90),
  };
}

export default router;
