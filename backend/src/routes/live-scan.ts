import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { authenticate, authorize, auditLog } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { identifyRegion, identifyFullFrame } from '../services/ai-live-scanner';

const router = Router();

const regionQuerySchema = z.object({
  image: z.string().min(100),
  queryType: z.enum(['count', 'identify', 'detail', 'freeform']),
  question: z.string().max(500).optional(),
  regionBounds: z
    .object({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    })
    .optional(),
});

router.post(
  '/identify',
  authenticate,
  authorize('admin', 'supervisor', 'crew'),
  validate(regionQuerySchema),
  async (req: Request, res: Response) => {
    try {
      const { image, queryType, question } = req.body;

      const base64Data = image.replace(/^data:image\/\w+;base64,/, '');

      const result = await identifyRegion(base64Data, {
        type: queryType,
        question,
      });

      await auditLog(
        req.user!.id,
        'live_scan_query',
        'live_scan',
        undefined,
        { queryType, itemCount: result.totalCount },
        req
      );

      res.json(result);
    } catch (err: any) {
      console.error('Live scan error:', err.message);
      res.status(500).json({ error: 'Failed to analyze image' });
    }
  }
);

router.post(
  '/frame',
  authenticate,
  authorize('admin', 'supervisor', 'crew'),
  async (req: Request, res: Response) => {
    try {
      const { image } = req.body;
      if (!image || typeof image !== 'string') {
        res.status(400).json({ error: 'Image data required' });
        return;
      }

      const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
      const result = await identifyFullFrame(base64Data);

      res.json(result);
    } catch (err: any) {
      console.error('Frame scan error:', err.message);
      res.status(500).json({ error: 'Failed to analyze frame' });
    }
  }
);

export default router;
