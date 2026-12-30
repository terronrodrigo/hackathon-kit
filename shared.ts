export type Role = "ADMIN" | "PARTICIPANT" | "MENTOR" | "JUDGE";
export type Person = { id: string; name: string; role: Role; teamId: string | null };
export type Criterion = { id: string; name: string; weight: number };
export type Project = {
  description: string;
  solutionUrl: string;
  repositoryUrl: string;
  submittedAt: string;
};
export type Team = {
  id: string;
  name: string;
  challenge: string;
  members: string[];
  project: Project | null;
  checkpoint: string;
  locked: boolean;
};
export type Slot = {
  id: string;
  mentor: string;
  startsAt: string;
  endsAt: string;
  status: "OPEN" | "BOOKED";
  teamId: string | null;
  roomUrl: string;
};
export type Vote = { teamId: string; scores: Record<string, number>; feedback: string };
export type View = {
  me: Person;
  event: { name: string; deadline: string; open: boolean; challenges: string[]; criteria: Criterion[] };
  people: Person[];
  teams: Team[];
  slots: Slot[];
  votes: Vote[];
  progress: { id: string; name: string; total: number; completed: number; done: boolean }[];
  ranking: { teamId: string; teamName: string; finalScore: number; evaluationsCount: number }[];
};
export type Session = { demo: boolean; profiles: Person[]; data: View | null; invite?: string };

export type Action =
  | { action: "demo"; id: string }
  | { action: "login"; token: string }
  | { action: "logout" }
  | { action: "invite"; role: Role; name: string; teamId?: string }
  | { action: "reinvite"; personId: string; teamId: string }
  | { action: "team"; name: string; challenge: string }
  | { action: "settings"; deadline: string; open: boolean }
  | { action: "slot"; startsAt: string }
  | { action: "room"; id: string; roomUrl: string }
  | { action: "book" | "cancel"; id: string }
  | { action: "checkpoint"; checkpoint: string }
  | { action: "submit"; description: string; solutionUrl: string; repositoryUrl: string }
  | { action: "vote"; teamId: string; scores: Record<string, number>; feedback: string };
