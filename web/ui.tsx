import React, { createContext, useContext, useEffect, useId, useRef } from "react";
import { ArrowUpRight, CheckCircle2, CircleAlert, LoaderCircle, X, type LucideIcon } from "lucide-react";
import type { Action, Project, Role } from "../shared";
import { normalizeHttpsLink } from "../lib/links.ts";

export type Translate = (english: string, portuguese: string) => string;
export type Notice = { error: boolean; message: string };
export type Interface = {
  t: Translate;
  locale: "en" | "pt-BR";
  busy: boolean;
  notice: Notice | null;
  clear: () => void;
  run: (action?: Action, success?: string) => Promise<{ invite?: string } | null>;
};
export const UI = createContext<Interface | null>(null);
export const useUI = () => useContext(UI)!;

export function roleName(role: Role, t: Translate) {
  return {
    ADMIN: t("Admin", "Administrador"),
    PARTICIPANT: t("Participant", "Participante"),
    MENTOR: "Mentor",
    JUDGE: t("Judge", "Jurado"),
  }[role];
}

export const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function localInput(time: string | number) {
  const date = new Date(time);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function Timestamp({ time }: { time: string }) {
  const { locale } = useUI();
  return (
    <time dateTime={time}>
      {new Date(time).toLocaleString(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      })}
    </time>
  );
}

export function IconButton({
  label,
  icon: Icon,
  ...props
}: {
  label: string;
  icon: LucideIcon;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className="icon" title={label} aria-label={label} {...props}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

export function Feedback() {
  const { notice, clear, t } = useUI();
  if (!notice) return null;
  return (
    <div className={notice.error ? "notice error" : "notice"} role={notice.error ? "alert" : "status"}>
      {notice.error ? <CircleAlert size={18} /> : <CheckCircle2 size={18} />}
      <span>{notice.message}</span>
      <IconButton label={t("Dismiss", "Dispensar")} icon={X} onClick={clear} />
    </div>
  );
}

export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { busy, clear, t } = useUI();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function dismiss() {
    if (busy) return;
    clear();
    close();
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="bar modal-head">
        <h2 id={id}>{title}</h2>
        <IconButton label={t("Close", "Fechar")} icon={X} onClick={dismiss} disabled={busy} />
      </div>
      {children}
      <Feedback />
    </dialog>
  );
}

export function Submit({
  icon: Icon,
  children,
  disabled,
  danger,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
}) {
  const { busy } = useUI();
  return (
    <button type="submit" disabled={busy || disabled} className={danger ? "danger" : "primary"}>
      {busy ? <LoaderCircle className="spin" size={17} /> : <Icon size={17} />}
      {children}
    </button>
  );
}

export function Empty({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <p className="empty">
      <Icon size={24} />
      {children}
    </p>
  );
}

export function NoteField({
  label,
  value,
  onChange,
  required = false,
  rows = 5,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  required?: boolean;
  rows?: number;
}) {
  return (
    <label className="field">
      <span className="bar">
        {label}
        <small aria-hidden="true">{value.length} / 2000</small>
      </span>
      <textarea
        rows={rows}
        required={required}
        maxLength={2000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function UrlField({
  label,
  value,
  onChange,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  required?: boolean;
}) {
  const { t } = useUI();
  return (
    <label className="field">
      {label}
      <input
        type="url"
        pattern="[Hh][Tt][Tt][Pp][Ss]://.+"
        title={t("HTTPS URL", "URL HTTPS")}
        placeholder="https://"
        maxLength={2048}
        required={required}
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function External({ url, children }: { url: string; children: React.ReactNode }) {
  const href = normalizeHttpsLink(url);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={16} />
    </a>
  );
}

export function ProjectInfo({ project }: { project: Project }) {
  const { t } = useUI();
  return (
    <div className="stack project">
      <small>
        {t("Submitted", "Enviado")} <Timestamp time={project.submittedAt} />
      </small>
      <p className="copy">{project.description}</p>
      <div className="actions">
        <External url={project.solutionUrl}>{t("Solution", "Solução")}</External>
        <External url={project.repositoryUrl}>{t("Repository", "Repositório")}</External>
      </div>
    </div>
  );
}
