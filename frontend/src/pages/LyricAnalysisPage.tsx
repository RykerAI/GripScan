import { useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import type { LyricAnalysis } from '../types/lyrics';
import VinylSpinner from '../components/lyric/VinylSpinner';
import ThemeTag from '../components/lyric/ThemeTag';
import InterpretationCard from '../components/lyric/InterpretationCard';
import StandoutLines from '../components/lyric/StandoutLines';

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="mb-16">
      <div className="flex items-center gap-4 mb-8">
        <span
          className="text-xs tracking-[0.25em] uppercase font-medium"
          style={{ color: '#C8922A' }}
        >
          {label}
        </span>
        <div className="flex-1 h-px" style={{ background: '#1e1e22' }} />
      </div>
      {children}
    </section>
  );
}

export default function LyricAnalysisPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const analysis = location.state?.analysis as LyricAnalysis | undefined;

  const [showEmbed, setShowEmbed] = useState(false);

  if (!analysis) {
    return (
      <div className="lyric-page flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="font-serif text-2xl mb-4" style={{ color: '#f2edd7' }}>
            No analysis found
          </p>
          <button
            onClick={() => navigate('/lyrics')}
            className="text-sm tracking-widest uppercase transition-colors"
            style={{ color: '#C8922A' }}
          >
            ← Back to Decoder
          </button>
        </div>
      </div>
    );
  }

  const embedUrl = `/api/lyrics/embed?song=${encodeURIComponent(analysis.song)}&artist=${encodeURIComponent(analysis.artist)}`;
  const iframeSnippet = `<iframe\n  src="${window.location.origin}${embedUrl}"\n  width="100%" height="600"\n  frameborder="0"\n  style="border-radius:12px; overflow:hidden"\n></iframe>`;

  return (
    <div className="lyric-page relative">
      {/* Grain texture */}
      <div className="lyric-grain" aria-hidden="true" />

      {/* Top rule */}
      <div
        className="relative z-10 w-full h-px"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(200,146,42,0.4) 40%, rgba(200,146,42,0.4) 60%, transparent)' }}
      />

      {/* Nav */}
      <nav className="relative z-10 sticky top-0 flex items-center justify-between px-6 sm:px-10 py-4 backdrop-blur-sm"
        style={{ background: 'rgba(6,6,8,0.85)', borderBottom: '1px solid #0e0e10' }}
      >
        <button
          onClick={() => navigate('/lyrics')}
          className="flex items-center gap-2 text-sm transition-colors duration-150"
          style={{ color: '#4a4540' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#C8922A')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#4a4540')}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
          Decoder
        </button>

        <div className="flex items-center gap-4">
          {analysis._meta?.cached && (
            <span className="text-xs tracking-widest uppercase px-2 py-0.5 rounded"
              style={{ color: '#4a4540', background: 'rgba(255,255,255,0.03)', border: '1px solid #1e1e22' }}>
              Cached
            </span>
          )}
          <button
            onClick={() => setShowEmbed((v) => !v)}
            className="text-xs tracking-widest uppercase transition-colors duration-150"
            style={{ color: '#4a4540' }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#C8922A')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#4a4540')}
          >
            Embed ↗
          </button>
        </div>
      </nav>

      {/* Embed snippet panel */}
      {showEmbed && (
        <div
          className="relative z-10 px-6 sm:px-10 py-5"
          style={{ background: '#0e0e10', borderBottom: '1px solid #1e1e22' }}
        >
          <p className="text-xs tracking-widest uppercase mb-3" style={{ color: '#4a4540' }}>
            Platform embed snippet
          </p>
          <pre
            className="text-xs rounded-lg p-4 overflow-x-auto"
            style={{ background: '#060608', color: '#9a9080', border: '1px solid #1e1e22', fontFamily: 'monospace' }}
          >
            {iframeSnippet}
          </pre>
          <p className="text-xs mt-3" style={{ color: '#2e2c28' }}>
            See <a href="/api/lyrics/integration" target="_blank" rel="noopener noreferrer"
              style={{ color: '#4a4540' }}>/api/lyrics/integration</a> for full SDK docs.
          </p>
        </div>
      )}

      {/* Main content */}
      <div className="relative z-10 max-w-3xl mx-auto px-6 sm:px-10 py-16">

        {/* Hero */}
        <div className="flex items-start gap-8 mb-16">
          <VinylSpinner size={96} spinning />
          <div className="min-w-0 flex-1">
            <p
              className="text-xs tracking-[0.25em] uppercase mb-2"
              style={{ color: '#C8922A' }}
            >
              {analysis.artist}
            </p>
            <h1
              className="font-serif font-black leading-tight"
              style={{ fontSize: 'clamp(1.8rem, 5vw, 3rem)', color: '#f2edd7', letterSpacing: '-0.02em' }}
            >
              {analysis.song}
            </h1>
            {analysis._meta?.processingMs && (
              <p className="text-xs mt-3" style={{ color: '#2e2c28' }}>
                Analyzed in {(analysis._meta.processingMs / 1000).toFixed(1)}s — live web research
              </p>
            )}
          </div>
        </div>

        {/* Overview */}
        <Section label="Overview">
          <p
            className="font-serif text-xl sm:text-2xl leading-relaxed"
            style={{ color: '#c4bcaa', fontStyle: 'italic' }}
          >
            {analysis.overview}
          </p>
        </Section>

        {/* Core Themes */}
        <Section label="Core Themes">
          <div className="flex flex-wrap gap-2">
            {analysis.themes.map((theme, i) => (
              <ThemeTag key={i} theme={theme} />
            ))}
          </div>
        </Section>

        {/* Interpretations */}
        <Section label="Interpretations">
          <div className="space-y-3">
            {analysis.interpretations.map((interp, i) => (
              <InterpretationCard key={i} interpretation={interp} index={i} />
            ))}
          </div>
        </Section>

        {/* Two-column context */}
        <div className="grid sm:grid-cols-2 gap-8 mb-16">
          <section>
            <div className="flex items-center gap-4 mb-5">
              <span className="text-xs tracking-[0.25em] uppercase font-medium" style={{ color: '#C8922A' }}>
                Artist Context
              </span>
              <div className="flex-1 h-px" style={{ background: '#1e1e22' }} />
            </div>
            <p className="text-sm leading-relaxed" style={{ color: '#9a9080' }}>
              {analysis.artistContext}
            </p>
          </section>

          <section>
            <div className="flex items-center gap-4 mb-5">
              <span className="text-xs tracking-[0.25em] uppercase font-medium" style={{ color: '#C8922A' }}>
                Cultural Moment
              </span>
              <div className="flex-1 h-px" style={{ background: '#1e1e22' }} />
            </div>
            <p className="text-sm leading-relaxed" style={{ color: '#9a9080' }}>
              {analysis.culturalMoment}
            </p>
          </section>
        </div>

        {/* Standout Lines */}
        <Section label="Lines Worth Sitting With">
          <StandoutLines lines={analysis.standoutLines} />
        </Section>

        {/* Footer rule */}
        <div
          className="w-full h-px mb-8"
          style={{ background: 'linear-gradient(90deg, rgba(200,146,42,0.3), transparent)' }}
        />
        <div className="flex items-center justify-between text-xs" style={{ color: '#2a2824' }}>
          <span className="tracking-widest uppercase">Lyric Decoder</span>
          <span>
            {new Date(analysis.analyzedAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </span>
        </div>
      </div>
    </div>
  );
}
