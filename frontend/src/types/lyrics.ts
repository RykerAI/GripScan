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

export type InterpretationType = LyricInterpretation['type'];
export type ThemeCategory = LyricTheme['category'];
export type ConfidenceLevel = LyricInterpretation['confidence'];
