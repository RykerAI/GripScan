import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { query } from '../utils/db';
import { authenticate, authorize, auditLog } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.get('/categories', authenticate, async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT ec.*,
              (SELECT COUNT(*) FROM equipment WHERE category_id = ec.id) as item_count
       FROM equipment_categories ec
       ORDER BY ec.name`
    );
    res.json(result.rows);
  } catch (err: any) {
    console.error('List categories error:', err.message);
    res.status(500).json({ error: 'Failed to list categories' });
  }
});

router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const { categoryId, search, limit = '50', offset = '0' } = req.query;

    let sql = `
      SELECT e.*, ec.name as category_name
      FROM equipment e
      LEFT JOIN equipment_categories ec ON e.category_id = ec.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let idx = 1;

    if (categoryId) {
      sql += ` AND e.category_id = $${idx++}`;
      params.push(categoryId);
    }
    if (search) {
      sql += ` AND (e.name ILIKE $${idx} OR e.brand ILIKE $${idx} OR e.model ILIKE $${idx++})`;
      params.push(`%${search}%`);
    }

    sql += ` ORDER BY ec.name, e.name LIMIT $${idx++} OFFSET $${idx}`;
    params.push(Math.min(parseInt(limit as string) || 50, 200));
    params.push(parseInt(offset as string) || 0);

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err: any) {
    console.error('List equipment error:', err.message);
    res.status(500).json({ error: 'Failed to list equipment' });
  }
});

const createEquipmentSchema = z.object({
  name: z.string().min(1).max(255),
  categoryId: z.string().uuid().optional(),
  brand: z.string().max(255).optional(),
  model: z.string().max(255).optional(),
  serialNumber: z.string().max(255).optional(),
  barcode: z.string().max(255).optional(),
  rentalHouse: z.string().max(255).optional(),
  dailyRate: z.number().min(0).optional(),
  replacementValue: z.number().min(0).optional(),
  weightKg: z.number().min(0).optional(),
  powerDrawWatts: z.number().int().min(0).optional(),
  notes: z.string().optional(),
  isConsumable: z.boolean().optional(),
});

router.post(
  '/',
  authenticate,
  authorize('admin', 'supervisor'),
  validate(createEquipmentSchema),
  async (req: Request, res: Response) => {
    try {
      const d = req.body;
      const result = await query(
        `INSERT INTO equipment (name, category_id, brand, model, serial_number, barcode,
         rental_house, daily_rate, replacement_value, weight_kg, power_draw_watts, notes, is_consumable)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          d.name, d.categoryId || null, d.brand || null, d.model || null,
          d.serialNumber || null, d.barcode || null, d.rentalHouse || null,
          d.dailyRate || null, d.replacementValue || null, d.weightKg || null,
          d.powerDrawWatts || null, d.notes || null, d.isConsumable || false,
        ]
      );
      await auditLog(req.user!.id, 'equipment_created', 'equipment', result.rows[0].id, { name: d.name }, req);
      res.status(201).json(result.rows[0]);
    } catch (err: any) {
      console.error('Create equipment error:', err.message);
      res.status(500).json({ error: 'Failed to create equipment' });
    }
  }
);

export default router;
