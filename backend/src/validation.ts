import { z } from 'zod';

// The UI sends null for an empty description and a plain YYYY-MM-DD for due dates.
const optionalText = z
  .string()
  .max(3000)
  .nullable()
  .optional()
  .transform((v) => v ?? '');

const dueDate = z
  .union([z.string().date(), z.string().datetime({ offset: true })])
  .nullable()
  .optional();

export const taskSchema = z.object({
  project_id: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().min(1).max(180),
  description: optionalText,
  status: z.enum(['pending', 'in_progress', 'completed']).default('pending'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  due_date: dueDate,
});

export const projectSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: optionalText,
  status: z.enum(['active', 'on_hold', 'completed']).default('active'),
});
