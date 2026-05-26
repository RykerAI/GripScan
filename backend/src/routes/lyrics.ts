import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { analyzeLyrics } from '../services/lyric-analyzer';

const router = Router();

const analyzeSchema = z.object({
  song: z.string().min(1).max(200).trim(),
  artist: z.string().min(1).max(200).trim(),
});

// Partner API key validation (optional — falls through without key for direct access)
function validatePartnerKey(req: Request): boolean {
  const key = req.headers['x-api-key'] ?? req.headers['x-platform-key'];
  if (!key) return true; // open access; production deployments set PARTNER_KEYS env var
  const allowed = (process.env.PARTNER_KEYS ?? '').split(',').filter(Boolean);
  return allowed.length === 0 || allowed.includes(String(key));
}

// POST /api/lyrics/analyze
router.post('/analyze', async (req: Request, res: Response) => {
  if (!validatePartnerKey(req)) {
    res.status(401).json({ error: 'Invalid API key' });
    return;
  }

  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'song and artist are required (max 200 chars each)', details: parsed.error.flatten() });
    return;
  }

  const { song, artist } = parsed.data;

  try {
    const analysis = await analyzeLyrics(song, artist);
    res.json(analysis);
  } catch (err: any) {
    console.error('Lyric analysis error:', err.message);
    if (err.message?.includes('parseable JSON')) {
      res.status(502).json({ error: 'Analysis model returned unexpected output. Try again.' });
    } else {
      res.status(500).json({ error: 'Analysis failed. Please try again.' });
    }
  }
});

// GET /api/lyrics/embed?song=...&artist=...&accent=...
// Returns an HTML snippet ready for iframe embedding by streaming platforms
router.get('/embed', async (req: Request, res: Response) => {
  const song = String(req.query.song ?? '');
  const artist = String(req.query.artist ?? '');
  const accent = String(req.query.accent ?? '#C8922A').replace(/[^#a-fA-F0-9]/g, '');

  if (!song || !artist) {
    res.status(400).send('<p>song and artist query params required</p>');
    return;
  }

  try {
    const analysis = await analyzeLyrics(song, artist);
    const themeTags = analysis.themes
      .slice(0, 6)
      .map((t) => `<span class="tag">${t.tag}</span>`)
      .join('');
    const interpretationCards = analysis.interpretations
      .slice(0, 3)
      .map(
        (i) => `
        <div class="card">
          <div class="card-type">${i.type}</div>
          <h3>${i.title}</h3>
          <p>${i.analysis.split('\n')[0]}</p>
          <blockquote>${i.evidence}</blockquote>
        </div>`
      )
      .join('');

    res.setHeader('Content-Type', 'text/html');
    res.setHeader('X-Frame-Options', 'ALLOWALL');
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;1,400&display=swap" rel="stylesheet" />
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{background:#060608;color:#f2edd7;font-family:-apple-system,sans-serif;padding:24px;min-height:100vh}
    h1{font-family:'Playfair Display',serif;font-size:1.8rem;color:#fff;line-height:1.2}
    .artist{color:${accent};font-size:.85rem;letter-spacing:.12em;text-transform:uppercase;margin-bottom:16px}
    .overview{font-size:.95rem;line-height:1.7;color:#c4bcaa;margin-bottom:24px;border-left:2px solid ${accent};padding-left:16px}
    .themes{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:24px}
    .tag{background:rgba(200,146,42,.12);border:1px solid rgba(200,146,42,.3);color:${accent};padding:4px 10px;border-radius:999px;font-size:.75rem;letter-spacing:.06em;text-transform:uppercase}
    .card{background:#0e0e10;border:1px solid #1e1e22;border-radius:10px;padding:18px;margin-bottom:14px}
    .card-type{color:${accent};font-size:.7rem;letter-spacing:.12em;text-transform:uppercase;margin-bottom:8px}
    h3{font-family:'Playfair Display',serif;font-size:1rem;margin-bottom:10px;color:#fff}
    p{font-size:.85rem;line-height:1.6;color:#9a9080;margin-bottom:10px}
    blockquote{font-style:italic;color:#c4bcaa;border-left:2px solid #1e1e22;padding-left:12px;font-size:.82rem;line-height:1.6}
    .footer{margin-top:24px;font-size:.7rem;color:#444;text-align:center;letter-spacing:.08em;text-transform:uppercase}
    .footer a{color:${accent};text-decoration:none}
  </style>
</head>
<body>
  <p class="artist">${analysis.artist}</p>
  <h1>${analysis.song}</h1>
  <p class="overview">${analysis.overview}</p>
  <div class="themes">${themeTags}</div>
  ${interpretationCards}
  <p class="footer">Powered by <a href="#">Lyric Decoder</a></p>
</body>
</html>`);
  } catch (err: any) {
    console.error('Embed error:', err.message);
    res.status(500).send('<p style="color:#ff6b6b;font-family:sans-serif;padding:24px">Analysis failed. Please try again.</p>');
  }
});

// GET /api/lyrics/integration — SDK/integration documentation payload
router.get('/integration', (_req: Request, res: Response) => {
  res.json({
    api: {
      version: '1.0',
      baseUrl: '/api/lyrics',
      endpoints: {
        analyze: {
          method: 'POST',
          path: '/analyze',
          body: { song: 'string', artist: 'string' },
          headers: { 'X-API-Key': 'your_partner_key (optional)' },
          description: 'Deep AI analysis of a song with live web research',
        },
        embed: {
          method: 'GET',
          path: '/embed',
          query: { song: 'string', artist: 'string', accent: 'hex color (optional)' },
          description: 'Self-contained HTML widget for iframe embedding',
        },
      },
    },
    sdk: {
      javascript: `// Lyric Decoder JS SDK
const decoder = new LyricDecoder({ apiKey: 'YOUR_KEY', baseUrl: 'https://your-deployment.com' });
const analysis = await decoder.analyze({ song: 'XO', artist: 'Beyoncé' });
console.log(analysis.themes, analysis.interpretations);`,
      python: `# Lyric Decoder Python SDK
import requests
r = requests.post('https://your-deployment.com/api/lyrics/analyze',
  json={'song': 'XO', 'artist': 'Beyoncé'},
  headers={'X-API-Key': 'YOUR_KEY'})
analysis = r.json()`,
      embed: `<!-- Drop this anywhere on your platform -->
<iframe
  src="https://your-deployment.com/api/lyrics/embed?song=XO&artist=Beyoncé&accent=%23C8922A"
  width="100%" height="600" frameborder="0"
  style="border-radius:12px; overflow:hidden">
</iframe>`,
    },
    responseSchema: {
      song: 'string',
      artist: 'string',
      overview: 'string',
      themes: '[{ tag: string, category: string }]',
      interpretations: '[{ type, title, analysis, evidence, confidence }]',
      artistContext: 'string',
      culturalMoment: 'string',
      standoutLines: '[{ line: string, annotation: string }]',
      analyzedAt: 'ISO 8601 timestamp',
      _meta: { version: 'string', model: 'string', processingMs: 'number', cached: 'boolean' },
    },
  });
});

export default router;
