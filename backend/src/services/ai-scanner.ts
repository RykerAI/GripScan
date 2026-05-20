import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();

export interface DetectedItem {
  name: string;
  category: string;
  brand: string | null;
  model: string | null;
  quantity: number;
  confidence: number;
  condition: 'excellent' | 'good' | 'fair' | 'damaged' | 'unknown';
  locationInTruck: string | null;
  notes: string | null;
}

export interface ScanResult {
  items: DetectedItem[];
  summary: string;
  totalItemCount: number;
  warnings: string[];
}

const SYSTEM_PROMPT = `You are an expert film and television production equipment identifier. You work in the lighting and grip departments and have extensive knowledge of:

LIGHTING EQUIPMENT:
- HMI lights (ARRI M-series, Alpha series, Joker, K5600)
- LED panels and fixtures (ARRI SkyPanel, LiteMat, Aputure, Quasar Science, Kino Flo Celeb, Astera)
- Tungsten fixtures (ARRI, Mole-Richardson, Source Four)
- Fluorescent fixtures (Kino Flo)
- Practicals and specialty lights

GRIP EQUIPMENT:
- C-stands (Matthews, Avenger, Kupo)
- Combo stands, hi-hi rollers, low boys
- Flags, nets, silks (singles, doubles, solids) in all sizes (18x24, 24x36, 4x4, 6x6, 8x8, 12x12, 20x20)
- Frames (4x4, 6x6, 8x8, 12x12, 20x20, butterfly/overhead)
- Grip heads, gobo heads, baby plates
- Clamps (Cardellini, Mafer, furniture clamps, bar clamps)
- Apple boxes (full, half, quarter, pancake)
- Sandbags (25lb, 35lb)

POWER & DISTRIBUTION:
- Cable types (Bates, Edison, stage pin, Socapex, powerCON)
- Distro boxes (Cam-lok, Bates)
- Generators (tow-behind, putt-putt)
- Dimmers and controllers

CAMERA SUPPORT & RIGGING:
- Speed rail, pipe, truss
- Scissor lifts, condors
- Dollies, sliders

EXPENDABLES:
- Tape (paper, gaff, camera)
- Gels (CTO, CTB, ND, diffusion - Rosco, Lee)
- Clothespins (C-47s), sash cord, tie line

Analyze the provided image(s) of a production truck or equipment layout. Identify every visible piece of equipment. For each item:
1. Provide the specific name (be as precise as possible with brand and model)
2. Categorize it (Lighting Fixtures, Lighting Accessories, Lighting Stands & Rigging, Power & Distribution, Grip Equipment, Grip Hardware, Camera Support, Expendables)
3. Identify the brand if visible
4. Identify the model if visible
5. Count the quantity visible
6. Rate your confidence (0.0-1.0) in the identification
7. Note the apparent condition
8. Describe where in the truck/layout it's located
9. Add any relevant notes

Respond ONLY with valid JSON in this exact format:
{
  "items": [
    {
      "name": "Full item name",
      "category": "Category name",
      "brand": "Brand or null",
      "model": "Model or null",
      "quantity": 1,
      "confidence": 0.85,
      "condition": "good",
      "locationInTruck": "Upper shelf, driver side",
      "notes": "Any relevant notes or null"
    }
  ],
  "summary": "Brief overview of what was found",
  "totalItemCount": 0,
  "warnings": ["Any concerns about damaged items, missing items, or safety issues"]
}`;

export async function scanEquipmentImage(
  imageBase64: string,
  mimeType: string = 'image/jpeg'
): Promise<ScanResult> {
  const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
  const mediaType = validTypes.includes(mimeType as any)
    ? (mimeType as (typeof validTypes)[number])
    : 'image/jpeg';

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mediaType,
              data: imageBase64,
            },
          },
          {
            type: 'text',
            text: 'Analyze this image and identify all film/TV production equipment visible. Be thorough - count every item you can see including duplicates. Provide your response as JSON only.',
          },
        ],
      },
    ],
  });

  const textBlock = response.content.find((b) => b.type === 'text');
  if (!textBlock || textBlock.type !== 'text') {
    throw new Error('No text response from AI');
  }

  let jsonStr = textBlock.text.trim();
  const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    jsonStr = jsonMatch[1].trim();
  }

  const result: ScanResult = JSON.parse(jsonStr);

  result.items = result.items.map((item) => ({
    ...item,
    confidence: Math.max(0, Math.min(1, item.confidence)),
    quantity: Math.max(1, Math.round(item.quantity)),
    condition: ['excellent', 'good', 'fair', 'damaged', 'unknown'].includes(item.condition)
      ? item.condition
      : 'unknown',
  }));

  result.totalItemCount = result.items.reduce((sum, item) => sum + item.quantity, 0);

  return result;
}

export async function scanMultipleImages(
  images: Array<{ base64: string; mimeType: string }>
): Promise<ScanResult> {
  const content: Anthropic.Messages.ContentBlockParam[] = [];

  for (const img of images) {
    const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
    const mediaType = validTypes.includes(img.mimeType as any)
      ? (img.mimeType as (typeof validTypes)[number])
      : 'image/jpeg';

    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: mediaType,
        data: img.base64,
      },
    });
  }

  content.push({
    type: 'text',
    text: `These ${images.length} images show different angles/sections of the same truck or equipment layout. Analyze ALL images together and provide a single comprehensive inventory. Avoid counting the same item twice if it appears in multiple images. Provide your response as JSON only.`,
  });

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content }],
  });

  const textBlock = response.content.find((b) => b.type === 'text');
  if (!textBlock || textBlock.type !== 'text') {
    throw new Error('No text response from AI');
  }

  let jsonStr = textBlock.text.trim();
  const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    jsonStr = jsonMatch[1].trim();
  }

  const result: ScanResult = JSON.parse(jsonStr);
  result.items = result.items.map((item) => ({
    ...item,
    confidence: Math.max(0, Math.min(1, item.confidence)),
    quantity: Math.max(1, Math.round(item.quantity)),
    condition: ['excellent', 'good', 'fair', 'damaged', 'unknown'].includes(item.condition)
      ? item.condition
      : 'unknown',
  }));
  result.totalItemCount = result.items.reduce((sum, item) => sum + item.quantity, 0);

  return result;
}
