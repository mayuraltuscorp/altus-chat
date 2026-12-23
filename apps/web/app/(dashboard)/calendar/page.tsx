"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { Button, Card, Input } from "@platform/ui";
import { cn } from "@platform/ui";

interface CalendarEvent {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  color: string;
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
}

export default function CalendarPage() {
  const { session } = useSession();
  const [cursor, setCursor] = useState(() => new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("09:00");

  const monthStart = useMemo(() => startOfMonth(cursor), [cursor]);
  const monthEnd = useMemo(() => endOfMonth(cursor), [cursor]);

  function reload() {
    if (!session) return;
    apiFetch<CalendarEvent[]>(
      `/calendar/events?from=${monthStart.toISOString()}&to=${monthEnd.toISOString()}`,
      session.accessToken
    ).then(setEvents);
  }

  useEffect(reload, [session, cursor]);

  const days = useMemo(() => {
    const firstWeekday = monthStart.getDay();
    const daysInMonth = monthEnd.getDate();
    const cells: (Date | null)[] = Array(firstWeekday).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
    return cells;
  }, [cursor, monthStart, monthEnd]);

  function eventsOn(day: Date) {
    const key = day.toDateString();
    return events.filter((e) => new Date(e.starts_at).toDateString() === key);
  }

  async function createEvent() {
    if (!session || !selectedDay || !title.trim()) return;
    const starts = new Date(`${selectedDay}T${time}:00`);
    const ends = new Date(starts.getTime() + 60 * 60 * 1000);
    await apiFetch("/calendar/events", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ title: title.trim(), startsAt: starts.toISOString(), endsAt: ends.toISOString() }),
    });
    setTitle("");
    reload();
  }

  async function removeEvent(id: string) {
    if (!session) return;
    await apiFetch(`/calendar/events/${id}`, session.accessToken, { method: "DELETE" });
    reload();
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          {cursor.toLocaleString(undefined, { month: "long", year: "numeric" })}
        </h1>
        <div className="flex gap-2">
          <Button size="icon" variant="ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
            <ChevronLeft size={16} />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
            <ChevronRight size={16} />
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-7 gap-2 text-xs text-current/50">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="text-center">{d}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-2">
        {days.map((day, i) => {
          const key = day?.toDateString() ?? `empty-${i}`;
          const isSelected = day && selectedDay === day.toISOString().slice(0, 10);
          return (
            <button
              key={key}
              disabled={!day}
              onClick={() => day && setSelectedDay(day.toISOString().slice(0, 10))}
              className={cn(
                "min-h-[72px] rounded-lg border border-black/5 p-1 text-left text-xs dark:border-white/10",
                isSelected && "ring-2 ring-brand-500"
              )}
            >
              {day && <div className="font-medium">{day.getDate()}</div>}
              {day &&
                eventsOn(day).map((e) => (
                  <div key={e.id} className="mt-0.5 truncate rounded px-1" style={{ backgroundColor: e.color + "33" }}>
                    {e.title}
                  </div>
                ))}
            </button>
          );
        })}
      </div>

      {selectedDay && (
        <Card className="mt-6 flex flex-wrap items-end gap-3 p-4">
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs text-current/50">New event on {selectedDay}</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" />
          </div>
          <div>
            <label className="text-xs text-current/50">Time</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="block h-10 rounded-xl border border-black/10 bg-transparent px-3 text-sm dark:border-white/10"
            />
          </div>
          <Button onClick={createEvent}>
            <Plus size={16} /> Add
          </Button>
          <div className="w-full">
            {events
              .filter((e) => e.starts_at.slice(0, 10) === selectedDay)
              .map((e) => (
                <div key={e.id} className="mt-2 flex items-center justify-between text-sm">
                  <span>{e.title} — {new Date(e.starts_at).toLocaleTimeString()}</span>
                  <Button size="icon" variant="ghost" onClick={() => removeEvent(e.id)} aria-label="Delete">
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
          </div>
        </Card>
      )}
    </div>
  );
}
