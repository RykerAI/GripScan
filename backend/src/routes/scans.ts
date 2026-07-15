import { Router, Request, Response } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { z } from 'zod';
import { query, transaction } from '../utils/db';
import { authenticate, authorize, auditLog } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { scanImages, SCAN_DOMAINS, ScanDomain } from '../services/ai-scanner';
import { waitUntil } from '@vercel/functions';

const router = Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

router.post(
  '/',
  authenticate,
  authorize('admin', 'supervisor', 'crew'),
  upload.array('images', 10),
  async (req: Request, res: Response) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        res.status(400).json({ error: 'At least one image is required' });
        return;
      }

      const { truckId, productionId, scanType, notes, location } = req.body;
      const domain: ScanDomain = SCAN_DOMAINS.includes(req.body.domain)
        ? req.body.domain
        : 'film_production';

      if (!productionId) {
        res.status(400).json({ error: 'productionId is required' });
        return;
      }

      const memberCheck = await query(
        'SELECT id FROM production_members WHERE production_id = $1 AND user_id = $2',
        [productionId, req.user!.id]
      );
      if (memberCheck.rows.length === 0 && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'Not a member of this production' });
        return;
      }

      const scanResult = await query(
        `INSERT INTO scans (truck_id, production_id, scanned_by, scan_type, status, notes, location, domain)
         VALUES ($1, $2, $3, $4, 'processing', $5, $6, $7)
         RETURNING id`,
        [truckId || null, productionId, req.user!.id, scanType || 'full', notes || null, location || null, domain]
      );
      const scanId = scanResult.rows[0].id;

      res.status(202).json({
        scanId,
        status: 'processing',
        message: 'Scan submitted. Processing images with AI...',
      });

      // The scan is processed after we return 202. On Vercel the function would
      // freeze once the response is sent, so register the work with waitUntil()
      // to keep the instance alive until it finishes. Locally (long-running
      // server) the promise simply runs in the background.
      const backgroundWork = processImagesAsync(scanId, files, req.user!.id, req, domain).catch(
        (err) => {
          console.error('Background scan processing error:', err);
        }
      );
      if (process.env.VERCEL) {
        waitUntil(backgroundWork);
      }
    } catch (err: any) {
      console.error('Scan creation error:', err.message);
      res.status(500).json({ error: 'Failed to create scan' });
    }
  }
);

async function processImagesAsync(
  scanId: string,
  files: Express.Multer.File[],
  userId: string,
  req: Request,
  domain: ScanDomain = 'film_production'
) {
  try {
    const processedImages = await Promise.all(
      files.map(async (file) => {
        const buffer = await sharp(file.buffer)
          .resize(2048, 2048, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer();
        return {
          base64: buffer.toString('base64'),
          mimeType: 'image/jpeg',
        };
      })
    );

    const aiResult = await scanImages(processedImages, domain);

    await transaction(async (client) => {
      for (const item of aiResult.items) {
        // Exact name / brand+model match first, then pg_trgm fuzzy match so
        // "ARRI SkyPanel S-60C" still links to the library's "ARRI SkyPanel S60-C".
        const equipMatch = await client.query(
          `SELECT id FROM equipment
           WHERE LOWER(name) = LOWER($1)
              OR (brand IS NOT NULL AND LOWER(brand) = LOWER($2) AND model IS NOT NULL AND LOWER(model) = LOWER($3))
              OR similarity(name, $1) > 0.45
           ORDER BY (LOWER(name) = LOWER($1)) DESC, similarity(name, $1) DESC
           LIMIT 1`,
          [item.name, item.brand || '', item.model || '']
        );

        await client.query(
          `INSERT INTO scan_items
           (scan_id, equipment_id, detected_name, detected_category, detected_brand, detected_model,
            quantity, confidence, condition, location_in_truck, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            scanId,
            equipMatch.rows[0]?.id || null,
            item.name,
            item.category,
            item.brand,
            item.model,
            item.quantity,
            item.confidence,
            item.condition,
            item.locationInTruck,
            item.notes,
          ]
        );
      }

      await client.query(
        `UPDATE scans SET
           status = 'completed',
           ai_raw_response = $1,
           completed_at = NOW()
         WHERE id = $2`,
        [JSON.stringify(aiResult), scanId]
      );

      const scan = await client.query('SELECT production_id, truck_id FROM scans WHERE id = $1', [
        scanId,
      ]);
      await client.query(
        `INSERT INTO inventory_snapshots (production_id, truck_id, scan_id, snapshot_data, total_items, total_value, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          scan.rows[0].production_id,
          scan.rows[0].truck_id,
          scanId,
          JSON.stringify(aiResult),
          aiResult.totalItemCount,
          aiResult.items.reduce((sum, i) => sum + (i.quantity || 1) * 0, 0),
          userId,
        ]
      );
    });

    await auditLog(
      userId,
      'scan_completed',
      'scan',
      scanId,
      { itemCount: aiResult.totalItemCount },
      req
    );
  } catch (err: any) {
    console.error('AI scan processing error:', err.message);
    await query("UPDATE scans SET status = 'failed', completed_at = NOW() WHERE id = $1", [
      scanId,
    ]);
  }
}

router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT s.*, u.full_name as scanned_by_name, t.name as truck_name, p.name as production_name
       FROM scans s
       JOIN users u ON s.scanned_by = u.id
       LEFT JOIN trucks t ON s.truck_id = t.id
       JOIN productions p ON s.production_id = p.id
       WHERE s.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Scan not found' });
      return;
    }

    const scan = result.rows[0];

    const items = await query(
      `SELECT si.*, e.name as known_equipment_name, e.replacement_value
       FROM scan_items si
       LEFT JOIN equipment e ON si.equipment_id = e.id
       WHERE si.scan_id = $1
       ORDER BY si.detected_category, si.detected_name`,
      [req.params.id]
    );

    res.json({
      ...scan,
      items: items.rows,
    });
  } catch (err: any) {
    console.error('Get scan error:', err.message);
    res.status(500).json({ error: 'Failed to fetch scan' });
  }
});

