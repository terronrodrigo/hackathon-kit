import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  CodeXml,
  FileCode2,
  FolderOpen,
  KeyRound,
  LoaderCircle,
  LogOut,
  MessagesSquare,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import type { Action, Session, View } from "../shared";
import {
  Empty,
  Feedback,
  IconButton,
  Modal,
  roleName,
  Submit,
  Timestamp,
  UI,
  useUI,
  zone,
  type Interface,
  type Notice,
  type Translate,
} from "./ui";
import { Settings, Teams, Results } from "./admin";
import { Participant, Judging } from "./projects";
import { Mentoring } from "./mentoring";
import "./styles.css";

function App() {
  const [locale, setLocale] = useState<Interface["locale"]>("en");
  const [session, setSession] = useState<Session>();
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [logout, setLogout] = useState(false);
  const pending = useRef(false);
  const t: Translate = (en, pt) => (locale === "en" ? en : pt);
  const clear = () => setNotice(null);
  const data = session?.data;

  async function run(action?: Action, success?: string) {
    if (pending.current) return null;
    pending.current = true;
    setBusy(true);
    clear();
    try {
      const response = await fetch(action ? "/api/action" : "/api/state", {
        cache: "no-store",
        mode: "same-origin",
        redirect: "error",
        referrerPolicy: "same-origin",
        ...(action && {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action),
        }),
      });
      const result: Session | { error: string } = await response.json();
      if (response.status === 401 && data) {
        setSession(session && { ...session, data: null });
        setLogout(false);
      }
      if ("error" in result) {
        setNotice({
          error: true,
          message: t(
            result.error,
            portugueseErrors[result.error] ??
              "Não foi possível concluir a ação. Confira os dados e atualize o painel.",
          ),
        });
        return null;
      }
      if (!response.ok || typeof result.demo !== "boolean" || !("data" in result)) throw new Error();
      // Keep a newly issued credential out of the session and general UI state.
      const { invite, ...next } = result;
      setSession(next);
      if ((action?.action === "invite" || action?.action === "reinvite") && !invite) {
        setNotice({
          error: true,
          message: t(
            "No token returned. Check the invitation before retrying.",
            "Nenhum token recebido. Confira o convite antes de tentar novamente.",
          ),
        });
        return null;
      }
      if (success) setNotice({ error: false, message: success });
      return { invite };
    } catch {
      setNotice({
        error: true,
        message: action
          ? t(
              "Could not confirm the change. Refresh before trying again.",
              "Não foi possível confirmar a alteração. Atualize antes de tentar de novo.",
            )
          : t(
              "Could not load the workspace. Check the connection and try again.",
              "Não foi possível carregar o painel. Confira a conexão e tente de novo.",
            ),
      });
      return null;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    void run();
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = window.setTimeout(clear, 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function signOut() {
    void run({ action: "logout" }).then((ok) => {
      if (ok) setLogout(false);
    });
  }
  return (
    <UI.Provider value={{ locale, t, busy, notice, run, clear }}>
      <header>
        <div className="shell topbar">
          <div className="brand">
            <svg aria-hidden="true" width="34" height="31" viewBox="0 0 40 36" fill="#193fc9">
              <path d="M8 2h10l-3 12h8l-2 8h-8l-3 12H0zM26 2h10l-8 32H18z" />
              <path fill="#18aa79" d="M33 26h7l-2 8h-7z" />
            </svg>
            Hackathon Kit
          </div>
          {session?.demo && <span className="demo">Demo</span>}
          <div className="languages" role="group" aria-label={t("Language", "Idioma")}>
            <button
              lang="en"
              aria-pressed={locale === "en"}
              title="English"
              onClick={() => setLocale("en")}
            >
              EN
            </button>
            <button
              lang="pt-BR"
              aria-pressed={locale === "pt-BR"}
              title="Português (Brasil)"
              onClick={() => setLocale("pt-BR")}
            >
              PT-BR
            </button>
          </div>
          {data && (
            <>
              <div className="identity">
                <strong>{data.me.name}</strong>
                <small>{roleName(data.me.role, t)}</small>
              </div>
              <IconButton
                label={t("Refresh", "Atualizar")}
                disabled={busy}
                icon={RefreshCw}
                onClick={() => run(undefined, t("Workspace refreshed", "Painel atualizado"))}
              />
              <IconButton
                label={t("Log out", "Sair")}
                disabled={busy}
                icon={LogOut}
                onClick={() => {
                  clear();
                  if (session?.demo) signOut();
                  else setLogout(true);
                }}
              />
            </>
          )}
        </div>
      </header>
      <main className="shell" aria-busy={busy}>
        {!session ? (
          <div className="loading">
            {busy ? (
              <span role="status">
                <LoaderCircle className="spin" />
                {t("Loading workspace", "Carregando painel")}
              </span>
            ) : (
              <button type="button" onClick={() => run()}>
                <RefreshCw size={17} />
                {t("Try again", "Tentar novamente")}
              </button>
            )}
          </div>
        ) : data ? (
          <Dashboard key={data.me.id} data={data} demo={session.demo} />
        ) : (
          <Entry session={session} />
        )}
      </main>
      <footer className="shell distribution">
        <a href="/source.zip" download>
          <FileCode2 size={16} aria-hidden="true" />
          {t("Source code", "Código-fonte")}
        </a>
        <a href="/LICENSE.txt">AGPL-3.0-only</a>
        <a href="/NOTICE.txt">{t("Third-party notices", "Avisos de terceiros")}</a>
      </footer>
      <div className="feedback">
        <Feedback />
      </div>
      {logout && (
        <Modal title={t("Log out?", "Sair?")} close={() => setLogout(false)}>
          <p>
            {t(
              "You’ll need a new invitation token to sign in again.",
              "Você precisará de um novo token de convite para entrar novamente.",
            )}
          </p>
          <div className="end">
            <button className="primary" onClick={signOut} disabled={busy}>
              <LogOut size={17} />
              {t("Log out", "Sair")}
            </button>
          </div>
        </Modal>
      )}
    </UI.Provider>
  );
}

function Entry({ session }: { session: Session }) {
  const { t, run, busy } = useUI();
  const [token, setToken] = useState("");
  const icons = {
    ADMIN: ShieldCheck,
    PARTICIPANT: CodeXml,
    MENTOR: MessagesSquare,
    JUDGE: ClipboardCheck,
  };
  return (
    <div className={session.demo ? "entry" : "entry login"}>
      <div className="bar entry-head">
        <h1>{session.demo ? t("Choose a profile", "Escolha um perfil") : t("Sign in", "Entrar")}</h1>
        <span className="flag" aria-hidden="true" />
      </div>
      {session.demo ? (
        <div className="profiles">
          {session.profiles.length === 0 && (
            <Empty icon={Users}>{t("No profiles available", "Nenhum perfil disponível")}</Empty>
          )}
          {session.profiles.map((person) => {
            const Icon = icons[person.role];
            return (
              <button
                key={person.id}
                disabled={busy}
                onClick={() => run({ action: "demo", id: person.id })}
              >
                <span className={"tile " + person.role}>
                  <Icon size={21} />
                </span>
                <strong>{person.name}</strong>
                <span>{roleName(person.role, t)}</span>
                <ChevronRight size={18} />
              </button>
            );
          })}
        </div>
      ) : (
        <form
          className="stack"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            void run({ action: "login", token: token.trim() });
          }}
        >
          <label className="field">
            {t("Invitation token", "Token de convite")}
            <span className="token-input">
              <KeyRound size={18} />
              <input
                type="password"
                required
                autoComplete="one-time-code"
                spellCheck={false}
                placeholder={t("Paste your single-use token", "Cole seu token de uso único")}
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </span>
          </label>
          <Submit icon={ArrowRight} disabled={!token.trim()}>
            {t("Sign in", "Entrar")}
          </Submit>
        </form>
      )}
    </div>
  );
}

