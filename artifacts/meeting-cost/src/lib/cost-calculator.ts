export function calculateIndividualCost(hourlyCost: number, durationMinutes: number): number {
  return (hourlyCost / 60) * durationMinutes;
}

export function calculateTotalCost(participants: Array<{ hourlyCost: number }>, durationMinutes: number): number {
  return participants.reduce((total, p) => {
    return total + calculateIndividualCost(p.hourlyCost, durationMinutes);
  }, 0);
}

export interface Recommendation {
  score: number;
  text: string;
  badge: "destructive" | "warning" | "success" | "neutral";
}

export function getMeetingRecommendation(
  participants: any[],
  durationMinutes: number,
  agenda: string,
  totalCost: number
): Recommendation | null {
  if (participants.length === 0) return null;

  if (!agenda || agenda.trim() === "") {
    return {
      score: 20,
      text: "Meeting is NOT recommended. No agenda provided.",
      badge: "destructive"
    };
  }

  if (totalCost > 1000 && agenda.length < 50) {
    return {
      score: 35,
      text: "Consider email/Slack instead. High cost with brief agenda.",
      badge: "warning"
    };
  }

  if (participants.length > 10) {
    return {
      score: 50,
      text: "Large meeting size. Ensure all participants are necessary.",
      badge: "warning"
    };
  }

  if (durationMinutes > 90) {
    return {
      score: 55,
      text: "Long meeting. Consider splitting into shorter sessions.",
      badge: "warning"
    };
  }

  const score = Math.min(90, 70 + Math.floor(agenda.length / 50) * 5);
  
  return {
    score,
    text: "Meeting looks reasonable.",
    badge: "success"
  };
}
