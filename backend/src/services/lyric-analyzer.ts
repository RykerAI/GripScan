import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export interface LyricTheme {
  tag: string;
  category: 'emotion' | 'social' | 'personal' | 'political' | 'spiritual' | 'abstract';
}

export interface LyricInterpretation {
  type: 'Literal' | 'Autobiographical' | 'Metaphorical' | 'Political' | 'Spiritual';
  title: string;
  analysis: string;
  evidence: string;
  confidence: 'high' | 'medium' | 'speculative';
}

export interface StandoutLine {
  line: string;
  annotation: string;
}

export interface LyricAnalysis {
  song: string;
  artist: string;
  overview: string;
  themes: LyricTheme[];
  interpretations: LyricInterpretation[];
  artistContext: string;
  culturalMoment: string;
  standoutLines: StandoutLine[];
  analyzedAt: string;
  _meta: {
    version: string;
    model: string;
    processingMs?: number;
    cached: boolean;
  };
}

const SYSTEM_PROMPT = `You are a deep music analyst with encyclopedic knowledge of music history, artist interviews, cultural context, and lyrical craft. Your analyses are like Genius.com meets a literary journal — insightful, specific, evidence-based, and intellectually relentless. You don't summarize. You excavate.

When analyzing a song, use web search to:
1. Find the actual lyrics
2. Find artist interviews about the song, album, and creative process
3. Find critical reviews and cultural reception
4. Research the biographical context at time of writing/release

Return ONLY valid JSON matching this exact schema — no markdown fences, no preamble, no commentary:
{
  "overview": "3-4 sentences capturing the song's core meaning, craft, and cultural significance. Be specific — name imagery, techniques, and what makes this song distinct.",
  "themes": [
    {"tag": "single word or short phrase", "category": "emotion|social|personal|political|spiritual|abstract"}
  ],
  "interpretations": [
    {
      "type": "Literal|Autobiographical|Metaphorical|Political|Spiritual",
      "title": "Short evocative title for this reading",
      "analysis": "2-3 paragraphs of deep analysis from this interpretive angle. Quote specific lines. Explain how word choices, structure, and imagery support this reading. Be a critic, not a summarizer.",
      "evidence": "A direct quote from the lyrics OR a verbatim quote from an interview/review that grounds this interpretation. Include attribution.",
      "confidence": "high|medium|speculative"
    }
  ],
  "artistContext": "One substantive paragraph about where the artist was emotionally, creatively, and personally when this was written. Draw on biographical details, album context, and interviews. Be specific.",
  "culturalMoment": "One substantive paragraph about the broader cultural, political, or musical moment this entered. What was happening? Why did it land the way it did? What conversation was it in dialogue with?",
  "standoutLines": [
    {"line": "exact lyric as written", "annotation": "why this specific line is remarkable — its craft, compression, imagery, double meaning, or emotional weight"}
  ]
}

Requirements:
- 3-5 interpretations spanning different types
- 5-8 themes
- 4-7 standout lines
- Every claim grounded in specifics, not generalities
- Evidence quotes must feel real and sourced`;

// Simple in-memory cache with 24h TTL
const cache = new Map<string, { data: LyricAnalysis; expiresAt: number }>();

function getCacheKey(song: string, artist: string) {
  return `${song.toLowerCase().trim()}::${artist.toLowerCase().trim()}`;
}

export async function analyzeLyrics(song: string, artist: string): Promise<LyricAnalysis> {
  const key = getCacheKey(song, artist);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.data, _meta: { ...cached.data._meta, cached: true } };
  }

  const start = Date.now();

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    tools: [{ type: 'web_search_20250305', name: 'web_search' } as any],
    system: [
      {
        type: 'text',
        text: SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ] as any,
    messages: [
      {
        role: 'user',
        content: `Analyze "${song}" by ${artist}. Search for the actual lyrics, any interviews where the artist discusses this song, and its critical reception. Then deliver your full deep analysis as JSON.`,
      },
    ],
  });

  const processingMs = Date.now() - start;

  // Collect all text blocks (web search may produce multiple)
  let rawText = '';
  for (const block of response.content) {
    if (block.type === 'text') {
      rawText += block.text;
    }
  }

  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Analysis response did not contain parseable JSON');
  }

  const parsed = JSON.parse(jsonMatch[0]);

  const analysis: LyricAnalysis = {
    song,
    artist,
    overview: parsed.overview ?? '',
    themes: parsed.themes ?? [],
    interpretations: parsed.interpretations ?? [],
    artistContext: parsed.artistContext ?? '',
    culturalMoment: parsed.culturalMoment ?? '',
    standoutLines: parsed.standoutLines ?? [],
    analyzedAt: new Date().toISOString(),
    _meta: {
      version: '1.0',
      model: 'claude-sonnet-4-6',
      processingMs,
      cached: false,
    },
  };

  cache.set(key, { data: analysis, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });

  return analysis;
}

export function clearCache() {
  cache.clear();
}
