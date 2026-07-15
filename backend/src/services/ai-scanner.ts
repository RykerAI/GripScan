import Anthropic from '@anthropic-ai/sdk';

// Retries cover transient 429/5xx so a momentary blip never fails a crew's scan.
const client = new Anthropic({ maxRetries: 4 });

const MODEL = process.env.SCAN_MODEL || 'claude-sonnet-5';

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

export type ScanDomain =
  | 'film_production'
  | 'warehouse'
  | 'av_events'
  | 'construction'
  | 'general';

export const SCAN_DOMAINS: ScanDomain[] = [
  'film_production',
  'warehouse',
  'av_events',
  'construction',
  'general',
];

const CORE_PROMPT = `You are a professional inventory auditor with exceptional visual counting ability. Your job: identify and count EVERY visible item in the provided image(s), like a human expert doing a physical count.

Counting discipline:
- Count individual units. A stack of 6 apple boxes = quantity 6, not 1. A cart holding 12 sandbags = 12.
- Partially visible or occluded items still count if identifiable; lower your confidence instead of skipping them.
- Identical items grouped together become ONE line item with the correct quantity.
- Similar-but-different items (different sizes, models) get SEPARATE line items.
- If multiple images show the same area from different angles, deduplicate — do not double count.
- Estimate honestly: confidence 0.9+ only when brand/model markings are clearly legible; 0.5-0.7 for silhouette-level identification.
- Note damage, wear, or safety concerns in warnings.
- Record where each item sits (shelf, rack, zone, cart, truck position) so a human can find it.`;

const DOMAIN_EXPERTISE: Record<ScanDomain, string> = {
  film_production: `DOMAIN: Film & TV production — grip and electric (G&E) equipment.
You have deep set experience with:
- HMI lights (ARRI M-series, Alpha, Joker, K5600), LED fixtures (SkyPanel, LiteMat, Aputure, Quasar, Kino Flo Celeb, Astera tubes, Creamsource), tungsten (ARRI, Mole-Richardson), Source Fours
- Grip: C-stands (Matthews/Avenger/Kupo), combo stands, hi rollers, low boys, flags/nets/silks (18x24 through 20x20), frames, grip/gobo heads, Cardellini/Mafer/furniture clamps, apple boxes (full/half/quarter/pancake), sandbags (25/35lb)
- Power: Bates/Edison/stage pin/Socapex/powerCON/Cam-lok cable, distro boxes, generators, dimmers
- Rigging & support: speed rail, truss, dollies, sliders, condors
- Expendables: gaff/paper tape, gels (CTO/CTB/ND, Rosco/Lee), C-47s, sash cord
Categories: Lighting Fixtures, Lighting Accessories, Lighting Stands & Rigging, Power & Distribution, Grip Equipment, Grip Hardware, Camera Support, Expendables.`,
  warehouse: `DOMAIN: Warehouse / logistics inventory.
Identify: palletized goods, boxed stock (count boxes; note case labels/SKUs if legible), shelving contents by shelf level, totes and bins, drums, material handling equipment (pallet jacks, forklifts, hand trucks, carts), packaging supplies, racking components.
Categories: Palletized Stock, Boxed Goods, Bins & Totes, Material Handling, Packaging Supplies, Racking & Storage, Equipment, Other.`,
  av_events: `DOMAIN: AV / live events production.
Identify: PA speakers and line arrays, subwoofers, stage monitors, mixing consoles, amplifier racks, microphones and stands, DI boxes, moving-head and static stage lights, LED walls/panels, projectors, screens, truss and rigging hardware, staging decks, cable (XLR, powerCON, SpeakON, DMX) and cable ramps, road cases (note contents if visible or label them "road case").
Categories: Audio, Lighting, Video & Projection, Rigging & Truss, Staging, Cabling, Cases & Transport, Other.`,
  construction: `DOMAIN: Construction / trade tools and materials.
Identify: power tools (saws, drills, grinders, nailers — brand/model from housing color and form), hand tools, ladders and scaffolding, generators and compressors, cords and hoses, fasteners and consumables (count boxes), lumber and materials (estimate counts/dimensions), safety equipment (harnesses, hard hats, cones).
Categories: Power Tools, Hand Tools, Access & Scaffolding, Power & Air, Materials, Fasteners & Consumables, Safety, Other.`,
  general: `DOMAIN: General inventory.
Identify every discrete object or grouped set. Infer sensible category names from what you see (e.g. Electronics, Furniture, Kitchenware, Office Supplies, Tools, Storage). Prefer specific identifications (brand/model) when markings are visible.`,
};

