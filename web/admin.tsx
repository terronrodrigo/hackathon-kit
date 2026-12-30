import React, { useState } from "react";
import {
  Check,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Flag,
  FolderOpen,
  KeyRound,
  Plus,
  Save,
  Search,
  Settings2,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { getTeamProgress, teamProgressFilters, type TeamProgressFilter } from "../lib/team-progress.ts";
import type { Person, Role, Team, View } from "../shared";
import { Empty, IconButton, localInput, Modal, ProjectInfo, roleName, Submit, useUI, zone } from "./ui";
import "./admin.css";

export function Settings({ event }: { event: View["event"] }) {
  const { run, t, clear, busy } = useUI();
  const [editing, setEditing] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [open, setOpen] = useState(false);
  const title = t("Event settings", "Configurações do evento");
  return (
    <>
      <button
        disabled={busy}
        onClick={() => {
          clear();
          setDeadline(localInput(event.deadline));
          setOpen(event.open);
          setEditing(true);
        }}
      >
        <Settings2 size={17} />
        {title}
      </button>
      {editing && (
        <Modal title={title} close={() => setEditing(false)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const iso =
                deadline === localInput(event.deadline)
                  ? event.deadline
                  : new Date(deadline).toISOString();
              if (
                await run(
                  { action: "settings", deadline: iso, open },
                  t("Event settings saved", "Configurações salvas"),
                )
              )
                setEditing(false);
            }}
          >
            <label className="field">
              {t("Submission deadline", "Prazo de envio")} ({zone})
              <input
                type="datetime-local"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </label>
            <label className="bar switch">
              {t("Allow submissions until the deadline", "Permitir envios até o prazo")}
              <input
                type="checkbox"
                role="switch"
                checked={open}
                onChange={(e) => setOpen(e.target.checked)}
              />
            </label>
            <div className="end">
              <Submit icon={Save}>{t("Save settings", "Salvar configurações")}</Submit>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function Teams({ data, demo, expired }: { data: View; demo: boolean; expired: boolean }) {
  const { t, clear, busy } = useUI();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TeamProgressFilter>("all");
  const [modal, setModal] = useState<"team" | "invite" | Team | Person | null>(null);
  const close = () => setModal(null);
  const { counts, rows } = getTeamProgress(data, filter, query);
  const submitted = counts.all - counts.missingSubmission;
  const labels = {
    all: t("All teams", "Todas as equipes"),
    missingCheckpoint: t("Missing checkpoint", "Sem checkpoint"),
    missingSubmission: t("Missing submission", "Sem envio"),
    noBookings: t("No bookings", "Sem reservas"),
  };
  return (
    <>
      <div className="bar heading">
        <h2>
          {t("Teams", "Equipes")} <span className="count">{data.teams.length}</span>
        </h2>
        <div className="actions">
          {!demo && (
            <button
              disabled={busy}
              onClick={() => {
                clear();
                setModal("invite");
              }}
            >
              <UserPlus size={16} />
              {t("Invite", "Convidar")}
            </button>
          )}
          <button
            className="primary"
            disabled={busy || expired}
            onClick={() => {
              clear();
              setModal("team");
            }}
          >
            <Plus size={17} />
            {t("Create team", "Criar equipe")}
          </button>
        </div>
      </div>
      {data.teams.length > 0 && (
        <div className="bar filters">
          <label className="search">
            <Search size={17} />
            <input
              type="search"
              aria-label={t("Search teams", "Buscar equipes")}
              placeholder={t("Search teams, members or challenges", "Buscar equipe, membro ou desafio")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="line muted">
            <progress
              value={submitted}
              max={data.teams.length}
              aria-label={t("Projects submitted", "Projetos enviados")}
            />
            {submitted}/{data.teams.length} {t("submitted", "enviados")}
          </div>
          <div className="team-filters" role="group" aria-label={t("Team progress", "Progresso das equipes")}>
            {teamProgressFilters.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                <span>{labels[key]}</span>
                <span className="team-filter-count">{counts[key]}</span>
              </button>
            ))}
          </div>
          <span className="team-sr-only" role="status" aria-atomic="true">
            {t(
              `Teams shown: ${rows.length} of ${counts.all}`,
              `Equipes exibidas: ${rows.length} de ${counts.all}`,
            )}
          </span>
        </div>
      )}
      {!rows.length ? (
        <Empty icon={Users}>
          {counts.all
            ? t("No matching teams", "Nenhuma equipe encontrada")
            : t("No teams yet", "Nenhuma equipe cadastrada")}
        </Empty>
      ) : (
        <>
          <div className="team-grid team-progress-row table-head" aria-hidden="true">
            <span>{t("Team", "Equipe")}</span>
            <span>{t("Challenge", "Desafio")}</span>
            <span>Checkpoint</span>
            <span>{t("Project", "Projeto")}</span>
            <span>{t("Mentoring", "Mentoria")}</span>
          </div>
          {rows.map(({ team, hasCheckpoint, hasBooking }) => (
            <button
              key={team.id}
              className="team-grid team-progress-row row"
              disabled={busy}
              onClick={() => {
                clear();
                setModal(team);
              }}
            >
              <span>
                <strong>{team.name}</strong>
                <small>{team.members.join(", ") || t("No members", "Sem membros")}</small>
              </span>
              <span>{team.challenge}</span>
              <span className={hasCheckpoint ? "success" : "muted"}>
                {hasCheckpoint ? <Check size={16} /> : <Flag size={15} />}
                <span className="team-checkpoint-label">Checkpoint: </span>
                {hasCheckpoint ? t("Saved", "Salvo") : t("Pending", "Pendente")}
              </span>
              <span className={team.project ? "status active" : "status"}>
                {team.project ? t("Submitted", "Enviado") : t("Not submitted", "Sem envio")}
              </span>
              <span className={hasBooking ? "team-booking status active" : "team-booking status"}>
                <span className="team-sr-only">{t("Mentoring: ", "Mentoria: ")}</span>
                {hasBooking ? t("Booked", "Com reserva") : labels.noBookings}
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
        </>
      )}
      {modal === "team" && (
        <NewTeam
          challenges={data.event.challenges}
          expired={expired}
          close={() => {
            setQuery("");
            close();
          }}
        />
      )}
      {!demo && (modal === "invite" || (modal && typeof modal === "object" && "role" in modal)) && (
        <Invite teams={data.teams} close={close} member={modal === "invite" ? undefined : modal} />
      )}
      {modal && typeof modal === "object" && "members" in modal && (
        <Modal title={modal.name} close={close} wide>
          <p>{modal.challenge}</p>
          {demo || !modal.members.length ? (
            <p className="muted">{modal.members.join(", ") || t("No members", "Sem membros")}</p>
          ) : (
            data.people.filter((person) => person.teamId === modal.id).map((person) => (
              <div className="bar row" key={person.id}>
                <span>{person.name} <small>#{person.id.slice(0, 8)}</small></span>
                <IconButton
                  icon={KeyRound}
                  label={t("Reissue invitation", "Reemitir convite") + ": " + person.name + " #" + person.id.slice(0, 8)}
                  disabled={busy}
                  onClick={() => { clear(); setModal(person); }}
                />
              </div>
            ))
          )}
          <hr />
          <h3>Checkpoint</h3>
          <p className="copy">
            {modal.checkpoint || t("No checkpoint saved", "Nenhum checkpoint salvo")}
          </p>
          <hr />
          <h3>{t("Project", "Projeto")}</h3>
          {modal.project ? (
            <ProjectInfo project={modal.project} />
          ) : (
            <Empty icon={FolderOpen}>{t("No submission yet", "Projeto ainda não enviado")}</Empty>
          )}
        </Modal>
      )}
    </>
  );
}

function NewTeam({
  challenges,
  close,
  expired,
}: {
  challenges: string[];
  close: () => void;
  expired: boolean;
}) {
  const { t, run } = useUI();
  const [name, setName] = useState("");
  const [challenge, setChallenge] = useState(challenges[0] ?? "");
  const title = t("Create team", "Criar equipe");
  return (
    <Modal title={title} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run(
              { action: "team", name: name.trim(), challenge },
              t("Team created", "Equipe criada"),
            )
          )
            close();
        }}
      >
        <label className="field">
          {t("Team name", "Nome da equipe")}
          <input
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          {t("Challenge", "Desafio")}
          <select required value={challenge} onChange={(e) => setChallenge(e.target.value)}>
            {challenges.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        {expired && <p role="alert">{t("Registration closed", "Inscrições encerradas")}</p>}
        <div className="end">
          <Submit icon={Plus} disabled={expired || name.trim().length < 2 || !challenge}>
            {title}
          </Submit>
        </div>
      </form>
    </Modal>
  );
}

function Invite({ teams, close, member }: { teams: Team[]; close: () => void; member?: Person }) {
  const { run, t, busy } = useUI();
  const [role, setRole] = useState<Role>(member?.role ?? (teams.length ? "PARTICIPANT" : "MENTOR"));
  const [name, setName] = useState(member?.name ?? "");
  const [teamId, setTeamId] = useState(member?.teamId ?? "");
  const [token, setToken] = useState("");
  const [copy, setCopy] = useState<"ready" | "copied" | "failed">("ready");
  const participant = role === "PARTICIPANT";
  async function copyToken() {
    try {
      await navigator.clipboard.writeText(token);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }
  return (
    <Modal
      title={token ? t("Invitation token", "Token de convite") : member
        ? t("Reissue invitation?", "Reemitir convite?") : t("Invite someone", "Convidar pessoa")}
      close={close}
    >
      {token ? (
        <div className="stack">
          <strong>
            {name} ({roleName(role, t)})
            {member && " #" + member.id.slice(0, 8)}
          </strong>
          <p>
            {t(
              "Share this single-use token privately. It won’t be shown again.",
              "Envie este token de uso único em privado. Ele não será exibido novamente.",
            )}
          </p>
          <div className="line">
            <textarea
              className="secret"
              rows={3}
              readOnly
              autoComplete="off"
              spellCheck={false}
              value={token}
              aria-label={t("Invitation token", "Token de convite")}
              onFocus={(e) => e.target.select()}
            />
            <IconButton
              icon={copy === "copied" ? Check : Copy}
              label={t("Copy token", "Copiar token")}
              onClick={copyToken}
            />
          </div>
          <div role="status">
            {copy === "copied" && t("Token copied", "Token copiado")}
            {copy === "failed" &&
              t(
                "Clipboard unavailable. Select the token and copy it manually.",
                "Selecione o token e copie manualmente.",
              )}
          </div>
          <div className="end">
            <button className="primary" onClick={close}>
              {t("Dismiss", "Fechar")}
            </button>
          </div>
        </div>
      ) : member ? (
        <div className="stack">
          <strong>{member.name} #{member.id.slice(0, 8)} · {teams.find((team) => team.id === teamId)?.name}</strong>
          <p>{t(
            "This ends the participant’s session and invalidates any previous invitation. Team submissions and bookings stay intact.",
            "A sessão do participante será encerrada e o convite anterior perderá a validade. As entregas e reservas da equipe serão mantidas.",
          )}</p>
          <div className="end">
            <button disabled={busy} onClick={close}>{t("Cancel", "Cancelar")}</button>
            <button className="primary" disabled={busy} onClick={async () => {
              const result = await run({ action: "reinvite", personId: member.id, teamId });
              if (result?.invite) setToken(result.invite);
            }}>
              <KeyRound size={16} />
              {t("Reissue invitation", "Reemitir convite")}
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const result = await run({
              action: "invite",
              name: name.trim(),
              role,
              ...(participant && { teamId }),
            });
            if (result?.invite) setToken(result.invite);
          }}
        >
          <fieldset className="stack" disabled={busy}>
            <label className="field">
              {t("Name", "Nome")}
              <input
                required
                maxLength={80}
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="field">
              {t("Role", "Função")}
              <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {(["PARTICIPANT", "MENTOR", "JUDGE", "ADMIN"] as const).map((value) => (
                  <option key={value} value={value}>
                    {roleName(value, t)}
                  </option>
                ))}
              </select>
            </label>
            {participant && (
              <label className="field">
                {t("Team", "Equipe")}
                <select required value={teamId} onChange={(e) => setTeamId(e.target.value)}>
                  <option value="">
                    {teams.length
                      ? t("Select a team", "Selecione uma equipe")
                      : t("Create a team first", "Crie uma equipe primeiro")}
                  </option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="end">
              <Submit icon={UserPlus} disabled={!name.trim() || (participant && !teamId)}>
                {t("Create invitation", "Criar convite")}
              </Submit>
            </div>
          </fieldset>
        </form>
      )}
    </Modal>
  );
}

export function Results({ data }: { data: View }) {
  const { t, locale } = useUI();
  return (
    <div className="columns">
      <div>
        <h2 className="heading">
          <Trophy size={19} />
          {t("Ranking", "Classificação")}
        </h2>
        {data.ranking.length ? (
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t("Team", "Equipe")}</th>
                <th>{t("Votes", "Votos")}</th>
                <th>{t("Score", "Nota")}</th>
              </tr>
            </thead>
            <tbody>
              {data.ranking.map((row) => (
                <tr key={row.teamId}>
                  <td>
                    {row.evaluationsCount
                      ? data.ranking.findIndex((item) => item.finalScore === row.finalScore) + 1
                      : "-"}
                  </td>
                  <th scope="row">{row.teamName}</th>
                  <td>{row.evaluationsCount}</td>
                  <td>
                    <strong>
                      {row.evaluationsCount
                        ? row.finalScore.toLocaleString(locale, { maximumFractionDigits: 2 })
                        : "-"}
                    </strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty icon={Trophy}>{t("No results yet", "Sem resultados")}</Empty>
        )}
      </div>
      <aside>
        <h2 className="heading">
          <ClipboardCheck size={19} />
          {t("Judge progress", "Progresso dos jurados")}
        </h2>
        {!data.progress.length && <Empty icon={Users}>{t("No judges yet", "Nenhum jurado")}</Empty>}
        {data.progress.map((judge) => (
          <div className="row judge" key={judge.id}>
            <div className="bar">
              <strong>{judge.name}</strong>
              <span className={judge.done ? "success" : "muted"}>
                {judge.done && <Check size={16} />}
                {judge.completed}/{judge.total}
              </span>
            </div>
            {judge.total > 0 && (
              <progress aria-label={judge.name} max={judge.total} value={judge.completed} />
            )}
          </div>
        ))}
      </aside>
    </div>
  );
}
