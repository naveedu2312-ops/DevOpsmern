import { test, expect } from '@playwright/test';

// The frontend's nginx proxies /health, /metrics and /api to the backend, so by
// default every check goes through the same origin the user hits. Set
// API_BASE_URL to test the backend directly (e.g. http://localhost:4000).
const api = (path: string) => (process.env.API_BASE_URL ? `${process.env.API_BASE_URL}${path}` : path);

test.describe('Nexus TaskFlow E2E', () => {
  test('API health endpoint responds ok', async ({ request }) => {
    const res = await request.get(api('/health'));
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body.status).toBe('ok');
  });

  test('Prometheus metrics are exposed', async ({ request }) => {
    const res = await request.get(api('/metrics'));
    expect(res.ok()).toBeTruthy();
    expect(await res.text()).toContain('http_requests_total');
  });

  test('Task API returns seeded data from PostgreSQL', async ({ request }) => {
    const res = await request.get(api('/api/tasks'));
    expect(res.ok()).toBeTruthy();
    const tasks = await res.json();
    expect(Array.isArray(tasks)).toBeTruthy();
    expect(tasks.length).toBeGreaterThan(0);
  });

  test('Application loads and displays dashboard', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Nexus TaskFlow').first()).toBeVisible();
    await expect(page.getByText('Welcome back, Alex')).toBeVisible();
  });

  test('Create, list and delete a task', async ({ page }) => {
    const taskTitle = `E2E Task ${Date.now()}`;
    await page.goto('/tasks');

    await page.getByRole('button', { name: /Create Task/i }).first().click();
    await page.getByPlaceholder(/Configure Kubernetes/i).fill(taskTitle);
    await page.getByRole('button', { name: /^Create Task$/i }).last().click();

    const row = page.getByRole('row').filter({ hasText: taskTitle });
    await expect(row).toBeVisible();

    // Delete only the task this test created (new tasks sort last, so never use .first()).
    await row.getByRole('button', { name: 'Delete task' }).click();
    await page.getByRole('button', { name: /^Delete$/i }).click();
    await expect(page.getByRole('row').filter({ hasText: taskTitle })).toHaveCount(0);
  });

  test('Navigate to Projects and Calendar pages', async ({ page }) => {
    await page.goto('/projects');
    await expect(page.getByRole('button', { name: /New Project/i }).first()).toBeVisible();

    await page.goto('/calendar');
    await expect(page.getByText('Sun').first()).toBeVisible();
  });
});