// Forced tool call = the API guarantees schema-valid JSON. No prose, no
// code fences, no parse failures — the brittleness of text-JSON is gone.
const INVENTORY_TOOL: Anthropic.Tool = {
  name: 'record_inventory',
  description: 'Record the complete inventory identified in the image(s).',
  input_schema: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Specific item name, brand + model when identifiable' },
            category: { type: 'string', description: 'Category from the domain list' },
            brand: { type: ['string', 'null'] },
            model: { type: ['string', 'null'] },
            quantity: { type: 'integer', minimum: 1, description: 'Exact count of this item visible' },
            confidence: { type: 'number', minimum: 0, maximum: 1 },
            condition: {
              type: 'string',
              enum: ['excellent', 'good', 'fair', 'damaged', 'unknown'],
            },
            locationInTruck: {
              type: ['string', 'null'],
              description: 'Where the item sits: shelf, rack, zone, cart, truck position',
            },
            notes: { type: ['string', 'null'] },
          },
          required: ['name', 'category', 'quantity', 'confidence', 'condition'],
        },
      },
      summary: { type: 'string', description: 'One-paragraph overview of the inventory' },
      warnings: {
        type: 'array',
        items: { type: 'string' },
        description: 'Damage, safety issues, unreadable areas, or count uncertainty worth flagging',
      },
    },
    required: ['items', 'summary', 'warnings'],
  },
};

function normalizeResult(raw: any): ScanResult {
  const items: DetectedItem[] = (Array.isArray(raw.items) ? raw.items : []).map((item: any) => ({
    name: String(item.name || 'Unidentified item'),
    category: String(item.category || 'Other'),
    brand: item.brand || null,
    model: item.model || null,
    quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
    confidence: Math.max(0, Math.min(1, Number(item.confidence) || 0.5)),
    condition: ['excellent', 'good', 'fair', 'damaged', 'unknown'].includes(item.condition)
      ? item.condition
      : 'unknown',
    locationInTruck: item.locationInTruck || null,
    notes: item.notes || null,
  }));

  return {
    items,
    summary: String(raw.summary || ''),
    warnings: Array.isArray(raw.warnings) ? raw.warnings.map(String) : [],
    totalItemCount: items.reduce((sum, i) => sum + i.quantity, 0),
  };
}

const VALID_MEDIA = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
type MediaType = (typeof VALID_MEDIA)[number];

export async function scanImages(
  images: Array<{ base64: string; mimeType: string }>,
  domain: ScanDomain = 'film_production'
): Promise<ScanResult> {
  const content: Anthropic.Messages.ContentBlockParam[] = images.map((img) => ({
    type: 'image',
    source: {
      type: 'base64',
      media_type: VALID_MEDIA.includes(img.mimeType as MediaType)
        ? (img.mimeType as MediaType)
        : 'image/jpeg',
      data: img.base64,
    },
  }));

  content.push({
    type: 'text',
    text:
      images.length === 1
        ? 'Perform a complete inventory count of this image. Record every identifiable item with record_inventory.'
        : `These ${images.length} images show different angles/sections of the same space. Build ONE deduplicated inventory across all of them and record it with record_inventory.`,
  });

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 16384,
    temperature: 0.2,
    system: `${CORE_PROMPT}\n\n${DOMAIN_EXPERTISE[domain] || DOMAIN_EXPERTISE.general}`,
    tools: [INVENTORY_TOOL],
    tool_choice: { type: 'tool', name: 'record_inventory' },
    messages: [{ role: 'user', content }],
  });

  const toolBlock = response.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use' && b.name === 'record_inventory'
  );
  if (!toolBlock) {
    throw new Error('AI did not return a structured inventory');
  }

  return normalizeResult(toolBlock.input);
}

// Back-compat wrappers for existing call sites.
export async function scanEquipmentImage(
  imageBase64: string,
  mimeType: string = 'image/jpeg',
  domain: ScanDomain = 'film_production'
): Promise<ScanResult> {
  return scanImages([{ base64: imageBase64, mimeType }], domain);
}

export async function scanMultipleImages(
  images: Array<{ base64: string; mimeType: string }>,
  domain: ScanDomain = 'film_production'
): Promise<ScanResult> {
  return scanImages(images, domain);
}
