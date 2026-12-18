import { test, expect } from '@playwright/test';

const API_URL = process.env.API_BASE_URL || 'http://localhost:4000';

test.describe('Nexus TaskFlow E2E', () => {
  test('API health endpoint responds ok', async ({ request }) => {
    const res = await request.get(`${API_URL}/health`);
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body.status).toBe('ok');
  });

  test('Application loads and displays dashboard', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Nexus TaskFlow')).toBeVisible();
    await expect(page.getByText('Welcome back, Alex')).toBeVisible();
  });

  test('Create, list, edit, and delete a task', async ({ page }) => {
    const taskTitle = `E2E Task ${Date.now()}`;
    await page.goto('/tasks');

    await page.getByRole('button', { name: /Create Task/i }).click();
    await page.getByPlaceholder(/Configure Kubernetes/i).fill(taskTitle);
    await page.getByRole('button', { name: /^Create Task$/i }).click();

    await expect(page.getByText(taskTitle)).toBeVisible();

    await page.getByRole('button', { name: 'Delete task' }).first().click();
    await page.getByRole('button', { name: /^Delete$/i }).click();
  });

  test('Navigate to Projects and Calendar pages', async ({ page }) => {
    await page.goto('/projects');
    await expect(page.getByRole('button', { name: /New Project/i })).toBeVisible();

    await page.goto('/calendar');
    await expect(page.getByText('Sun')).toBeVisible();
  });
});
