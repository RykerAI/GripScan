import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  X,
  SwitchCamera,
  Hash,
  Tag,
  Info,
  MessageSquare,
  Send,
  Maximize2,
  Minimize2,
  Trash2,
  Loader2,
  ChevronDown,
  ChevronUp,
  CheckCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { User } from '../types';

interface Props {
  user: User;
}

interface SelectionRect {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  color: string;
  label?: string;
  result?: RegionResult | null;
  loading?: boolean;
}

interface RegionResultItem {
  name: string;
  brand: string | null;
  model: string | null;
  category: string;
  quantity: number;
  confidence: number;
  notes: string | null;
}

interface RegionResult {
  items: RegionResultItem[];
  summary: string;
  totalCount: number;
}

const REGION_COLORS = [
  '#d87c34',
  '#3b82f6',
  '#22c55e',
  '#eab308',
  '#a855f7',
  '#ec4899',
  '#06b6d4',
  '#f97316',
];

export default function LiveScanPage({ user }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [selections, setSelections] = useState<SelectionRect[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentDraw, setCurrentDraw] = useState<{ startX: number; startY: number } | null>(null);
  const [activeQuery, setActiveQuery] = useState<'count' | 'identify' | 'detail' | 'freeform'>('identify');
  const [freeformQuestion, setFreeformQuestion] = useState('');
  const [showFreeform, setShowFreeform] = useState(false);
  const [resultsPanel, setResultsPanel] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState('');

  const streamRef = useRef<MediaStream | null>(null);
  const colorIndex = useRef(0);

  const startCamera = useCallback(async () => {
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      setError('');
    } catch {
      setError('Camera access denied. Please allow camera permissions.');
    }
  }, [facingMode]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const switchCamera = useCallback(() => {
    const newMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(newMode);
    if (cameraActive) {
      stopCamera();
      setTimeout(startCamera, 150);
    }
  }, [facingMode, cameraActive, stopCamera, startCamera]);

  useEffect(() => {
    drawOverlay();
  }, [selections, currentDraw, isDrawing]);

  function drawOverlay() {
    const overlay = overlayRef.current;
    const container = containerRef.current;
    if (!overlay || !container) return;

    const rect = container.getBoundingClientRect();
    overlay.width = rect.width;
    overlay.height = rect.height;

    const ctx = overlay.getContext('2d')!;
    ctx.clearRect(0, 0, overlay.width, overlay.height);

    for (const sel of selections) {
      const x = Math.min(sel.startX, sel.endX);
      const y = Math.min(sel.startY, sel.endY);
      const w = Math.abs(sel.endX - sel.startX);
      const h = Math.abs(sel.endY - sel.startY);

      ctx.strokeStyle = sel.color;
      ctx.lineWidth = 3;
      ctx.setLineDash(sel.loading ? [8, 4] : []);
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = sel.color + '20';
      ctx.fillRect(x, y, w, h);

      if (sel.label) {
        ctx.fillStyle = sel.color;
        ctx.fillRect(x, y - 24, ctx.measureText(sel.label).width + 12, 22);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px system-ui';
        ctx.fillText(sel.label, x + 6, y - 8);
      }

      if (sel.result) {
        const countLabel = `${sel.result.totalCount} items`;
        const labelW = ctx.measureText(countLabel).width + 16;
        ctx.fillStyle = sel.color + 'cc';
        ctx.fillRect(x + w - labelW, y + h - 26, labelW, 24);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px system-ui';
        ctx.fillText(countLabel, x + w - labelW + 8, y + h - 9);
      }

      if (sel.loading) {
        ctx.fillStyle = sel.color + '60';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px system-ui';
        const loadingText = 'Analyzing...';
        const tw = ctx.measureText(loadingText).width;
        ctx.fillText(loadingText, x + w / 2 - tw / 2, y + h / 2 + 5);
      }
    }

    if (isDrawing && currentDraw) {
      const tempColor = REGION_COLORS[colorIndex.current % REGION_COLORS.length];
      ctx.strokeStyle = tempColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 3]);

      const mx = (window as any).__livescan_mx ?? currentDraw.startX;
      const my = (window as any).__livescan_my ?? currentDraw.startY;

      const x = Math.min(currentDraw.startX, mx);
      const y = Math.min(currentDraw.startY, my);
      const w = Math.abs(mx - currentDraw.startX);
      const h = Math.abs(my - currentDraw.startY);
      ctx.strokeRect(x, y, w, h);
    }
  }

  function getRelativeCoords(e: React.TouchEvent | React.MouseEvent) {
    const container = containerRef.current;
    if (!container) return { x: 0, y: 0 };
    const rect = container.getBoundingClientRect();

    if ('touches' in e) {
      const touch = e.touches[0] || e.changedTouches[0];
      return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
    }
    return { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
  }

  function handlePointerDown(e: React.TouchEvent | React.MouseEvent) {
    if ('touches' in e && e.touches.length > 1) return;
    const { x, y } = getRelativeCoords(e);
    setIsDrawing(true);
    setCurrentDraw({ startX: x, startY: y });
    (window as any).__livescan_mx = x;
    (window as any).__livescan_my = y;
  }

  function handlePointerMove(e: React.TouchEvent | React.MouseEvent) {
    if (!isDrawing || !currentDraw) return;
    const { x, y } = getRelativeCoords(e);
    (window as any).__livescan_mx = x;
    (window as any).__livescan_my = y;
    drawOverlay();
  }

  function handlePointerUp(e: React.TouchEvent | React.MouseEvent) {
    if (!isDrawing || !currentDraw) return;
    const { x, y } = getRelativeCoords(e);
    setIsDrawing(false);

    const w = Math.abs(x - currentDraw.startX);
    const h = Math.abs(y - currentDraw.startY);

    if (w < 20 || h < 20) {
      setCurrentDraw(null);
      return;
    }

    const color = REGION_COLORS[colorIndex.current % REGION_COLORS.length];
    colorIndex.current++;

    const newSelection: SelectionRect = {
      id: `sel-${Date.now()}`,
      startX: currentDraw.startX,
      startY: currentDraw.startY,
      endX: x,
      endY: y,
      color,
      loading: true,
    };

    setSelections((prev) => [...prev, newSelection]);
    setCurrentDraw(null);

    analyzeRegion(newSelection);
  }

  async function analyzeRegion(selection: SelectionRect) {
    if (!videoRef.current || !canvasRef.current || !containerRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const containerRect = container.getBoundingClientRect();

    const scaleX = video.videoWidth / containerRect.width;
    const scaleY = video.videoHeight / containerRect.height;

    const sx = Math.min(selection.startX, selection.endX) * scaleX;
    const sy = Math.min(selection.startY, selection.endY) * scaleY;
    const sw = Math.abs(selection.endX - selection.startX) * scaleX;
    const sh = Math.abs(selection.endY - selection.startY) * scaleY;

    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const imageData = canvas.toDataURL('image/jpeg', 0.85);

    try {
      const token = api.getToken();
      const res = await fetch('/api/live-scan/identify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          image: imageData,
          queryType: activeQuery,
          question: activeQuery === 'freeform' ? freeformQuestion : undefined,
        }),
      });

      if (!res.ok) throw new Error('Analysis failed');

      const result: RegionResult = await res.json();

      setSelections((prev) =>
        prev.map((s) =>
          s.id === selection.id
            ? {
                ...s,
                loading: false,
                result,
                label: `Region ${prev.indexOf(s) + 1}: ${result.totalCount} items`,
              }
            : s
        )
      );
    } catch (err: any) {
      setSelections((prev) =>
        prev.map((s) =>
          s.id === selection.id
            ? { ...s, loading: false, label: 'Analysis failed' }
            : s
        )
      );
    }
  }

  async function analyzeFullFrame() {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, 0, 0);

    const imageData = canvas.toDataURL('image/jpeg', 0.85);
    const container = containerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();

    const fullSel: SelectionRect = {
      id: `sel-${Date.now()}`,
      startX: 0,
      startY: 0,
      endX: containerRect.width,
      endY: containerRect.height,
      color: REGION_COLORS[colorIndex.current % REGION_COLORS.length],
      loading: true,
      label: 'Full Frame',
    };
    colorIndex.current++;
    setSelections((prev) => [...prev, fullSel]);

    try {
      const token = api.getToken();
      const res = await fetch('/api/live-scan/identify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          image: imageData,
          queryType: activeQuery,
          question: activeQuery === 'freeform' ? freeformQuestion : undefined,
        }),
      });

      if (!res.ok) throw new Error('Analysis failed');
      const result: RegionResult = await res.json();

      setSelections((prev) =>
        prev.map((s) =>
          s.id === fullSel.id
            ? { ...s, loading: false, result, label: `Full Frame: ${result.totalCount} items` }
            : s
        )
      );
    } catch {
      setSelections((prev) =>
        prev.map((s) =>
          s.id === fullSel.id ? { ...s, loading: false, label: 'Analysis failed' } : s
        )
      );
    }
  }

  function clearSelections() {
    setSelections([]);
    colorIndex.current = 0;
  }

  function removeSelection(id: string) {
    setSelections((prev) => prev.filter((s) => s.id !== id));
  }

  function handleFreeformSubmit() {
    if (!freeformQuestion.trim()) return;
    analyzeFullFrame();
    setShowFreeform(false);
  }

  if (!cameraActive) {
    return (
      <div className="pb-20 md:pb-0">
        <div className="mb-8 fade-up">
          <p className="label-mono mb-2">
            <span className="text-grip-500 animate-glow-pulse inline-block">● LIVE</span> REAL-TIME COUNT
          </p>
          <h1 className="text-4xl md:text-5xl">Live Scan</h1>
          <p className="text-gray-500 text-sm mt-2">
            Point your camera at equipment and draw regions to identify items in real time
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg text-sm mb-4">
            {error}
          </div>
        )}

        <div className="card text-center py-16">
          <Camera className="w-16 h-16 text-grip-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Interactive Equipment Scanner</h2>
          <p className="text-gray-400 mb-6 max-w-md mx-auto">
            Open your camera, then draw boxes around equipment groupings on your touchscreen.
            AI will count and identify every piece in each region.
          </p>
          <button onClick={startCamera} className="btn-primary text-lg px-8 py-3">
            Open Camera
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mt-6">
          <div className="card">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-500/20 rounded-lg">
                <Hash className="w-5 h-5 text-blue-400" />
              </div>
              <h3 className="font-medium">Count</h3>
            </div>
            <p className="text-sm text-gray-400">
              Draw a box around a pile and get an exact count of every item
            </p>
          </div>
          <div className="card">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-green-500/20 rounded-lg">
                <Tag className="w-5 h-5 text-green-400" />
              </div>
              <h3 className="font-medium">Identify</h3>
            </div>
            <p className="text-sm text-gray-400">
              Get the brand, model, and category for each piece of equipment
            </p>
          </div>
          <div className="card">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-purple-500/20 rounded-lg">
                <Info className="w-5 h-5 text-purple-400" />
              </div>
              <h3 className="font-medium">Detail</h3>
            </div>
            <p className="text-sm text-gray-400">
              Full specs, wattage, value estimates, and condition notes
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${fullscreen ? 'fixed inset-0 z-[100] bg-black' : 'pb-20 md:pb-0'}`}>
      <div className={`flex flex-col ${fullscreen ? 'h-full' : 'h-[calc(100vh-8rem)]'}`}>
        {/* Top toolbar */}
        <div className="flex items-center justify-between px-3 py-2 bg-gray-900/95 backdrop-blur z-10">
          <div className="flex items-center gap-2">
            <button
              onClick={stopCamera}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium">Live Scan</span>
            <span className="text-xs text-gray-500">
              {selections.length} region{selections.length !== 1 ? 's' : ''}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={switchCamera}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg"
              title="Switch camera"
            >
              <SwitchCamera className="w-4 h-4" />
            </button>
            <button
              onClick={() => setFullscreen(!fullscreen)}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg"
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            {selections.length > 0 && (
              <button
                onClick={clearSelections}
                className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-800 rounded-lg"
                title="Clear all regions"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Query mode selector */}
        <div className="flex items-center gap-1 px-3 py-2 bg-gray-900/80 backdrop-blur border-b border-gray-800">
          {([
            { key: 'count' as const, icon: Hash, label: 'Count', active: 'bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/30' },
            { key: 'identify' as const, icon: Tag, label: 'Identify', active: 'bg-green-500/20 text-green-400 ring-1 ring-green-500/30' },
            { key: 'detail' as const, icon: Info, label: 'Detail', active: 'bg-purple-500/20 text-purple-400 ring-1 ring-purple-500/30' },
            { key: 'freeform' as const, icon: MessageSquare, label: 'Ask', active: 'bg-orange-500/20 text-orange-400 ring-1 ring-orange-500/30' },
          ]).map(({ key, icon: Icon, label, active }) => (
            <button
              key={key}
              onClick={() => {
                setActiveQuery(key);
                if (key === 'freeform') setShowFreeform(true);
                else setShowFreeform(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeQuery === key
                  ? active
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}

          <div className="flex-1" />

          <button
            onClick={analyzeFullFrame}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-grip-600 hover:bg-grip-500 rounded-lg text-xs font-medium text-white transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
            Full Frame
          </button>
        </div>

        {/* Freeform question input */}
        {showFreeform && (
          <div className="flex items-center gap-2 px-3 py-2 bg-gray-900/80 backdrop-blur border-b border-gray-800">
            <input
              type="text"
              value={freeformQuestion}
              onChange={(e) => setFreeformQuestion(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleFreeformSubmit()}
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-grip-500"
              placeholder="Ask about the equipment... (e.g., 'What's the total wattage?')"
              autoFocus
            />
            <button
              onClick={handleFreeformSubmit}
              className="p-2 bg-grip-600 hover:bg-grip-500 rounded-lg text-white"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Camera + overlay area */}
        <div className="flex-1 flex relative overflow-hidden">
          <div
            ref={containerRef}
            className="flex-1 relative"
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onTouchStart={handlePointerDown}
            onTouchMove={handlePointerMove}
            onTouchEnd={handlePointerUp}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
            />
            <canvas
              ref={overlayRef}
              className="absolute inset-0 w-full h-full"
              style={{ touchAction: 'none' }}
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Draw hint */}
            {selections.length === 0 && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur px-4 py-2 rounded-full">
                <p className="text-sm text-gray-300 whitespace-nowrap">
                  Draw a box around equipment to {activeQuery === 'count' ? 'count' : activeQuery === 'identify' ? 'identify' : activeQuery === 'detail' ? 'get details' : 'analyze'}
                </p>
              </div>
            )}
          </div>

          {/* Results panel */}
          {selections.some((s) => s.result) && (
            <div
              className={`${
                resultsPanel ? 'w-80' : 'w-10'
              } bg-gray-900/95 backdrop-blur border-l border-gray-800 transition-all duration-200 overflow-hidden flex flex-col`}
            >
              <button
                onClick={() => setResultsPanel(!resultsPanel)}
                className="p-2 text-gray-400 hover:text-white self-start"
              >
                {resultsPanel ? <ChevronDown className="w-4 h-4 rotate-90" /> : <ChevronUp className="w-4 h-4 rotate-90" />}
              </button>

              {resultsPanel && (
                <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
                  {selections
                    .filter((s) => s.result || s.loading)
                    .map((sel, idx) => (
                      <div
                        key={sel.id}
                        className="rounded-lg border overflow-hidden"
                        style={{ borderColor: sel.color + '60' }}
                      >
                        <div
                          className="flex items-center justify-between px-3 py-2"
                          style={{ backgroundColor: sel.color + '15' }}
                        >
                          <div className="flex items-center gap-2">
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: sel.color }}
                            />
                            <span className="text-xs font-medium">
                              Region {idx + 1}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            {sel.result && (
                              <span className="text-xs font-bold" style={{ color: sel.color }}>
                                {sel.result.totalCount} items
                              </span>
                            )}
                            <button
                              onClick={() => removeSelection(sel.id)}
                              className="p-1 text-gray-500 hover:text-red-400"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {sel.loading ? (
                          <div className="flex items-center justify-center py-6">
                            <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                          </div>
                        ) : sel.result ? (
                          <div className="px-3 py-2 space-y-1.5">
                            <p className="text-xs text-gray-400 mb-2">{sel.result.summary}</p>
                            {sel.result.items.map((item, i) => (
                              <div
                                key={i}
                                className="flex items-start justify-between py-1.5 border-t border-gray-800 first:border-0"
                              >
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-gray-200 truncate">
                                    {item.name}
                                  </p>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    {item.brand && (
                                      <span className="text-[10px] text-gray-500">{item.brand}</span>
                                    )}
                                    {item.model && (
                                      <span className="text-[10px] text-gray-500">{item.model}</span>
                                    )}
                                  </div>
                                  {item.notes && (
                                    <p className="text-[10px] text-gray-600 mt-0.5 line-clamp-2">
                                      {item.notes}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 ml-2 shrink-0">
                                  {item.quantity > 1 && (
                                    <span className="text-xs font-bold text-grip-400">
                                      x{item.quantity}
                                    </span>
                                  )}
                                  <div className="flex items-center gap-0.5">
                                    <div className="w-8 h-1 bg-gray-800 rounded-full">
                                      <div
                                        className="h-full rounded-full bg-grip-500"
                                        style={{ width: `${item.confidence * 100}%` }}
                                      />
                                    </div>
                                    <span className="text-[9px] text-gray-600">
                                      {Math.round(item.confidence * 100)}%
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