function Dashboard({ data, demo }: { data: View; demo: boolean }) {
  const { t, clear, busy } = useUI();
  const { event, me } = data;
  const [now, setNow] = useState(Date.now);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const next = [event.deadline, ...data.slots.flatMap((slot) => [slot.startsAt, slot.endsAt])]
      .map(Date.parse)
      .filter((time) => time > now)
      .sort((a, b) => a - b)[0];
    const timer = window.setTimeout(update, Math.min(60000, (next ?? now + 60000) - Date.now() + 1));
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [data, now]);
  const expired = Date.parse(event.deadline) <= now;
  const open = event.open && !expired;
  const tabs = {
    ADMIN: [
      {
        title: t("Teams", "Equipes"),
        icon: Users,
        view: <Teams data={data} demo={demo} expired={expired} />,
      },
      {
        title: t("Mentoring", "Mentorias"),
        icon: CalendarDays,
        view: <Mentoring data={data} now={now} />,
      },
      {
        title: t("Judging & ranking", "Avaliação e classificação"),
        icon: Trophy,
        view: <Results data={data} />,
      },
    ],
    PARTICIPANT: [
      {
        title: t("My project", "Meu projeto"),
        icon: FolderOpen,
        view: <Participant data={data} open={open} />,
      },
      {
        title: t("Mentoring", "Mentorias"),
        icon: CalendarDays,
        view: <Mentoring data={data} now={now} />,
      },
    ],
    MENTOR: [
      {
        title: t("Mentoring", "Mentorias"),
        icon: CalendarDays,
        view: <Mentoring data={data} now={now} />,
      },
    ],
    JUDGE: [{ title: t("Judging", "Avaliação"), icon: ClipboardCheck, view: <Judging data={data} /> }],
  }[me.role];
  return (
    <>
      <div className="event bar">
        <div>
          <h1>{event.name}</h1>
          <div className="meta">
            <span className={open ? "status active" : "status"}>
              {expired
                ? t("Deadline passed", "Prazo encerrado")
                : open
                  ? t("Submissions open", "Envios abertos")
                  : t("Submissions closed", "Envios fechados")}
            </span>
            <span>
              <CalendarClock size={16} />
              {t("Deadline", "Prazo")}: <Timestamp time={event.deadline} /> ({zone})
            </span>
          </div>
        </div>
        {me.role === "ADMIN" && <Settings event={event} />}
      </div>
      {tabs.length > 1 && (
        <nav aria-label={t("Workspace", "Painel")}>
          {tabs.map(({ title, icon: Icon }, i) => (
            <button
              key={i}
              disabled={busy}
              aria-current={page === i ? "page" : undefined}
              onClick={() => {
                clear();
                setPage(i);
              }}
            >
              <Icon size={17} />
              {title}
            </button>
          ))}
        </nav>
      )}
      {tabs.map(({ view, title }, i) => (
        <section key={i} hidden={page !== i} aria-label={title}>
          {view}
        </section>
      ))}
    </>
  );
}

