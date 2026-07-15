import { Router, Request, Response } from 'express';
import { query } from '../utils/db';
import { authenticate } from '../middleware/auth';

const router = Router();

router.get('/dashboard/:productionId', authenticate, async (req: Request, res: Response) => {
  try {
    const prodId = req.params.productionId;

    const [totalScans, recentScans, categoryBreakdown, truckSummary, recentActivity] =
      await Promise.all([
        query(
          `SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE status = 'completed') as completed
           FROM scans WHERE production_id = $1`,
          [prodId]
        ),
        query(
          `SELECT s.id, s.scanned_at, s.status, t.name as truck_name, u.full_name as scanned_by,
                  (SELECT COUNT(*) FROM scan_items WHERE scan_id = s.id) as item_count
           FROM scans s
           LEFT JOIN trucks t ON s.truck_id = t.id
           JOIN users u ON s.scanned_by = u.id
           WHERE s.production_id = $1
           ORDER BY s.scanned_at DESC LIMIT 5`,
          [prodId]
        ),
        query(
          `SELECT si.detected_category as category, SUM(si.quantity) as total_count,
                  COUNT(DISTINCT si.detected_name) as unique_items
           FROM scan_items si
           JOIN scans s ON si.scan_id = s.id
           WHERE s.production_id = $1 AND s.status = 'completed'
           GROUP BY si.detected_category
           ORDER BY total_count DESC`,
          [prodId]
        ),
        query(
          `SELECT t.id, t.name, t.department,
                  (SELECT COUNT(*) FROM scans WHERE truck_id = t.id AND status = 'completed') as scan_count,
                  (SELECT scanned_at FROM scans WHERE truck_id = t.id ORDER BY scanned_at DESC LIMIT 1) as last_scanned
           FROM trucks t
           WHERE t.production_id = $1
           ORDER BY t.name`,
          [prodId]
        ),
        query(
          `SELECT al.action, al.entity_type, al.details, al.created_at, u.full_name
           FROM audit_log al
           LEFT JOIN users u ON al.user_id = u.id
           WHERE al.entity_type IN ('scan', 'scan_item', 'truck')
             AND EXISTS (SELECT 1 FROM scans s WHERE s.id = al.entity_id::uuid AND s.production_id = $1)
           ORDER BY al.created_at DESC LIMIT 10`,
          [prodId]
        ),
      ]);

    res.json({
      totalScans: totalScans.rows[0],
      recentScans: recentScans.rows,
      categoryBreakdown: categoryBreakdown.rows,
      truckSummary: truckSummary.rows,
      recentActivity: recentActivity.rows,
    });
  } catch (err: any) {
    console.error('Dashboard error:', err.message);
    res.status(500).json({ error: 'Failed to load dashboard' });
  }
});

router.get('/inventory/:productionId', authenticate, async (req: Request, res: Response) => {
  try {
    const prodId = req.params.productionId;

    const result = await query(
      `SELECT
        si.detected_name as name,
        si.detected_category as category,
        si.detected_brand as brand,
        si.detected_model as model,
        SUM(si.quantity) as total_quantity,
        AVG(si.confidence) as avg_confidence,
        COUNT(DISTINCT s.id) as seen_in_scans,
        MAX(s.scanned_at) as last_seen,
        t.name as truck_name,
        BOOL_OR(si.verified) as any_verified
       FROM scan_items si
       JOIN scans s ON si.scan_id = s.id
       LEFT JOIN trucks t ON s.truck_id = t.id
       WHERE s.production_id = $1 AND s.status = 'completed'
       GROUP BY si.detected_name, si.detected_category, si.detected_brand, si.detected_model, t.name
       ORDER BY si.detected_category, si.detected_name`,
      [prodId]
    );

    res.json(result.rows);
  } catch (err: any) {
    console.error('Inventory report error:', err.message);
    res.status(500).json({ error: 'Failed to generate inventory report' });
  }
});

export default router;
