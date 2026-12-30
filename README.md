# Hackathon Kit

**The open-source platform to run hackathons.**

[Português (Brasil)](README.pt-BR.md) · [Operations](docs/operations.md) · [Roadmap](ROADMAP.md) · [Security](SECURITY.md)

[Product tour](https://terronrodrigo.github.io/hackathon-kit/) · [Contribute](CONTRIBUTING.md) · [Build checks](https://github.com/terronrodrigo/hackathon-kit/actions/workflows/verify.yml)

**Public beta · Use synthetic data only.** Hackathon Kit uses the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`). No external service account is required.

Organizers can run a small event from team formation through judging. Teams work on a shared submission, mentors manage their own schedules, and judges review the projects that have actually been delivered. The dashboard is available in English and Brazilian Portuguese.

## Try the demo

Install Git, Docker and Compose v2. In a terminal, run:

```sh
git clone https://github.com/terronrodrigo/hackathon-kit.git
cd hackathon-kit
docker compose up --build demo
```

Open [localhost:3000](http://localhost:3000) using this exact origin. Use fictional data only. The demo profile picker grants access to every role; keep it local. All changes disappear on process restart. Stop it before starting the persistent service.

1. Choose **Sky**. Submit a description and an HTTPS solution URL for Open Studio. A repository URL is optional. Book the first available slot with Taylor under Mentoring.
2. Log out and choose **Taylor**. Add a meeting link to the booking. Use **Kim** to confirm the same booking appears for a teammate. Download the calendar file for a personal reminder. Changes and cancellations do not update downloaded files.
3. Choose **Jordan**. Review Open Studio, score all criteria and submit. The first vote locks that project's content.
4. Choose **Morgan**. Open **Judging & ranking**. Check the vote count, the weighted score and the judge's progress. Replacing a vote does not increment the count.
5. Under **Teams**, filter the event by missing checkpoints, missing projects or no mentoring bookings. Search within a filter to find a team. A booking is not proof of attendance.

The demo starts with three teams, two submitted projects, two mentors and two judges. Example URLs are placeholders. Use Refresh after another user makes a change.

## Run without Docker

Node.js 24.x, version 24.13 or later, and npm:

```sh
npm ci --ignore-scripts
npm run build
npm run demo
```

To work with persistent **test** data instead, stop the demo, then run:

```sh
npm run bootstrap -- "Community Sprint" "Education" "Climate"
npm start
```

Sign in with the one-time organizer token printed by the first command. Do not paste it into a URL, issue or shared terminal log. Create a team before inviting its participants. Tokens must be shared privately; the server sends no emails. For Docker persistence, returning users, configuration, privacy and recovery, read [Operations](docs/operations.md).

## Scope and limits

- React and Vite serve a browser workspace from the same origin as a TypeScript HTTP server. A single Node process stores events separately in SQLite. This preview has no production database connector.
- Checkpoints are text. Submissions are links, not file uploads. The three criteria are Impact (40%), Execution (35%) and Originality (25%). Judges have equal weight. Only organizers can see the running ranking.
- This is a selective extraction, not a drop-in upgrade. It does not include email, calendar delivery, attachments, certificates, payment processing or migration of existing events. Do not use it for a live event without the [release checks](docs/release.md).

## Project

[Contribute](CONTRIBUTING.md) · [Design and deployment](docs/operations.md) · [Community and commercial boundary](docs/open-core.md)

Run `npm run check`, `npm run typecheck`, `npm test` and `npm run build` in a clean folder. The verification workflow has no production credentials or deployment step.

## License and source

The build writes `/source.zip`, `/LICENSE.txt` and `/NOTICE.txt`. The footer links to all three even before login. The archive includes build inputs, setup scripts and tests. It excludes operator data. Rebuild after changes, serve the archive alongside the running version, and verify it before allowing network access. Third-party components retain their own terms. See [release checks](docs/release.md).
