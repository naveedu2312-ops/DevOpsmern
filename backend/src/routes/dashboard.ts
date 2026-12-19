import { query } from '../db/pool.js';
import { safeRouter } from '../middleware/async.js';

export const dashboardRouter = safeRouter();

// Response shape matches the frontend's DashboardStats interface
// (frontend/src/lib/api.ts).
dashboardRouter.get('/stats', async (_req, res) => {
  const [counts, priority, recent, upcoming, activity] = await Promise.all([
    query(
      `SELECT COUNT(*)::int total,
              COUNT(*) FILTER (WHERE status='completed')::int completed,
              COUNT(*) FILTER (WHERE status='in_progress')::int in_progress,
              COUNT(*) FILTER (WHERE status='pending')::int pending
         FROM tasks`,
    ),
    query(`SELECT priority, COUNT(*)::int count FROM tasks GROUP BY priority`),
    query(
      `SELECT t.*, p.name project_name FROM tasks t LEFT JOIN projects p ON p.id=t.project_id
        ORDER BY t.created_at DESC LIMIT 5`,
    ),
    query(
      `SELECT t.*, p.name project_name FROM tasks t LEFT JOIN projects p ON p.id=t.project_id
        WHERE t.status!='completed' AND t.due_date IS NOT NULL
        ORDER BY t.due_date ASC LIMIT 5`,
    ),
    query(
      `SELECT id, action, entity_type, entity_id, detail AS details, created_at
         FROM activity_logs ORDER BY created_at DESC LIMIT 6`,
    ),
  ]);

  res.json({
    summary: counts.rows[0] ?? { total: 0, completed: 0, in_progress: 0, pending: 0 },
    priorityDistribution: priority.rows,
    recentTasks: recent.rows,
    upcomingDeadlines: upcoming.rows,
    recentActivity: activity.rows,
  });
});
