CREATE TABLE events (
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  deadline TEXT NOT NULL, open INTEGER NOT NULL CHECK(open IN (0,1)),
  challenges TEXT NOT NULL, criteria TEXT NOT NULL
) STRICT;
CREATE TABLE teams (
  eventId TEXT NOT NULL REFERENCES events(id), id TEXT NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE, challenge TEXT NOT NULL, checkpoint TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(eventId,id), UNIQUE(eventId,name)
) STRICT;
CREATE TABLE people (
  eventId TEXT NOT NULL REFERENCES events(id), id TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('ADMIN','PARTICIPANT','JUDGE','MENTOR')),
  teamId TEXT, PRIMARY KEY(eventId,id),
  CHECK((role='PARTICIPANT')=(teamId IS NOT NULL)),
  FOREIGN KEY(eventId,teamId) REFERENCES teams(eventId,id)
) STRICT;
CREATE TABLE access (
  hash TEXT PRIMARY KEY, personId TEXT NOT NULL REFERENCES people(id),
  kind TEXT NOT NULL CHECK(kind IN ('invite','session')), expires INTEGER NOT NULL,
  UNIQUE(personId,kind)
) STRICT;
CREATE TABLE projects (
  eventId TEXT NOT NULL, teamId TEXT NOT NULL, description TEXT NOT NULL,
  solutionUrl TEXT NOT NULL, repositoryUrl TEXT NOT NULL, submittedAt TEXT NOT NULL,
  PRIMARY KEY(eventId,teamId), FOREIGN KEY(eventId,teamId) REFERENCES teams(eventId,id)
) STRICT;
CREATE TABLE slots (
  eventId TEXT NOT NULL, id TEXT NOT NULL, mentorId TEXT NOT NULL,
  startsAt TEXT NOT NULL, endsAt TEXT NOT NULL, teamId TEXT,
  roomUrl TEXT NOT NULL DEFAULT '', PRIMARY KEY(eventId,id),
  FOREIGN KEY(eventId,mentorId) REFERENCES people(eventId,id),
  FOREIGN KEY(eventId,teamId) REFERENCES teams(eventId,id),
  UNIQUE(eventId,mentorId,startsAt), UNIQUE(eventId,teamId,startsAt)
) STRICT;
CREATE TABLE votes (
  eventId TEXT NOT NULL, teamId TEXT NOT NULL, judgeId TEXT NOT NULL,
  scores TEXT NOT NULL, feedback TEXT NOT NULL, PRIMARY KEY(eventId,teamId,judgeId),
  FOREIGN KEY(eventId,teamId) REFERENCES projects(eventId,teamId),
  FOREIGN KEY(eventId,judgeId) REFERENCES people(eventId,id)
) STRICT;
PRAGMA user_version=1;
