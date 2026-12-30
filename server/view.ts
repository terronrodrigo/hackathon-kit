import type { Person, Project, Slot, Team, View } from "../shared.ts";
import { eventInfo, type Actor, type Db } from "./db.ts";
import { getJudgeProgress } from "../lib/judge-progress.ts";
import { calculateRanking } from "../lib/scoring.ts";

export function profiles(db: Db, eventId: string) {
  return db
    .prepare("SELECT id,name,role,teamId FROM people WHERE eventId=? ORDER BY rowid")
    .all(eventId) as Person[];
}

export function view(db: Db, actor: Actor): View {
  const { eventId, ...me } = actor;
  const { id: _, ...event } = eventInfo(db, eventId);
  const admin = me.role === "ADMIN";
  const judge = me.role === "JUDGE";
  const mentor = me.role === "MENTOR";
  const people = profiles(db, eventId);
  const allTeams = db
    .prepare("SELECT id,name,challenge,checkpoint FROM teams WHERE eventId=? ORDER BY rowid")
    .all(eventId) as Pick<Team, "id" | "name" | "challenge" | "checkpoint">[];
  const projects = db
    .prepare(
      "SELECT teamId,description,solutionUrl,repositoryUrl,submittedAt FROM projects WHERE eventId=?",
    )
    .all(eventId) as (Project & { teamId: string })[];
  const byTeam = new Map(projects.map(({ teamId, ...p }) => [teamId, p]));
  const locked = new Set(
    db
      .prepare("SELECT DISTINCT teamId FROM votes WHERE eventId=?")
      .all(eventId)
      .map((row) => row.teamId),
  );
  const slots = judge
    ? []
    : (db
        .prepare(
          `SELECT s.id,p.name AS mentor,s.teamId,s.startsAt,s.endsAt,s.roomUrl,
      CASE WHEN s.teamId IS NULL THEN 'OPEN' ELSE 'BOOKED' END AS status
      FROM slots s JOIN people p ON s.eventId=p.eventId AND s.mentorId=p.id
      WHERE s.eventId=? AND (? OR s.mentorId=? OR (? AND (s.teamId IS NULL OR s.teamId=?)))
      ORDER BY s.startsAt`,
        )
        .all(eventId, +admin, me.id, +(me.role === "PARTICIPANT"), me.teamId) as Slot[]);
  const teams = allTeams
    .filter(
      (t) =>
        admin ||
        (judge && byTeam.has(t.id)) ||
        t.id === me.teamId ||
        (mentor && slots.some((s) => s.teamId === t.id)),
    )
    .map((t) => ({
      ...t,
      members:
        admin || me.teamId === t.id ? people.filter((p) => p.teamId === t.id).map((p) => p.name) : [],
      checkpoint: judge ? "" : t.checkpoint,
      project: mentor ? null : (byTeam.get(t.id) ?? null),
      locked: (admin || t.id === me.teamId) && locked.has(t.id),
    }));
  const evaluations = (
    admin || judge
      ? db
          .prepare(
            `SELECT teamId,judgeId,scores,feedback FROM votes
      WHERE eventId=? AND (? OR judgeId=?)`,
          )
          .all(eventId, +admin, me.id)
      : []
  ).map((row) => ({
    teamId: String(row.teamId),
    evaluatorUserId: String(row.judgeId),
    scores: JSON.parse(String(row.scores)),
    feedback: String(row.feedback),
    roleUsed: "JUDGE" as const,
    status: "SUBMITTED" as const,
  }));
  const submitted = teams.filter((t) => t.project);
  const progress = admin
    ? getJudgeProgress({
        people: people.map((p) => ({ ...p, status: "active", roles: [p.role] })),
        judgeEvaluationAssignments: people
          .filter((p) => p.role === "JUDGE")
          .flatMap((p) => submitted.map((t) => ({ evaluatorUserId: p.id, teamId: t.id }))),
        evaluations,
      })
    : [];
  const ranking = admin
    ? calculateRanking({
        teams: submitted,
        evaluations,
        evaluationCriteria: event.criteria,
        evaluationSettings: { enabledRoles: ["JUDGE"], roleWeights: { JUDGE: 1 } },
      }).filter((r) => r.evaluationsCount > 0)
    : [];
  return {
    me,
    event,
    teams,
    slots,
    progress,
    ranking,
    people: admin
      ? people
      : people.filter((p) => p.id === me.id || (me.teamId && p.teamId === me.teamId)),
    votes: judge
      ? evaluations.map(({ teamId, scores, feedback }) => ({ teamId, scores, feedback }))
      : [],
  };
}
