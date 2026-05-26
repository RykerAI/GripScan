import type { LyricTheme, ThemeCategory } from '../../types/lyrics';

const categoryDots: Record<ThemeCategory, string> = {
  emotion: '#e05c5c',
  social: '#5cb8e0',
  personal: '#9b8cff',
  political: '#e07a5c',
  spiritual: '#8ce0c8',
  abstract: '#c8922a',
};

interface ThemeTagProps {
  theme: LyricTheme;
}

export default function ThemeTag({ theme }: ThemeTagProps) {
  const dot = categoryDots[theme.category] ?? '#C8922A';
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs tracking-widest uppercase"
      style={{
        background: 'rgba(200,146,42,0.08)',
        border: '1px solid rgba(200,146,42,0.2)',
        color: '#C8922A',
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
        style={{ background: dot }}
      />
      {theme.tag}
    </span>
  );
}
