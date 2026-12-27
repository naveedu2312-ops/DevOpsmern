import React, { useEffect, useState, useMemo } from 'react';
import { Edit2, Trash2, Search, ArrowUpDown } from 'lucide-react';
import { Task, TaskStatus, tasksApi } from '../lib/api';

interface TasksPageProps {
  onlyCompleted?: boolean;
  globalSearch: string;
  refreshKey: number;
  onEditTask: (task: Task) => void;
  onTasksChanged: () => void;
}

const statusStyles: Record<TaskStatus, string> = {
  pending: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-amber-50 text-amber-700',
  completed: 'bg-emerald-50 text-emerald-700',
};

const priorityStyles: Record<string, string> = {
  high: 'bg-rose-50 text-rose-700',
  medium: 'bg-amber-50 text-amber-700',
  low: 'bg-emerald-50 text-emerald-700',
};

export const TasksPage: React.FC<TasksPageProps> = ({
  onlyCompleted = false,
  globalSearch,
  refreshKey,
  onEditTask,
  onTasksChanged,
}) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(onlyCompleted ? 'completed' : 'all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'created_at' | 'due_date' | 'priority'>('created_at');
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  useEffect(() => {
    setStatusFilter(onlyCompleted ? 'completed' : 'all');
  }, [onlyCompleted]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    tasksApi
      .list()
      .then((data) => {
        if (active) setTasks(data);
      })
      .catch((err) => console.error('Failed to load tasks', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const effectiveSearch = (search || globalSearch).toLowerCase().trim();

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (onlyCompleted && t.status !== 'completed') return false;
        if (!onlyCompleted && statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (
          effectiveSearch &&
          !t.title.toLowerCase().includes(effectiveSearch) &&
          !(t.description || '').toLowerCase().includes(effectiveSearch)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'due_date') {
          return (a.due_date || '9999-12-31').localeCompare(b.due_date || '9999-12-31');
        }
        if (sortBy === 'priority') {
          const order = { high: 0, medium: 1, low: 2 };
          return order[a.priority] - order[b.priority];
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [tasks, onlyCompleted, statusFilter, priorityFilter, effectiveSearch, sortBy]);

  const handleStatusChange = async (task: Task, newStatus: TaskStatus) => {
    await tasksApi.update(task.id, { status: newStatus });
    onTasksChanged();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await tasksApi.remove(deleteTarget.id);
    setDeleteTarget(null);
    onTasksChanged();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title or description..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {!onlyCompleted && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        )}

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="all">All Priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <div className="flex items-center gap-1.5">
          <ArrowUpDown className="w-4 h-4 text-slate-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'created_at' | 'due_date' | 'priority')}
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="created_at">Newest First</option>
            <option value="due_date">Due Date</option>
            <option value="priority">Priority</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading tasks...</div>
        ) : filteredTasks.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No tasks match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Task</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTasks.map((task) => (
                  <tr key={task.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{task.title}</p>
                      {task.description && (
                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={task.status}
                        onChange={(e) => handleStatusChange(task, e.target.value as TaskStatus)}
                        className={`text-xs font-medium px-2.5 py-1 rounded-full border-0 cursor-pointer ${
                          statusStyles[task.status]
                        }`}
                      >
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${
                          priorityStyles[task.priority]
                        }`}
                      >
                        {task.priority}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {task.due_date ? task.due_date.slice(0, 10) : '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-xs">
                      {task.updated_at.slice(0, 10)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onEditTask(task)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          aria-label="Edit task"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(task)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          aria-label="Delete task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl p-6 max-w-sm w-full space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Delete Task</h3>
            <p className="text-sm text-slate-600">
              Are you sure you want to delete <span className="font-medium">{deleteTarget.title}</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-3.5 py-1.5 text-sm font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
