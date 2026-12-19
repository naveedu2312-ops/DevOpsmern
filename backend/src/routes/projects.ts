import { safeRouter } from '../middleware/async.js';
import { query } from '../db/pool.js';
import { projectSchema } from '../validation.js';
export const projectsRouter = safeRouter();
projectsRouter.get('/', async (_req,res) => { const { rows } = await query(`SELECT p.*, COUNT(t.id)::int task_count, COUNT(t.id) FILTER (WHERE t.status='completed')::int completed_count FROM projects p LEFT JOIN tasks t ON t.project_id=p.id GROUP BY p.id ORDER BY p.created_at DESC`); res.json(rows); });
projectsRouter.post('/', async (req,res) => { const d=projectSchema.parse(req.body); const {rows}=await query('INSERT INTO projects (name,description,status) VALUES ($1,$2,$3) RETURNING *',[d.name,d.description,d.status]); res.status(201).json(rows[0]); });
projectsRouter.put('/:id', async (req,res) => { const d=projectSchema.parse(req.body); const {rows}=await query('UPDATE projects SET name=$1,description=$2,status=$3,updated_at=NOW() WHERE id=$4 RETURNING *',[d.name,d.description,d.status,req.params.id]); if(!rows[0]) return res.status(404).json({error:'Project not found'}); res.json(rows[0]); });
projectsRouter.delete('/:id', async (req,res) => { const result=await query('DELETE FROM projects WHERE id=$1',[req.params.id]); if(!result.rowCount) return res.status(404).json({error:'Project not found'}); res.status(204).end(); });
