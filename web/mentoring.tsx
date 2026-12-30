import React, { useState } from "react";
import {
  CalendarArrowDown,
  CalendarCheck,
  CalendarPlus,
  CalendarX,
  Clock,
  Link2,
  Plus,
  Save,
  Video,
} from "lucide-react";
import { isActiveBooking, mentoringCalendar } from "../lib/calendar.ts";
import { splitMentorBookingTimeline } from "../lib/mentor-booking-timeline.ts";
import type { Slot, View } from "../shared";
import {
  Empty,
  External,
  IconButton,
  localInput,
  Modal,
  Submit,
  Timestamp,
  UrlField,
  useUI,
  zone,
} from "./ui";

const halfHour = 30 * 60000;
type Edit = { kind: "slot" } | { kind: "room" | "cancel"; slot: Slot };

export function Mentoring({ data, now }: { data: View; now: number }) {
  const { t, locale, run, busy, clear } = useUI();
  const { me, slots } = data;
  const [edit, setEdit] = useState<Edit | null>(null);
  const { available, upcoming, completed, expired } = splitMentorBookingTimeline(slots, now);
  const teams = new Map(data.teams.map((team) => [team.id, team]));
  const participant = me.role === "PARTICIPANT";
  const mentor = me.role === "MENTOR";
  const reserved = new Set(upcoming.filter((s) => s.teamId === me.teamId).map((s) => s.startsAt));
  function open(value: Edit) {
    clear();
    setEdit(value);
  }
  function downloadCalendar(slotId: string) {
    const summary = t("Mentoring", "Mentoria") + " - " + data.event.name;
    const calendar = mentoringCalendar(data, slotId, summary);
    if (!calendar) return;
    const url = URL.createObjectURL(new Blob([calendar], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = t("mentoring.ics", "mentoria.ics");
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function renderSlot(slot: Slot) {
    const future = Date.parse(slot.startsAt) > now;
    const ended = Date.parse(slot.endsAt) <= now;
    const booked = slot.status === "BOOKED";
    const team = slot.teamId && teams.get(slot.teamId);
    const conflict = reserved.has(slot.startsAt);
    const start = new Date(slot.startsAt);
    const end = new Date(slot.endsAt);
    const format = (date: Date) => date.toLocaleTimeString(locale, { timeStyle: "short" });
    return (
      <div className="row slot" key={slot.id}>
        <div className="when">
          <strong>
            {start.toLocaleDateString(locale, { weekday: "short", month: "short", day: "numeric" })}
          </strong>
          <small>
            <time dateTime={slot.startsAt}>{format(start)}</time> -{" "}
            <time dateTime={slot.endsAt}>{format(end)}</time>
          </small>
        </div>
        <div className="slot-name">
          <strong>{mentor && team ? team.name : slot.mentor}</strong>
          {me.role === "ADMIN" && team && <small>{team.name}</small>}
          {mentor && team && team.checkpoint && (
            <details>
              <summary>Checkpoint</summary>
              <p className="copy">{team.checkpoint}</p>
            </details>
          )}
        </div>
        <div className="actions">
          {booked && !future && !ended && (
            <span className="status active">{t("In progress", "Em andamento")}</span>
          )}
          {!booked &&
            future &&
            participant &&
            (conflict ? (
              <small>{t("Time conflict", "Conflito de horário")}</small>
            ) : (
              <button
                disabled={busy || !me.teamId}
                className="primary"
                onClick={() =>
                  run({ action: "book", id: slot.id }, t("Slot booked", "Horário reservado"))
                }
              >
                <CalendarCheck size={16} />
                {t("Book slot", "Reservar")}
              </button>
            ))}
          {isActiveBooking(me, slot, now) && (
            <>
              {slot.roomUrl ? (
                <External url={slot.roomUrl}>
                  <Video size={16} />
                  {t("Join room", "Entrar na sala")}
                </External>
              ) : (
                !mentor && <small>{t("Room pending", "Sala pendente")}</small>
              )}
              <IconButton
                icon={CalendarArrowDown}
                label={t("Download calendar event (.ics)", "Baixar evento do calendário (.ics)")}
                disabled={busy}
                onClick={() => downloadCalendar(slot.id)}
              />
              {mentor && (
                <button disabled={busy} onClick={() => open({ kind: "room", slot })}>
                  <Link2 size={16} />
                  {slot.roomUrl ? t("Edit room", "Editar sala") : t("Add room", "Adicionar sala")}
                </button>
              )}
              {future && (
                <button
                  disabled={busy}
                  className="cancel"
                  onClick={() => open({ kind: "cancel", slot })}
                >
                  <CalendarX size={16} />
                  {t("Cancel booking", "Cancelar reserva")}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="heading bar">
        <div>
          <h2>{t("Mentoring", "Mentorias")}</h2>
          <small className="line">
            <Clock size={14} />
            30 min · {zone}
          </small>
        </div>
        {mentor && (
          <button className="primary" disabled={busy} onClick={() => open({ kind: "slot" })}>
            <Plus size={17} />
            {t("Create slot", "Criar horário")}
          </button>
        )}
      </div>
      <h3>
        {t("Upcoming bookings", "Próximas reservas")} <span className="count">{upcoming.length}</span>
      </h3>
      {upcoming.length ? (
        upcoming.map(renderSlot)
      ) : (
        <Empty icon={CalendarCheck}>{t("No upcoming bookings", "Nenhuma reserva agendada")}</Empty>
      )}
      <h3 className="spaced">
        {t("Available slots", "Horários disponíveis")} <span className="count">{available.length}</span>
      </h3>
      {available.length ? (
        available.map(renderSlot)
      ) : (
        <Empty icon={Clock}>{t("No slots available", "Nenhum horário disponível")}</Empty>
      )}
      <details className="history">
        <summary>
          {t("Completed sessions", "Sessões concluídas")} ({completed.length})
        </summary>
        {completed.map(renderSlot)}
      </details>
      <details className="history">
        <summary>
          {t("Expired slots", "Horários expirados")} ({expired.length})
        </summary>
        {expired.map(renderSlot)}
      </details>
      {edit && <SlotEditor edit={edit} now={now} close={() => setEdit(null)} />}
    </>
  );
}

function SlotEditor({ edit, now, close }: { edit: Edit; now: number; close: () => void }) {
  const { t, run } = useUI();
  const min = localInput((Math.floor(now / halfHour) + 1) * halfHour);
  const [start, setStart] = useState(min);
  const [roomUrl, setRoomUrl] = useState(edit.kind === "room" ? edit.slot.roomUrl : "");
  if (edit.kind === "slot")
    return (
      <Modal title={t("Create slot", "Criar horário")} close={close}>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await run(
                { action: "slot", startsAt: new Date(start).toISOString() },
                t("Slot created", "Horário criado"),
              )
            )
              close();
          }}
        >
          <label className="field">
            {t("Start time", "Início")} ({zone})
            <input
              type="datetime-local"
              step={1800}
              min={min}
              max={localInput(now + 90 * 86400000)}
              value={start}
              required
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <div className="end">
            <Submit icon={CalendarPlus}>{t("Create slot", "Criar horário")}</Submit>
          </div>
        </form>
      </Modal>
    );
  const { slot, kind } = edit;
  const cancel = kind === "cancel";
  const tooLate = Date.parse(cancel ? slot.startsAt : slot.endsAt) <= now;
  return (
    <Modal
      title={cancel ? t("Cancel booking?", "Cancelar reserva?") : t("Meeting room", "Sala de reunião")}
      close={close}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (tooLate) return;
          const ok = cancel
            ? await run({ action: "cancel", id: slot.id }, t("Booking canceled", "Reserva cancelada"))
            : await run(
                { action: "room", id: slot.id, roomUrl: roomUrl.trim() },
                t("Room saved", "Sala salva"),
              );
          if (ok) close();
        }}
      >
        <div>
          <strong>{slot.mentor}</strong>
          <small>
            <Timestamp time={slot.startsAt} />
          </small>
        </div>
        {!cancel && (
          <UrlField label={t("Room URL", "URL da sala")} value={roomUrl} onChange={setRoomUrl} />
        )}
        {tooLate ? (
          <p role="alert">
            {t("This booking can no longer be changed.", "Esta reserva não pode mais ser alterada.")}
          </p>
        ) : (
          <div className="end">
            {cancel && (
              <button type="button" onClick={close}>
                {t("Keep booking", "Manter reserva")}
              </button>
            )}
            <Submit icon={cancel ? CalendarX : Save} danger={cancel}>
              {cancel ? t("Cancel booking", "Cancelar reserva") : t("Save room", "Salvar sala")}
            </Submit>
          </div>
        )}
      </form>
    </Modal>
  );
}
