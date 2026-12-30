type Hackathon = {
  people: { id: string; name: string; status: string; roles: string[] }[];
  judgeEvaluationAssignments: { evaluatorUserId: string; teamId: string }[];
  evaluations: { evaluatorUserId: string; teamId: string; roleUsed: string; status: string }[];
};

export function getJudgeProgress(
  hackathon: Pick<Hackathon, "people" | "judgeEvaluationAssignments" | "evaluations">,
) {
  const assignedByJudge = new Map<string, Set<string>>();
  for (const assignment of hackathon.judgeEvaluationAssignments ?? []) {
    const assigned = assignedByJudge.get(assignment.evaluatorUserId) ?? new Set<string>();
    assigned.add(assignment.teamId);
    assignedByJudge.set(assignment.evaluatorUserId, assigned);
  }

  const submittedByJudge = new Map<string, Set<string>>();
  for (const evaluation of hackathon.evaluations) {
    const judgeId = evaluation.evaluatorUserId;
    if (!judgeId || evaluation.roleUsed !== "JUDGE" || evaluation.status !== "SUBMITTED") continue;
    const submitted = submittedByJudge.get(judgeId) ?? new Set<string>();
    submitted.add(evaluation.teamId);
    submittedByJudge.set(judgeId, submitted);
  }

  return (hackathon.people ?? [])
    .filter((person) => person.status === "active" && person.roles.includes("JUDGE"))
    .map((person) => {
      const targets = assignedByJudge.get(person.id);
      const submitted = submittedByJudge.get(person.id);
      const total = targets?.size ?? 0;
      const completed =
        targets && submitted ? [...targets].filter((teamId) => submitted.has(teamId)).length : 0;
      return {
        id: person.id,
        name: person.name,
        total,
        completed,
        done: total > 0 && completed === total,
      };
    });
}
