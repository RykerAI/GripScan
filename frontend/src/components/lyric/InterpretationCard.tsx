import { useState } from 'react';
import type { LyricInterpretation } from '../../types/lyrics';

const typeColors: Record<LyricInterpretation['type'], string> = {
  Literal: '#6B8FD4',
  Autobiographical: '#C8922A',
  Metaphorical: '#9B8CFF',
  Political: '#E07A5C',
  Spiritual: '#8CE0C8',
};

const confidenceLabels: Record<LyricInterpretation['confidence'], string> = {
  high: 'Well-sourced',
  medium: 'Interpretive',
  speculative: 'Speculative',
};

interface InterpretationCardProps {
  interpretation: LyricInterpretation;
  index: number;
}

export default function InterpretationCard({ interpretation, index }: InterpretationCardProps) {
  const [expanded, setExpanded] = useState(index === 0);
  const color = typeColors[interpretation.type] ?? '#C8922A';

  const paragraphs = interpretation.analysis.split(/\n+/).filter(Boolean);

  return (
    <div
      className="interpretation-card rounded-xl border"
      style={{ borderColor: expanded ? 'rgba(200,146,42,0.25)' : '#1e1e22', background: expanded ? '#0f0f11' : '#0e0e10' }}
    >
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full text-left px-6 py-5 flex items-start justify-between gap-4"
      >
        <div className="flex items-start gap-4 min-w-0">
          {/* Type badge */}
          <span
            className="flex-shrink-0 text-xs tracking-widest uppercase font-medium px-2.5 py-1 rounded-full mt-0.5"
            style={{ background: `${color}18`, color, border: `1px solid ${color}30` }}
          >
            {interpretation.type}
          </span>

          <div className="min-w-0">
            <h3
              className="font-serif text-lg leading-tight"
              style={{ color: '#f2edd7' }}
            >
              {interpretation.title}
            </h3>
            {!expanded && (
              <p className="text-sm mt-1 line-clamp-2" style={{ color: '#6b6457' }}>
                {paragraphs[0]}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0 pt-1">
          <span className="text-xs hidden sm:block" style={{ color: '#4a4540' }}>
            {confidenceLabels[interpretation.confidence]}
          </span>
          <svg
            className="w-4 h-4 transition-transform duration-200"
            style={{ color: '#6b6457', transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Expanded body */}
      {expanded && (
        <div className="px-6 pb-6">
          <div
            className="w-full h-px mb-5"
            style={{ background: 'rgba(255,255,255,0.05)' }}
          />

          {/* Analysis paragraphs */}
          <div className="space-y-4 mb-6">
            {paragraphs.map((p, i) => (
              <p key={i} className="text-sm leading-relaxed" style={{ color: '#9a9080' }}>
                {p}
              </p>
            ))}
          </div>

          {/* Evidence quote */}
          {interpretation.evidence && (
            <div
              className="rounded-lg p-4"
              style={{ background: 'rgba(200,146,42,0.05)', borderLeft: '2px solid rgba(200,146,42,0.4)' }}
            >
              <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#4a4540' }}>
                Evidence
              </p>
              <blockquote
                className="text-sm italic leading-relaxed"
                style={{ color: '#c4bcaa' }}
              >
                "{interpretation.evidence}"
              </blockquote>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
