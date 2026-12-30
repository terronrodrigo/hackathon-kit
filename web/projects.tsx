import React, { useState } from "react";
import { Check, ClipboardCheck, FileText, Flag, FolderOpen, Save, Send, Users } from "lucide-react";
import type { Criterion, Project, Team, View, Vote } from "../shared";
import {
  Empty,
  External,
  Modal,
  NoteField,
  ProjectInfo,
  Submit,
  Timestamp,
  UrlField,
  useUI,
} from "./ui";

export function Participant({ data, open }: { data: View; open: boolean }) {
  const { t } = useUI();
  const team = data.teams.find((team) => team.id === data.me.teamId);
  if (!team) return <Empty icon={Users}>{t("No team assigned", "Nenhuma equipe atribuída")}</Empty>;
  return (
    <div className="columns" key={team.id}>
      <div>
        <div className="bar heading">
          <h2>{t("Project submission", "Envio do projeto")}</h2>
          {team.project && (
            <small className="success">
              <Check size={16} />
              {t("Submitted", "Enviado")} <Timestamp time={team.project.submittedAt} />
            </small>
          )}
        </div>
        {team.locked && team.project ? (
          <>
            <p className="muted">
              {t(
                "Judging has started. This submission is locked.",
                "A avaliação começou. Esta entrega está bloqueada para edição.",
              )}
            </p>
            <ProjectInfo project={team.project} />
          </>
        ) : (
          <ProjectForm project={team.project} open={open} />
        )}
      </div>
      <aside>
        <div className="heading">
          <h2>
            <Users size={19} />
            {team.name}
          </h2>
          <p className="muted">{team.challenge}</p>
        </div>
        {team.members.length > 0 && <p>{team.members.join(", ")}</p>}
        <hr />
        <Checkpoint team={team} open={open} />
      </aside>
    </div>
  );
}

function ProjectForm({ project, open }: { project: Project | null; open: boolean }) {
  const { t, run, busy } = useUI();
  const [draft, setDraft] = useState<Omit<Project, "submittedAt"> | null>(null);
  const { description, solutionUrl, repositoryUrl } = draft ??
    project ?? { description: "", solutionUrl: "", repositoryUrl: "" };
  const fields = { description, solutionUrl, repositoryUrl };
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          open &&
          (await run(
            {
              action: "submit",
              description: description.trim(),
              solutionUrl: solutionUrl.trim(),
              repositoryUrl: repositoryUrl.trim(),
            },
            t("Project submitted", "Projeto enviado"),
          ))
        )
          setDraft(null);
      }}
    >
      <fieldset className="stack" disabled={busy || !open}>
        <NoteField
          label={t("Project description", "Descrição do projeto")}
          required
          rows={7}
          value={description}
          onChange={(description) => setDraft({ ...fields, description })}
        />
        <UrlField
          label={t("Solution URL", "URL da solução")}
          value={solutionUrl}
          onChange={(solutionUrl) => setDraft({ ...fields, solutionUrl })}
        />
        <UrlField
          label={t("Repository URL (optional)", "URL do repositório (opcional)")}
          required={false}
          value={repositoryUrl}
          onChange={(repositoryUrl) => setDraft({ ...fields, repositoryUrl })}
        />
        <div className="bar">
          <div className="actions">
            {project && (
              <>
                <External url={project.solutionUrl}>{t("Solution", "Solução")}</External>
                <External url={project.repositoryUrl}>{t("Repository", "Repositório")}</External>
              </>
            )}
          </div>
          <Submit icon={Send} disabled={!description.trim() || !solutionUrl.trim()}>
            {project ? t("Update project", "Atualizar projeto") : t("Submit project", "Enviar projeto")}
          </Submit>
        </div>
      </fieldset>
    </form>
  );
}

