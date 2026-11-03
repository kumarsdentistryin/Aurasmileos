import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buildMonthCells, visitDate } from '../../domain/monthBook';

export interface MonthBookVisit {
  id: string;
  patientName: string;
  scheduledTime: string;
  scheduledDate?: string;
  chiefComplaint: string;
}

interface MonthBookProps {
  appointments: MonthBookVisit[];
  todayIso: string;
  onPickDate: (iso: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const MonthBook: React.FC<MonthBookProps> = ({ appointments, todayIso, onPickDate }) => {
  const [cursor, setCursor] = useState(() => {
    const [year, month] = todayIso.split('-').map(Number);
    return { year, monthIndex: month - 1 };
  });
  const [selectedIso, setSelectedIso] = useState(todayIso);

  const cells = useMemo(
    () => buildMonthCells(cursor.year, cursor.monthIndex),
    [cursor.year, cursor.monthIndex]
  );
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const visit of appointments) {
      const iso = visitDate(visit.scheduledDate, todayIso);
      map.set(iso, (map.get(iso) ?? 0) + 1);
    }
    return map;
  }, [appointments, todayIso]);
  const selected = appointments.filter(
    (visit) => visitDate(visit.scheduledDate, todayIso) === selectedIso
  );
  const title = new Date(cursor.year, cursor.monthIndex, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <section className="w-full max-w-xl rounded-lg border border-slate-200 bg-white p-2.5" aria-label="Month book">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-900">{title}</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const [year, month] = todayIso.split('-').map(Number);
              setCursor({ year, monthIndex: month - 1 });
              setSelectedIso(todayIso);
            }}
            className="tactile-btn rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Previous month"
            onClick={() =>
              setCursor((current) =>
                current.monthIndex === 0
                  ? { year: current.year - 1, monthIndex: 11 }
                  : { year: current.year, monthIndex: current.monthIndex - 1 }
              )
            }
            className="tactile-btn rounded-md border border-slate-200 p-1 text-slate-600"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() =>
              setCursor((current) =>
                current.monthIndex === 11
                  ? { year: current.year + 1, monthIndex: 0 }
                  : { year: current.year, monthIndex: current.monthIndex + 1 }
              )
            }
            className="tactile-btn rounded-md border border-slate-200 p-1 text-slate-600"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {WEEKDAYS.map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>
      <div className="mt-0.5 grid grid-cols-7 gap-0.5">
        {cells.map((cell) => {
          const count = counts.get(cell.iso) ?? 0;
          const isToday = cell.iso === todayIso;
          const selectedDay = cell.iso === selectedIso;
          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => setSelectedIso(cell.iso)}
              className={`tactile-btn flex min-h-8 flex-col items-center justify-center rounded-md border text-[11px] ${
                selectedDay
                  ? 'border-[var(--color-brand)] bg-teal-50 font-bold text-slate-900'
                  : isToday
                    ? 'border-teal-200 text-slate-900'
                    : 'border-transparent text-slate-700 hover:bg-slate-50'
              } ${cell.inMonth ? '' : 'text-slate-300'}`}
            >
              <span>{cell.day}</span>
              {count > 0 && (
                <span className="text-[10px] font-semibold text-[var(--color-brand)]">{count}</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-2 border-t border-slate-100 pt-2">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-700">
            {selectedIso === todayIso ? `Today · ${selectedIso}` : selectedIso}
          </p>
          <button
            type="button"
            onClick={() => onPickDate(selectedIso)}
            className="tactile-btn rounded-md bg-[var(--color-brand)] px-2.5 py-1.5 text-[11px] font-semibold text-white"
          >
            Book this day
          </button>
        </div>
        {selected.length === 0 ? (
          <p className="text-[11px] text-slate-400">No one booked.</p>
        ) : (
          <ul className="space-y-1.5">
            {selected.map((visit) => (
              <li key={visit.id} className="text-xs text-slate-800">
                <span className="font-semibold">{visit.scheduledTime}</span>
                {' · '}
                {visit.patientName}
                {visit.chiefComplaint ? ` · ${visit.chiefComplaint}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
