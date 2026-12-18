import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ListTodo,
  AlertCircle,
  Calendar as CalendarIcon,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { dashboardApi, DashboardStats } from '../lib/api';

const PRIORITY_COLORS: Record<string, string> = {
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#10b981',
};

export const Dashboard: React.FC<{ refreshKey: number }> = ({ refreshKey }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    dashboardApi
      .stats()
      .then((data) => {
        if (active) {
          setStats(data);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError('Unable to load dashboard metrics. Ensure backend is running.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-200 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-6 text-rose-700 flex items-center gap-3">
        <AlertCircle className="w-5 h-5 shrink-0" />
        <p className="text-sm font-medium">{error || 'No dashboard data available.'}</p>
      </div>
    );
  }

  const { summary, priorityDistribution, recentTasks, upcomingDeadlines, recentActivity } = stats;
  const completionRate = summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0;

  const statusChartData = [
    { name: 'Pending', count: summary.pending },
    { name: 'In Progress', count: summary.in_progress },
    { name: 'Completed', count: summary.completed },
  ];

  const cards = [
    { label: 'Total Tasks', value: summary.total, icon: ListTodo, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Completed', value: summary.completed, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'In Progress', value: summary.in_progress, icon: Clock, color: 'text-amber-600 bg-amber-50' },
    { label: 'Pending', value: summary.pending, icon: AlertCircle, color: 'text-slate-600 bg-slate-100' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Welcome back, Alex</h2>
          <p className="text-sm text-slate-500">
            Here is your workspace overview and delivery progress.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm">
          <span className="text-slate-500">Completion Rate:</span>
          <span className="font-semibold text-indigo-600">{completionRate}%</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between"
          >
            <div>
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
            </div>
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Task Completion Progress</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData}>
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Priority Distribution</h3>
          <div className="h-64 flex items-center justify-center">
            {priorityDistribution.length === 0 ? (
              <p className="text-sm text-slate-400">No tasks to display</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityDistribution}
                    dataKey="count"
                    nameKey="priority"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={4}
                  >
                    {priorityDistribution.map((entry) => (
                      <Cell
                        key={entry.priority}
                        fill={PRIORITY_COLORS[entry.priority] || '#6366f1'}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Recent Tasks</h3>
          <div className="space-y-2.5">
            {recentTasks.length === 0 ? (
              <p className="text-sm text-slate-400">No recent tasks.</p>
            ) : (
              recentTasks.map((t) => (
                <div
                  key={t.id}
                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                >
                  <span className="text-sm font-medium text-slate-800 truncate">{t.title}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 capitalize shrink-0">
                    {t.status.replace('_', ' ')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-indigo-600" />
            Upcoming Deadlines
          </h3>
          <div className="space-y-2.5">
            {upcomingDeadlines.length === 0 ? (
              <p className="text-sm text-slate-400">No upcoming deadlines.</p>
            ) : (
              upcomingDeadlines.map((t) => (
                <div
                  key={t.id}
                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                >
                  <span className="text-sm font-medium text-slate-800 truncate">{t.title}</span>
                  <span className="text-xs text-slate-500 shrink-0">
                    {t.due_date ? t.due_date.slice(0, 10) : '—'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-600" />
            Recent Activity
          </h3>
          <div className="space-y-2.5">
            {recentActivity.length === 0 ? (
              <p className="text-sm text-slate-400">No recent activity.</p>
            ) : (
              recentActivity.map((act) => (
                <div key={act.id} className="text-xs text-slate-600 p-2 rounded-lg bg-slate-50">
                  <span className="font-medium text-slate-800 capitalize">{act.action}</span>{' '}
                  {act.entity_type} #{act.entity_id}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
