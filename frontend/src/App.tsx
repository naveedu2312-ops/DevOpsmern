import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { TaskModal } from './components/TaskModal';
import { Dashboard } from './pages/Dashboard';
import { TasksPage } from './pages/Tasks';
import { ProjectsPage } from './pages/Projects';
import { CalendarPage } from './pages/CalendarPage';
import { SettingsPage } from './pages/SettingsPage';
import { Project, Task, projectsApi, tasksApi } from './lib/api';

export const App: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [globalSearch, setGlobalSearch] = useState('');

  useEffect(() => {
    projectsApi.list().then(setProjects).catch(() => setProjects([]));
  }, [refreshKey]);

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  const handleSaveTask = async (payload: Partial<Task>) => {
    if (editingTask) {
      await tasksApi.update(editingTask.id, payload);
    } else {
      await tasksApi.create(payload);
    }
    setEditingTask(null);
    triggerRefresh();
  };

  const openCreate = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <Layout
              onOpenCreateTask={openCreate}
              globalSearch={globalSearch}
              onGlobalSearchChange={setGlobalSearch}
            />
          }
        >
          <Route path="/" element={<Dashboard refreshKey={refreshKey} />} />
          <Route
            path="/tasks"
            element={
              <TasksPage
                globalSearch={globalSearch}
                refreshKey={refreshKey}
                onEditTask={openEdit}
                onTasksChanged={triggerRefresh}
              />
            }
          />
          <Route
            path="/completed"
            element={
              <TasksPage
                onlyCompleted
                globalSearch={globalSearch}
                refreshKey={refreshKey}
                onEditTask={openEdit}
                onTasksChanged={triggerRefresh}
              />
            }
          />
          <Route
            path="/projects"
            element={<ProjectsPage refreshKey={refreshKey} onChanged={triggerRefresh} />}
          />
          <Route path="/calendar" element={<CalendarPage refreshKey={refreshKey} />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>

      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTask}
        initialTask={editingTask}
        projects={projects}
      />
    </BrowserRouter>
  );
};

export default App;