router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const { productionId, truckId, status, limit = '20', offset = '0' } = req.query;

    let sql = `
      SELECT s.id, s.scan_type, s.status, s.scanned_at, s.completed_at, s.location,
             u.full_name as scanned_by_name, t.name as truck_name, p.name as production_name,
             (SELECT COUNT(*) FROM scan_items WHERE scan_id = s.id) as item_count
      FROM scans s
      JOIN users u ON s.scanned_by = u.id
      LEFT JOIN trucks t ON s.truck_id = t.id
      JOIN productions p ON s.production_id = p.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIdx = 1;

    if (productionId) {
      sql += ` AND s.production_id = $${paramIdx++}`;
      params.push(productionId);
    }
    if (truckId) {
      sql += ` AND s.truck_id = $${paramIdx++}`;
      params.push(truckId);
    }
    if (status) {
      sql += ` AND s.status = $${paramIdx++}`;
      params.push(status);
    }

    sql += ` ORDER BY s.scanned_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx}`;
    params.push(Math.min(parseInt(limit as string) || 20, 100));
    params.push(parseInt(offset as string) || 0);

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err: any) {
    console.error('List scans error:', err.message);
    res.status(500).json({ error: 'Failed to list scans' });
  }
});

// Reconciliation: diff two completed scans of the same space.
// :id is the baseline (e.g. check-out), :otherId the current state (check-in).
router.get('/:id/compare/:otherId', authenticate, async (req: Request, res: Response) => {
  try {
    const baseId = String(req.params.id);
    const otherId = String(req.params.otherId);
    const scansResult = await query(
      `SELECT s.id, s.status, s.scanned_at, s.location, s.domain, s.production_id,
              t.name as truck_name, p.name as production_name, u.full_name as scanned_by_name
       FROM scans s
       LEFT JOIN trucks t ON s.truck_id = t.id
       JOIN productions p ON s.production_id = p.id
       JOIN users u ON s.scanned_by = u.id
       WHERE s.id = ANY($1::uuid[])`,
      [[baseId, otherId]]
    );

    const baseline = scansResult.rows.find((r) => r.id === baseId);
    const current = scansResult.rows.find((r) => r.id === otherId);
    if (!baseline || !current) {
      res.status(404).json({ error: 'One or both scans not found' });
      return;
    }
    if (baseline.status !== 'completed' || current.status !== 'completed') {
      res.status(400).json({ error: 'Both scans must be completed to compare' });
      return;
    }

    if (req.user!.role !== 'admin') {
      const membership = await query(
        `SELECT DISTINCT production_id FROM production_members
         WHERE user_id = $1 AND production_id = ANY($2::uuid[])`,
        [req.user!.id, [baseline.production_id, current.production_id]]
      );
      const memberOf = new Set(membership.rows.map((r) => r.production_id));
      if (!memberOf.has(baseline.production_id) || !memberOf.has(current.production_id)) {
        res.status(403).json({ error: 'Not a member of these productions' });
        return;
      }
    }

    const itemsResult = await query(
      `SELECT si.scan_id, si.detected_name, si.detected_category, si.detected_brand,
              si.quantity, si.location_in_truck, e.replacement_value
       FROM scan_items si
       LEFT JOIN equipment e ON si.equipment_id = e.id
       WHERE si.scan_id = ANY($1::uuid[])`,
      [[baseId, otherId]]
    );

    interface Agg {
      name: string;
      category: string | null;
      brand: string | null;
      quantity: number;
      location: string | null;
      unitValue: number | null;
    }
    const aggregate = (scanId: string): Map<string, Agg> => {
      const map = new Map<string, Agg>();
      for (const row of itemsResult.rows.filter((r) => r.scan_id === scanId)) {
        const key = row.detected_name.trim().toLowerCase();
        const existing = map.get(key);
        if (existing) {
          existing.quantity += row.quantity;
        } else {
          map.set(key, {
            name: row.detected_name,
            category: row.detected_category,
            brand: row.detected_brand,
            quantity: row.quantity,
            location: row.location_in_truck,
            unitValue: row.replacement_value ? parseFloat(row.replacement_value) : null,
          });
        }
      }
      return map;
    };

    const baseMap = aggregate(baseId);
    const currMap = aggregate(otherId);

    const missing: any[] = [];
    const changed: any[] = [];
    let matchedCount = 0;
    let valueAtRisk = 0;

    for (const [key, base] of baseMap) {
      const curr = currMap.get(key);
      if (!curr) {
        missing.push({ ...base, missingQuantity: base.quantity });
        if (base.unitValue) valueAtRisk += base.unitValue * base.quantity;
      } else if (curr.quantity !== base.quantity) {
        changed.push({
          ...base,
          baselineQuantity: base.quantity,
          currentQuantity: curr.quantity,
          delta: curr.quantity - base.quantity,
        });
        if (curr.quantity < base.quantity && base.unitValue) {
          valueAtRisk += base.unitValue * (base.quantity - curr.quantity);
        }
      } else {
        matchedCount++;
      }
    }

    const added = [...currMap.entries()]
      .filter(([key]) => !baseMap.has(key))
      .map(([, item]) => ({ ...item, addedQuantity: item.quantity }));

    const totalQty = (m: Map<string, Agg>) =>
      [...m.values()].reduce((s, i) => s + i.quantity, 0);

    res.json({
      baseline,
      current,
      missing,
      added,
      changed,
      matchedCount,
      stats: {
        baselineTotal: totalQty(baseMap),
        currentTotal: totalQty(currMap),
        baselineUniqueItems: baseMap.size,
        currentUniqueItems: currMap.size,
        valueAtRisk: Math.round(valueAtRisk * 100) / 100,
      },
    });
  } catch (err: any) {
    console.error('Compare scans error:', err.message);
    res.status(500).json({ error: 'Failed to compare scans' });
  }
});

// Promote a detected-but-unknown item into the equipment library and link
// the scan item to it, so future scans auto-match.
router.post(
  '/items/:itemId/add-to-library',
  authenticate,
  authorize('admin', 'supervisor'),
  async (req: Request, res: Response) => {
    try {
      const itemId = String(req.params.itemId);
      const itemResult = await query('SELECT * FROM scan_items WHERE id = $1', [itemId]);
      if (itemResult.rows.length === 0) {
        res.status(404).json({ error: 'Scan item not found' });
        return;
      }
      const item = itemResult.rows[0];
      if (item.equipment_id) {
        res.status(409).json({ error: 'Item is already linked to the library' });
        return;
      }

      const equipment = await transaction(async (client) => {
        let categoryId: string | null = null;
        if (item.detected_category) {
          const catResult = await client.query(
            'SELECT id FROM equipment_categories WHERE LOWER(name) = LOWER($1)',
            [item.detected_category]
          );
          if (catResult.rows.length > 0) {
            categoryId = catResult.rows[0].id;
          } else {
            const newCat = await client.query(
              `INSERT INTO equipment_categories (name, description, icon)
               VALUES ($1, 'Added from scan', 'package') RETURNING id`,
              [item.detected_category]
            );
            categoryId = newCat.rows[0].id;
          }
        }

        const equip = await client.query(
          `INSERT INTO equipment (name, category_id, brand, model)
           VALUES ($1, $2, $3, $4) RETURNING *`,
          [item.detected_name, categoryId, item.detected_brand, item.detected_model]
        );

        await client.query('UPDATE scan_items SET equipment_id = $1 WHERE id = $2', [
          equip.rows[0].id,
          itemId,
        ]);

        return equip.rows[0];
      });

      await auditLog(
        req.user!.id,
        'equipment_created_from_scan',
        'equipment',
        equipment.id,
        { name: equipment.name, scanItemId: itemId },
        req
      );
      res.status(201).json(equipment);
    } catch (err: any) {
      console.error('Add to library error:', err.message);
      res.status(500).json({ error: 'Failed to add item to library' });
    }
  }
);

const verifyItemSchema = z.object({
  verified: z.boolean(),
  notes: z.string().max(1000).optional(),
});

router.patch(
  '/items/:itemId/verify',
  authenticate,
  authorize('admin', 'supervisor', 'crew'),
  validate(verifyItemSchema),
  async (req: Request, res: Response) => {
    try {
      const { verified, notes } = req.body;
      const result = await query(
        `UPDATE scan_items
         SET verified = $1, verified_by = $2, verified_at = NOW(), notes = COALESCE($3, notes)
         WHERE id = $4
         RETURNING *`,
        [verified, req.user!.id, notes || null, req.params.itemId]
      );

      if (result.rows.length === 0) {
        res.status(404).json({ error: 'Scan item not found' });
        return;
      }

      await auditLog(
        req.user!.id,
        'item_verified',
        'scan_item',
        String(req.params.itemId),
        { verified },
        req
      );

      res.json(result.rows[0]);
    } catch (err: any) {
      console.error('Verify item error:', err.message);
      res.status(500).json({ error: 'Failed to verify item' });
    }
  }
);

export default router;
