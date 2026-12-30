import type { Criterion, Role } from "../shared.ts";

type Evaluation = {
  teamId: string;
  status: "DRAFT" | "SUBMITTED";
  roleUsed: EvaluatorRole;
  scores: Record<string, number>;
};

type Hackathon = {
  evaluationCriteria: Criterion[];
  evaluationSettings: {
    enabledRoles: EvaluatorRole[];
    roleWeights: Partial<Record<EvaluatorRole, number>>;
  };
  teams: { id: string; name: string; number?: number }[];
  evaluations: Evaluation[];
};

type EvaluatorRole = Extract<Role, "MENTOR" | "JUDGE" | "PARTICIPANT">;

export type RankingRow = {
  teamId: string;
  teamName: string;
  finalScore: number;
  roleScores: Partial<Record<EvaluatorRole, number>>;
  evaluationsCount: number;
};

function getEvaluationScore(hackathon: Hackathon, evaluation: Evaluation) {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const criterion of hackathon.evaluationCriteria) {
    const rawScore = evaluation.scores[criterion.id];

    if (typeof rawScore !== "number") {
      continue;
    }

    weightedSum += rawScore * criterion.weight;
    totalWeight += criterion.weight;
  }

  return totalWeight > 0 ? weightedSum / totalWeight : 0;
}

export function calculateRanking(hackathon: Hackathon): RankingRow[] {
  return hackathon.teams
    .map((team) => {
      const submitted = hackathon.evaluations.filter(
        (evaluation) =>
          evaluation.teamId === team.id &&
          evaluation.status === "SUBMITTED" &&
          hackathon.evaluationSettings.enabledRoles.includes(evaluation.roleUsed) &&
          hackathon.evaluationCriteria.every(
            ({ id }) =>
              Object.hasOwn(evaluation.scores, id) &&
              Number.isFinite(evaluation.scores[id]) &&
              evaluation.scores[id] >= 1 &&
              evaluation.scores[id] <= 5,
          ),
      );
      const roleScores: Partial<Record<EvaluatorRole, number>> = {};

      for (const role of hackathon.evaluationSettings.enabledRoles) {
        const evaluationsForRole = submitted.filter((evaluation) => evaluation.roleUsed === role);
        if (evaluationsForRole.length === 0) {
          continue;
        }

        roleScores[role] =
          evaluationsForRole.reduce(
            (sum, evaluation) => sum + getEvaluationScore(hackathon, evaluation),
            0,
          ) / evaluationsForRole.length;
      }

      let weightedSum = 0;
      let totalWeight = 0;

      for (const [role, score] of Object.entries(roleScores) as Array<[EvaluatorRole, number]>) {
        const weight = hackathon.evaluationSettings.roleWeights[role] ?? 0;
        weightedSum += score * weight;
        totalWeight += weight;
      }

      return {
        teamId: team.id,
        teamName: team.number ? `#${team.number} ${team.name}` : team.name,
        finalScore: totalWeight > 0 ? weightedSum / totalWeight : 0,
        roleScores,
        evaluationsCount: submitted.length,
      };
    })
    .sort((a, b) => b.finalScore - a.finalScore || a.teamName.localeCompare(b.teamName));
}
