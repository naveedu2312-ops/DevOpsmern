import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high';
export type ProjectStatus = 'active' | 'on_hold' | 'completed';

export interface Task {
  id: number;
  project_id: number | null;
  project_name?: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  status: ProjectStatus;
  total_tasks?: number;
  completed_tasks?: number;
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  summary: {
    total: number;
    completed: number;
    in_progress: number;
    pending: number;
  };
  priorityDistribution: { priority: string; count: number }[];
  recentTasks: Task[];
  upcomingDeadlines: Task[];
  recentActivity: {
    id: number;
    action: string;
    entity_type: string;
    entity_id: number;
    details: string;
    created_at: string;
  }[];
}

export const tasksApi = {
  list: async (params?: { status?: string; priority?: string; search?: string; sort?: string }) => {
    const { data } = await apiClient.get<Task[]>('/tasks', { params });
    return data;
  },
  get: async (id: number) => {
    const { data } = await apiClient.get<Task>(`/tasks/${id}`);
    return data;
  },
  create: async (payload: Partial<Task>) => {
    const { data } = await apiClient.post<Task>('/tasks', payload);
    return data;
  },
  update: async (id: number, payload: Partial<Task>) => {
    const { data } = await apiClient.put<Task>(`/tasks/${id}`, payload);
    return data;
  },
  remove: async (id: number) => {
    await apiClient.delete(`/tasks/${id}`);
  },
};

export const projectsApi = {
  list: async () => {
    const { data } = await apiClient.get<Project[]>('/projects');
    return data;
  },
  create: async (payload: Partial<Project>) => {
    const { data } = await apiClient.post<Project>('/projects', payload);
    return data;
  },
  update: async (id: number, payload: Partial<Project>) => {
    const { data } = await apiClient.put<Project>(`/projects/${id}`, payload);
    return data;
  },
  remove: async (id: number) => {
    await apiClient.delete(`/projects/${id}`);
  },
};

export const dashboardApi = {
  stats: async () => {
    const { data } = await apiClient.get<DashboardStats>('/dashboard/stats');
    return data;
  },
};
