import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Task, tasksApi } from '../lib/api';

export const CalendarPage: React.FC<{ refreshKey: number }> = ({ refreshKey }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());

  useEffect(() => {
    tasksApi.list().then(setTasks).catch(() => setTasks([]));
  }, [refreshKey]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const cells = Array.from({ length: firstDay + daysInMonth }, (_, idx) => {
    if (idx < firstDay) return null;
    return idx - firstDay + 1;
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">{monthName}</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={prevMonth}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={nextMonth}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {cells.map((day, idx) => {
          if (!day) {
            return <div key={`empty-${idx}`} className="h-24 rounded-lg bg-slate-50/50" />;
          }
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(
            2,
            '0'
          )}`;
          const dayTasks = tasks.filter((t) => t.due_date && t.due_date.slice(0, 10) === dateStr);
          return (
            <div
              key={dateStr}
              className="h-24 rounded-lg border border-slate-200 p-1.5 flex flex-col overflow-hidden bg-white"
            >
              <span className="text-xs font-medium text-slate-700">{day}</span>
              <div className="mt-1 space-y-1 overflow-y-auto">
                {dayTasks.map((t) => (
                  <div
                    key={t.id}
                    className="text-[11px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 truncate"
                    title={t.title}
                  >
                    {t.title}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