const portugueseErrors: Record<string, string> = {
  "Invalid or expired invitation.": "Convite inválido ou expirado. Peça um novo convite à organização.",
  "Invalid invitation.": "Convite inválido.",
  "Sign in again.": "Sua sessão terminou. Entre novamente.",
  "Try again shortly.": "Tente novamente em um minuto.",
  "Unexpected origin.": "O endereço de acesso não confere com a configuração do servidor.",
  "Invalid team name or challenge.": "Confira o nome da equipe e o desafio.",
  "Not permitted.": "Seu perfil não permite esta ação.",
  "Participant not found in this team.": "Participante não encontrado nesta equipe.",
  "Registration closed.": "Inscrições encerradas.",
  "Submissions are closed.": "Envios encerrados.",
  "This project is locked because judging has started.": "A avaliação começou e a edição foi bloqueada.",
  "Use a valid HTTPS URL without credentials.": "Use um link HTTPS válido sem credenciais.",
  "Slot already booked.": "Outra equipe já reservou este horário.",
  "Slot has started.": "Este horário já começou.",
  "That name or time is already taken.": "Esse nome ou horário já está em uso.",
  "Choose a future half-hour boundary within 90 days.":
    "Use um horário futuro em um intervalo de meia hora nos próximos 90 dias.",
  "Rate every criterion from 1 to 5.": "Avalie todos os critérios de 1 a 5.",
};

createRoot(document.getElementById("root")!).render(<App />);
