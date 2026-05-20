import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { query } from '../utils/db';
import { authenticate, authorize, auditLog } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

const createProductionSchema = z.object({
  name: z.string().min(1).max(255),
  productionCode: z.string().min(1).max(50).optional(),
  status: z.enum(['pre_production', 'active', 'wrapped', 'archived']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    let result;
    if (req.user!.role === 'admin') {
      result = await query(
        `SELECT p.*, u.full_name as created_by_name,
                (SELECT COUNT(*) FROM trucks WHERE production_id = p.id) as truck_count,
                (SELECT COUNT(*) FROM scans WHERE production_id = p.id) as scan_count
         FROM productions p
         LEFT JOIN users u ON p.created_by = u.id
         ORDER BY p.updated_at DESC`
      );
    } else {
      result = await query(
        `SELECT p.*, u.full_name as created_by_name,
                pm.role as member_role, pm.department as member_department,
                (SELECT COUNT(*) FROM trucks WHERE production_id = p.id) as truck_count,
                (SELECT COUNT(*) FROM scans WHERE production_id = p.id) as scan_count
         FROM productions p
         JOIN production_members pm ON pm.production_id = p.id AND pm.user_id = $1
         LEFT JOIN users u ON p.created_by = u.id
         ORDER BY p.updated_at DESC`,
        [req.user!.id]
      );
    }
    res.json(result.rows);
  } catch (err: any) {
    console.error('List productions error:', err.message);
    res.status(500).json({ error: 'Failed to list productions' });
  }
});

router.post(
  '/',
  authenticate,
  authorize('admin', 'supervisor'),
  validate(createProductionSchema),
  async (req: Request, res: Response) => {
    try {
      const { name, productionCode, status, startDate, endDate } = req.body;
      const result = await query(
        `INSERT INTO productions (name, production_code, status, start_date, end_date, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          name,
          productionCode || null,
          status || 'active',
          startDate || null,
          endDate || null,
          req.user!.id,
        ]
      );

      await query(
        `INSERT INTO production_members (production_id, user_id, role, department)
         VALUES ($1, $2, 'admin', 'Production')`,
        [result.rows[0].id, req.user!.id]
      );

      await auditLog(req.user!.id, 'production_created', 'production', result.rows[0].id, { name }, req);
      res.status(201).json(result.rows[0]);
    } catch (err: any) {
      if (err.code === '23505') {
        res.status(409).json({ error: 'Production code already exists' });
        return;
      }
      console.error('Create production error:', err.message);
      res.status(500).json({ error: 'Failed to create production' });
    }
  }
);

router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT p.*, u.full_name as created_by_name
       FROM productions p
       LEFT JOIN users u ON p.created_by = u.id
       WHERE p.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Production not found' });
      return;
    }

    const trucks = await query('SELECT * FROM trucks WHERE production_id = $1', [req.params.id]);
    const members = await query(
      `SELECT pm.*, u.full_name, u.email
       FROM production_members pm
       JOIN users u ON pm.user_id = u.id
       WHERE pm.production_id = $1`,
      [req.params.id]
    );

    res.json({
      ...result.rows[0],
      trucks: trucks.rows,
      members: members.rows,
    });
  } catch (err: any) {
    console.error('Get production error:', err.message);
    res.status(500).json({ error: 'Failed to fetch production' });
  }
});

export default router;
