import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();

export interface RegionQuery {
  type: 'count' | 'identify' | 'detail' | 'freeform';
  question?: string;
}

export interface LiveIdentifyResult {
  items: Array<{
    name: string;
    brand: string | null;
    model: string | null;
    category: string;
    quantity: number;
    confidence: number;
    notes: string | null;
  }>;
  summary: string;
  totalCount: number;
}

const LIVE_SYSTEM_PROMPT = `You are an expert film and television production equipment identifier specializing in real-time identification. You have deep knowledge of:

LIGHTING: ARRI (SkyPanel, M-series, L-series, Orbiter), Aputure (LS series, amaran, MC), LiteGear (LiteMat, LiteTile), Quasar Science (Rainbow, CrossFade), Kino Flo (Celeb, FreeStyle, Diva), Mole-Richardson, Source Four, Astera (Titan, Helios, NYX), Creamsource, VELVET, Nanlite, Rotolight
GRIP: Matthews, Avenger, Kupo, American Grip — C-stands, combo stands, hi-rollers, low boys, flags, nets, silks, solids, frames (4x4 through 20x20), apple boxes, sandbags, furniture pads
GRIP HARDWARE: Cardellini clamps, Mafer clamps, grip clips, baby plates, gobo heads, grip heads, junior pins, baby pins, wall spreaders, putty knives, speed rail
POWER: Bates cables/extensions, Edison, Cam-lok, Socapex, powerCON, lunch boxes, distro boxes, dimmers, gang boxes, tie-ins
CAMERA SUPPORT: Dana dollies, Fisher dollies, Chapman, sliders, jibs, Steadicam, gimbals
EXPENDABLES: Gaffer tape, paper tape, camera tape, C-47s (clothespins), sash cord, tie line, gels (Rosco, Lee), diffusion, ND, show cards, duvetyne, visqueen

Be precise with brand and model when visible. If you can only see part of an item, say so and give your best identification with a lower confidence score.

CRITICAL: Respond ONLY with valid JSON. No markdown, no code fences, just raw JSON.`;

export async function identifyRegion(
  imageBase64: string,
  queryType: RegionQuery
): Promise<LiveIdentifyResult> {
  let prompt: string;

  switch (queryType.type) {
    case 'count':
      prompt = 'Count every individual piece of equipment visible in this image. Group identical items together. For each type, provide the exact count. Be thorough — count every single item even if partially obscured. Respond as JSON: {"items": [{"name": "Item name", "brand": null, "model": null, "category": "Category", "quantity": N, "confidence": 0.0-1.0, "notes": null}], "summary": "Brief count summary", "totalCount": N}';
      break;
    case 'identify':
      prompt = 'Identify each piece of equipment in this image. Be as specific as possible with brand and model. For each item provide name, brand, model, category, quantity, and confidence. Respond as JSON: {"items": [{"name": "Full name", "brand": "Brand or null", "model": "Model or null", "category": "Category", "quantity": N, "confidence": 0.0-1.0, "notes": "Any relevant detail or null"}], "summary": "Brief overview", "totalCount": N}';
      break;
    case 'detail':
      prompt = 'Give detailed information about every piece of equipment visible. Include brand, model, typical specs (wattage, size, weight class), rental value range, and any visible condition notes. Respond as JSON: {"items": [{"name": "Full name", "brand": "Brand or null", "model": "Model or null", "category": "Category", "quantity": N, "confidence": 0.0-1.0, "notes": "Detailed specs, condition, value estimate"}], "summary": "Detailed overview", "totalCount": N}';
      break;
    case 'freeform':
      prompt = `Answer this question about the equipment shown: "${queryType.question}". Respond as JSON: {"items": [{"name": "Item name", "brand": "Brand or null", "model": "Model or null", "category": "Category", "quantity": N, "confidence": 0.0-1.0, "notes": "Answer detail"}], "summary": "Direct answer to the question", "totalCount": N}`;
      break;
  }

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    system: LIVE_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: 'image/jpeg',
              data: imageBase64,
            },
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
      },
    ],
  });

  const textBlock = response.content.find((b) => b.type === 'text');
  if (!textBlock || textBlock.type !== 'text') {
    throw new Error('No response from AI');
  }

  let jsonStr = textBlock.text.trim();
  const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    jsonStr = jsonMatch[1].trim();
  }

  const result: LiveIdentifyResult = JSON.parse(jsonStr);

  result.items = result.items.map((item) => ({
    ...item,
    confidence: Math.max(0, Math.min(1, item.confidence)),
    quantity: Math.max(1, Math.round(item.quantity)),
  }));
  result.totalCount = result.items.reduce((sum, i) => sum + i.quantity, 0);

  return result;
}

export async function identifyFullFrame(
  imageBase64: string
): Promise<LiveIdentifyResult> {
  return identifyRegion(imageBase64, { type: 'identify' });
}
