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

// Barcode lookup — hardware scanners type into an input and submit; this
// resolves the code to a library item instantly.
router.get('/barcode/:code', authenticate, async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT e.*, ec.name as category_name
       FROM equipment e
       LEFT JOIN equipment_categories ec ON e.category_id = ec.id
       WHERE e.barcode = $1 OR e.serial_number = $1
       LIMIT 1`,
      [req.params.code]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'No equipment with that barcode or serial' });
      return;
    }
    res.json(result.rows[0]);
  } catch (err: any) {
    console.error('Barcode lookup error:', err.message);
    res.status(500).json({ error: 'Barcode lookup failed' });
  }
});

const updateEquipmentSchema = createEquipmentSchema.partial();

router.patch(
  '/:id',
  authenticate,
  authorize('admin', 'supervisor'),
  validate(updateEquipmentSchema),
  async (req: Request, res: Response) => {
    try {
      const d = req.body;
      const fields: Record<string, any> = {
        name: d.name,
        category_id: d.categoryId,
        brand: d.brand,
        model: d.model,
        serial_number: d.serialNumber,
        barcode: d.barcode,
        rental_house: d.rentalHouse,
        daily_rate: d.dailyRate,
        replacement_value: d.replacementValue,
        weight_kg: d.weightKg,
        power_draw_watts: d.powerDrawWatts,
        notes: d.notes,
        is_consumable: d.isConsumable,
      };

      const sets: string[] = [];
      const params: any[] = [];
      let idx = 1;
      for (const [col, val] of Object.entries(fields)) {
        if (val !== undefined) {
          sets.push(`${col} = $${idx++}`);
          params.push(val);
        }
      }
      if (sets.length === 0) {
        res.status(400).json({ error: 'No fields to update' });
        return;
      }
      sets.push(`updated_at = NOW()`);
      params.push(req.params.id);

      const result = await query(
        `UPDATE equipment SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`,
        params
      );
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'Equipment not found' });
        return;
      }
      await auditLog(req.user!.id, 'equipment_updated', 'equipment', String(req.params.id), d, req);
      res.json(result.rows[0]);
    } catch (err: any) {
      console.error('Update equipment error:', err.message);
      res.status(500).json({ error: 'Failed to update equipment' });
    }
  }
);

router.delete(
  '/:id',
  authenticate,
  authorize('admin', 'supervisor'),
  async (req: Request, res: Response) => {
    try {
      // Scan history references equipment; detach rather than cascade so past
      // manifests stay intact.
      await query('UPDATE scan_items SET equipment_id = NULL WHERE equipment_id = $1', [
        req.params.id,
      ]);
      const result = await query('DELETE FROM equipment WHERE id = $1 RETURNING id, name', [
        req.params.id,
      ]);
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'Equipment not found' });
        return;
      }
      await auditLog(
        req.user!.id,
        'equipment_deleted',
        'equipment',
        String(req.params.id),
        { name: result.rows[0].name },
        req
      );
      res.json({ deleted: true, id: result.rows[0].id });
    } catch (err: any) {
      console.error('Delete equipment error:', err.message);
      res.status(500).json({ error: 'Failed to delete equipment' });
    }
  }
);

export default router;
