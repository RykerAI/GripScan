import type { StandoutLine } from '../../types/lyrics';

interface StandoutLinesProps {
  lines: StandoutLine[];
}

export default function StandoutLines({ lines }: StandoutLinesProps) {
  return (
    <div className="space-y-8">
      {lines.map((item, i) => (
        <div key={i} className="standout-line group">
          <blockquote
            className="font-serif text-xl sm:text-2xl italic leading-snug mb-3"
            style={{ color: '#f2edd7' }}
          >
            "{item.line}"
          </blockquote>
          <p
            className="text-sm leading-relaxed"
            style={{ color: '#6b6457', transition: 'color 0.2s ease' }}
          >
            {item.annotation}
          </p>
        </div>
      ))}
    </div>
  );
}
