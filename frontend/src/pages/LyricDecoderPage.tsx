import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

const EXAMPLE_QUERIES = [
  { song: 'Redbone', artist: 'Childish Gambino' },
  { song: 'Black', artist: 'Pearl Jam' },
  { song: 'Fast Car', artist: 'Tracy Chapman' },
  { song: 'Alright', artist: 'Kendrick Lamar' },
];

export default function LyricDecoderPage() {
  const [song, setSong] = useState('');
  const [artist, setArtist] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!song.trim() || !artist.trim()) return;
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/lyrics/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ song: song.trim(), artist: artist.trim() }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Request failed' }));
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }

      const analysis = await res.json();
      navigate('/lyrics/analysis', { state: { analysis } });
    } catch (err: any) {
      setError(err.message ?? 'Something went wrong. Try again.');
      setLoading(false);
    }
  }

  function fillExample(q: (typeof EXAMPLE_QUERIES)[0]) {
    setSong(q.song);
    setArtist(q.artist);
  }

  return (
    <div className="lyric-page relative overflow-x-hidden">
      {/* Grain texture */}
      <div className="lyric-grain" aria-hidden="true" />

      {/* Top rule */}
      <div
        className="relative z-10 w-full h-px"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(200,146,42,0.5) 40%, rgba(200,146,42,0.5) 60%, transparent)' }}
      />

      {/* Nav bar */}
      <nav className="relative z-10 flex items-center justify-between px-6 sm:px-10 py-5">
        <span
          className="font-serif text-sm tracking-widest uppercase"
          style={{ color: '#4a4540' }}
        >
          Lyric Decoder
        </span>
        <a
          href="/api/lyrics/integration"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs tracking-widest uppercase transition-colors duration-150"
          style={{ color: '#4a4540' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#C8922A')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#4a4540')}
        >
          Platform API →
        </a>
      </nav>

      {/* Hero */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-[85vh] px-6 text-center">
        {/* Eyebrow */}
        <p
          className="text-xs tracking-[0.3em] uppercase mb-6 lyric-fade-up"
          style={{ color: '#C8922A', animationDelay: '0s' }}
        >
          AI-Powered Music Intelligence
        </p>

        {/* Headline */}
        <h1
          className="font-serif font-black leading-none mb-4 lyric-fade-up"
          style={{
            fontSize: 'clamp(3.5rem, 12vw, 9rem)',
            letterSpacing: '-0.02em',
            color: '#f2edd7',
            animationDelay: '0.05s',
          }}
        >
          LYRIC
        </h1>
        <h1
          className="font-serif font-black leading-none mb-10 lyric-fade-up"
          style={{
            fontSize: 'clamp(3.5rem, 12vw, 9rem)',
            letterSpacing: '-0.02em',
            animationDelay: '0.1s',
          }}
        >
          <span className="gold-shimmer">DECODER</span>
        </h1>

        {/* Subhead */}
        <p
          className="text-sm sm:text-base tracking-widest uppercase mb-12 lyric-fade-up"
          style={{ color: '#6b6457', letterSpacing: '0.18em', animationDelay: '0.15s' }}
        >
          Deep intelligence for music that matters
        </p>

        {/* Search form */}
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-xl lyric-fade-up"
          style={{ animationDelay: '0.2s' }}
        >
          <div className="flex flex-col gap-3 mb-4">
            <input
              type="text"
              placeholder="Song title"
              value={song}
              onChange={(e) => setSong(e.target.value)}
              className="lyric-input w-full rounded-xl px-5 py-4 text-base font-serif"
              disabled={loading}
              autoFocus
            />
            <input
              type="text"
              placeholder="Artist name"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              className="lyric-input w-full rounded-xl px-5 py-4 text-base"
              disabled={loading}
            />
          </div>

          {error && (
            <p className="text-sm mb-4" style={{ color: '#e07a5c' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !song.trim() || !artist.trim()}
            className="w-full rounded-xl py-4 font-medium text-sm tracking-widest uppercase transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: loading ? 'rgba(200,146,42,0.15)' : 'linear-gradient(135deg, #C8922A 0%, #D4A853 50%, #C8922A 100%)',
              color: loading ? '#C8922A' : '#060608',
              border: loading ? '1px solid rgba(200,146,42,0.3)' : 'none',
            }}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-3">
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="32" strokeDashoffset="8" />
                </svg>
                Decoding — pulling lyrics & interviews…
              </span>
            ) : (
              'Decode →'
            )}
          </button>
        </form>

        {/* Example queries */}
        <div
          className="mt-10 lyric-fade-up"
          style={{ animationDelay: '0.28s' }}
        >
          <p className="text-xs uppercase tracking-widest mb-4" style={{ color: '#2e2c28' }}>
            Try it on
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            {EXAMPLE_QUERIES.map((q) => (
              <button
                key={q.song}
                onClick={() => fillExample(q)}
                disabled={loading}
                className="px-3 py-1.5 rounded-full text-xs tracking-wide transition-all duration-150"
                style={{
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid #1e1e22',
                  color: '#4a4540',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(200,146,42,0.3)';
                  e.currentTarget.style.color = '#C8922A';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#1e1e22';
                  e.currentTarget.style.color = '#4a4540';
                }}
              >
                {q.song} — {q.artist}
              </button>
            ))}
          </div>
        </div>
      </main>

      {/* Bottom rule + footer */}
      <div
        className="relative z-10 w-full h-px"
        style={{ background: 'linear-gradient(90deg, transparent, #1e1e22 40%, #1e1e22 60%, transparent)' }}
      />
      <footer className="relative z-10 px-10 py-5 flex items-center justify-between">
        <p className="text-xs tracking-widest uppercase" style={{ color: '#2a2824' }}>
          Powered by Claude + Web Search
        </p>
        <a
          href="/api/lyrics/integration"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs tracking-widest uppercase transition-colors duration-150"
          style={{ color: '#2a2824' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#4a4540')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#2a2824')}
        >
          Licensing & Integration
        </a>
      </footer>
    </div>
  );
}
