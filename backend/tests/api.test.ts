import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const mockQuery = vi.fn();

vi.mock('../src/db/pool.js', () => ({
  query: (...args: unknown[]) => mockQuery(...args),
  pool: {
    query: (...args: unknown[]) => mockQuery(...args),
  },
}));

import { app } from '../src/app.js';

describe('Nexus TaskFlow API', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  describe('System endpoints', () => {
    it('GET /health returns 200 ok', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok', service: 'nexus-taskflow-api' });
    });

    it('GET /metrics returns Prometheus metrics', async () => {
      const res = await request(app).get('/metrics');
      expect(res.status).toBe(200);
      expect(res.text).toContain('http_requests_total');
    });
  });

  describe('Tasks API', () => {
    it('GET /api/tasks returns task list', async () => {
      const sampleTasks = [
        {
          id: 1,
          project_id: 1,
          title: 'Setup CI/CD',
          description: 'Configure GitHub Actions',
          status: 'in_progress',
          priority: 'high',
          due_date: '2026-12-25',
          created_at: '2026-12-18T00:00:00Z',
          updated_at: '2026-12-18T00:00:00Z',
        },
      ];
      mockQuery.mockResolvedValueOnce({ rows: sampleTasks });

      const res = await request(app).get('/api/tasks');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].title).toBe('Setup CI/CD');
    });

    it('POST /api/tasks creates a task and returns 201', async () => {
      const created = {
        id: 2,
        project_id: null,
        title: 'Write unit tests',
        description: 'Add Vitest coverage',
        status: 'pending',
        priority: 'medium',
        due_date: null,
        created_at: '2026-12-18T00:00:00Z',
        updated_at: '2026-12-18T00:00:00Z',
      };
      mockQuery.mockResolvedValueOnce({ rows: [created] });

      const res = await request(app)
        .post('/api/tasks')
        .send({ title: 'Write unit tests', description: 'Add Vitest coverage', status: 'pending', priority: 'medium' });

      expect(res.status).toBe(201);
      expect(res.body.id).toBe(2);
      expect(res.body.title).toBe('Write unit tests');
    });

    it('GET /api/tasks/:id returns 404 when not found', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [] });
      const res = await request(app).get('/api/tasks/999');
      expect(res.status).toBe(404);
    });

    it('DELETE /api/tasks/:id returns 404 when not found', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [] });
      const res = await request(app).delete('/api/tasks/999');
      expect(res.status).toBe(404);
    });
  });

  describe('Projects API', () => {
    it('GET /api/projects returns project list', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            name: 'Platform Core',
            description: 'Core infra',
            status: 'active',
            total_tasks: 3,
            completed_tasks: 1,
            created_at: '2026-12-18T00:00:00Z',
            updated_at: '2026-12-18T00:00:00Z',
          },
        ],
      });

      const res = await request(app).get('/api/projects');
      expect(res.status).toBe(200);
      expect(res.body[0].name).toBe('Platform Core');
    });
  });

  describe('Regression: issues found by the Playwright E2E gate', () => {
    it('POST /api/tasks accepts the UI payload (null description, YYYY-MM-DD due date)', async () => {
      mockQuery.mockResolvedValue({ rows: [{ id: 7, title: 'From UI', description: '', due_date: '2026-12-31' }] });
      const res = await request(app)
        .post('/api/tasks')
        .send({ title: 'From UI', description: null, status: 'pending', priority: 'high', project_id: null, due_date: '2026-12-31' });
      expect(res.status).toBe(201);
      const insertParams = mockQuery.mock.calls[0][1] as unknown[];
      expect(insertParams[2]).toBe(''); // null description stored as empty string
      expect(insertParams[5]).toBe('2026-12-31');
    });

    it('invalid task body returns 400 instead of crashing the process', async () => {
      const res = await request(app).post('/api/tasks').send({ title: '' });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation failed');
      expect(mockQuery).not.toHaveBeenCalled();
    });

    it('database errors return 500 instead of crashing the process', async () => {
      mockQuery.mockRejectedValueOnce(new Error('connection refused'));
      const res = await request(app).get('/api/tasks');
      expect(res.status).toBe(500);
    });

    it('GET /api/dashboard/stats matches the frontend DashboardStats contract', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ total: 3, completed: 1, in_progress: 1, pending: 1 }] })
        .mockResolvedValueOnce({ rows: [{ priority: 'high', count: 2 }] })
        .mockResolvedValueOnce({ rows: [{ id: 1, title: 'Recent' }] })
        .mockResolvedValueOnce({ rows: [{ id: 2, title: 'Due soon' }] })
        .mockResolvedValueOnce({ rows: [{ id: 9, action: 'created', entity_type: 'task', entity_id: 1, details: 'x' }] });
      const res = await request(app).get('/api/dashboard/stats');
      expect(res.status).toBe(200);
      expect(Object.keys(res.body).sort()).toEqual(
        ['priorityDistribution', 'recentActivity', 'recentTasks', 'summary', 'upcomingDeadlines'].sort(),
      );
      expect(res.body.summary.total).toBe(3);
      expect(res.body.recentActivity[0].details).toBe('x');
    });
  });
});