function Checkpoint({ team, open }: { team: Team; open: boolean }) {
  const { t, busy, run } = useUI();
  const [draft, setDraft] = useState<string | null>(null);
  const checkpoint = draft ?? team.checkpoint;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          open &&
          (await run(
            { action: "checkpoint", checkpoint: checkpoint.trim() },
            t("Checkpoint saved", "Checkpoint salvo"),
          ))
        )
          setDraft(null);
      }}
    >
      <fieldset disabled={!open || busy} className="stack">
        <NoteField label="Checkpoint" value={checkpoint} onChange={setDraft} required />
        <div>
          <Submit icon={Flag} disabled={!checkpoint.trim()}>
            {t("Save checkpoint", "Salvar checkpoint")}
          </Submit>
        </div>
      </fieldset>
    </form>
  );
}

export function Judging({ data }: { data: View }) {
  const { t, clear } = useUI();
  const teams = data.teams.filter((team) => team.project);
  const [selected, setSelected] = useState<string>();
  const team = teams.find((team) => team.id === selected);
  const votes = new Map(data.votes.map((vote) => [vote.teamId, vote]));
  return (
    <>
      <h2 className="heading">{t("Submitted projects", "Projetos enviados")}</h2>
      {!teams.length && (
        <Empty icon={FolderOpen}>{t("No projects submitted yet", "Nenhum projeto enviado ainda")}</Empty>
      )}
      {teams.map((team) => {
        const voted = votes.has(team.id);
        return (
          <div className="row bar" key={team.id}>
            <div className="line">
              <span className={"tile " + (voted ? "MENTOR" : "")}>
                {voted ? <Check size={20} /> : <FileText size={20} />}
              </span>
              <div>
                <strong>{team.name}</strong>
                <small>{team.challenge}</small>
              </div>
            </div>
            <button
              type="button"
              className={voted ? "" : "primary"}
              onClick={() => {
                clear();
                setSelected(team.id);
              }}
            >
              <ClipboardCheck size={16} />
              {voted ? t("Edit vote", "Editar voto") : t("Review project", "Avaliar projeto")}
            </button>
          </div>
        );
      })}
      {team?.project && (
        <Modal title={team.name} wide close={() => setSelected(undefined)}>
          <p>{team.challenge}</p>
          <ProjectInfo project={team.project} />
          <VoteForm
            teamId={team.id}
            criteria={data.event.criteria}
            vote={votes.get(team.id)}
            close={() => setSelected(undefined)}
          />
        </Modal>
      )}
    </>
  );
}

function VoteForm({
  teamId,
  criteria,
  vote,
  close,
}: {
  teamId: string;
  criteria: Criterion[];
  vote?: Vote;
  close: () => void;
}) {
  const { t, run, busy } = useUI();
  const [scores, setScores] = useState<Record<string, number>>(vote?.scores ?? {});
  const [feedback, setFeedback] = useState(vote?.feedback ?? "");
  if (!criteria.length)
    return <Empty icon={ClipboardCheck}>{t("No criteria defined", "Nenhum critério definido")}</Empty>;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await run(
            { action: "vote", teamId, scores, feedback: feedback.trim() },
            t("Vote saved", "Voto salvo"),
          )
        )
          close();
      }}
    >
      <fieldset disabled={busy} className="stack">
        {criteria.map(({ id, name, weight }) => (
          <div key={id} className="bar" role="group" aria-label={name}>
            <div>
              <strong>{name}</strong>
              <small>
                {t("Weight", "Peso")}: {weight}
              </small>
            </div>
            <div className="rating">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name={"score-" + id}
                    value={value}
                    required
                    checked={scores[id] === value}
                    onChange={() => setScores({ ...scores, [id]: value })}
                  />
                  <span>{value}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
        <NoteField
          label={t("Feedback", "Comentários")}
          value={feedback}
          onChange={setFeedback}
          rows={3}
        />
        <div className="end">
          <Submit icon={Save}>
            {vote ? t("Update vote", "Atualizar voto") : t("Submit vote", "Enviar voto")}
          </Submit>
        </div>
      </fieldset>
    </form>
  );
}
