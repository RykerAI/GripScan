import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { query } from '../utils/db';
import { authenticate, authorize, auditLog } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { encryptField, decryptField } from '../utils/db';

const router = Router();

const createTruckSchema = z.object({
  name: z.string().min(1).max(255),
  productionId: z.string().uuid(),
  truckNumber: z.string().max(50).optional(),
  licensePlate: z.string().max(20).optional(),
  department: z.enum(['lighting', 'grip', 'electric', 'camera', 'sound', 'art', 'other']).optional(),
});

router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const { productionId } = req.query;
    let sql = `
      SELECT t.*, p.name as production_name,
             (SELECT COUNT(*) FROM scans WHERE truck_id = t.id) as scan_count,
             (SELECT MAX(scanned_at) FROM scans WHERE truck_id = t.id) as last_scanned
      FROM trucks t
      JOIN productions p ON t.production_id = p.id
    `;
    const params: any[] = [];
    if (productionId) {
      sql += ' WHERE t.production_id = $1';
      params.push(productionId);
    }
    sql += ' ORDER BY t.created_at DESC';

    const result = await query(sql, params);

    const trucks = result.rows.map((t) => ({
      ...t,
      licensePlate: t.license_plate_encrypted ? decryptField(t.license_plate_encrypted) : null,
      license_plate_encrypted: undefined,
    }));

    res.json(trucks);
  } catch (err: any) {
    console.error('List trucks error:', err.message);
    res.status(500).json({ error: 'Failed to list trucks' });
  }
});

router.post(
  '/',
  authenticate,
  authorize('admin', 'supervisor'),
  validate(createTruckSchema),
  async (req: Request, res: Response) => {
    try {
      const { name, productionId, truckNumber, licensePlate, department } = req.body;

      const encryptedPlate = licensePlate ? encryptField(licensePlate) : null;

      const result = await query(
        `INSERT INTO trucks (name, production_id, truck_number, license_plate_encrypted, department)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, production_id, truck_number, department, created_at`,
        [name, productionId, truckNumber || null, encryptedPlate, department || 'lighting']
      );

      await auditLog(req.user!.id, 'truck_created', 'truck', result.rows[0].id, { name }, req);
      res.status(201).json({ ...result.rows[0], licensePlate: licensePlate || null });
    } catch (err: any) {
      console.error('Create truck error:', err.message);
      res.status(500).json({ error: 'Failed to create truck' });
    }
  }
);

export default router;
