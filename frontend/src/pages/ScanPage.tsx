import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Upload, X, Zap, ImagePlus, SwitchCamera } from 'lucide-react';
import { api } from '../services/api';
import { User, Production, Truck } from '../types';

interface Props {
  user: User;
}

export default function ScanPage({ user }: Props) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [productions, setProductions] = useState<Production[]>([]);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [selectedProduction, setSelectedProduction] = useState('');
  const [selectedTruck, setSelectedTruck] = useState('');
  const [scanType, setScanType] = useState('full');
  const [domain, setDomain] = useState('film_production');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedImages, setCapturedImages] = useState<{ file: File; preview: string }[]>([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    api.getProductions().then(setProductions).catch(console.error);
  }, []);

  useEffect(() => {
    if (selectedProduction) {
      api.getTrucks(selectedProduction).then(setTrucks).catch(console.error);
    }
  }, [selectedProduction]);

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
    } catch (err) {
      setError('Camera access denied. Please allow camera permissions or upload images instead.');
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

  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], `scan-${Date.now()}.jpg`, { type: 'image/jpeg' });
          const preview = URL.createObjectURL(blob);
          setCapturedImages((prev) => [...prev, { file, preview }]);
        }
      },
      'image/jpeg',
      0.9
    );
  }, []);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const newImages = Array.from(files).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setCapturedImages((prev) => [...prev, ...newImages]);
  }, []);

  const removeImage = useCallback((index: number) => {
    setCapturedImages((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  const switchCamera = useCallback(() => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
    if (cameraActive) {
      stopCamera();
      setTimeout(() => startCamera(), 100);
    }
  }, [cameraActive, stopCamera, startCamera]);

  async function handleScan() {
    if (capturedImages.length === 0) {
      setError('Please capture or upload at least one image');
      return;
    }
    if (!selectedProduction) {
      setError('Please select a production');
      return;
    }

    setScanning(true);
    setError('');

    try {
      const formData = new FormData();
      capturedImages.forEach((img) => formData.append('images', img.file));
      formData.append('productionId', selectedProduction);
      if (selectedTruck) formData.append('truckId', selectedTruck);
      formData.append('scanType', scanType);
      formData.append('domain', domain);
      if (location) formData.append('location', location);
      if (notes) formData.append('notes', notes);

      const result = await api.createScan(formData);
      stopCamera();
      navigate(`/scans/${result.scanId}`);
    } catch (err: any) {
      setError(err.message || 'Scan failed');
      setScanning(false);
    }
  }

  return (
    <div className="pb-20 md:pb-0">
      <div className="flex items-center justify-between mb-6">
        <div className="fade-up">
          <p className="label-mono mb-2">
            <span className="text-grip-500">REC ●</span> NEW TAKE
          </p>
          <h1 className="text-4xl md:text-5xl">Scan Equipment</h1>
          <p className="text-gray-500 text-sm mt-2">
            Point your camera at the truck and capture images
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg text-sm mb-4">
          {error}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="card">
            <h3 className="font-medium mb-3">Camera</h3>

            {cameraActive ? (
              <div className="relative">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full rounded-lg bg-black aspect-video"
                />
                <div className="camera-viewfinder absolute inset-4 pointer-events-none" />
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
                  <button
                    onClick={switchCamera}
                    className="p-3 bg-gray-900/80 backdrop-blur rounded-full text-white hover:bg-gray-800"
                  >
                    <SwitchCamera className="w-5 h-5" />
                  </button>
                  <button
                    onClick={capturePhoto}
                    className="p-4 bg-grip-600 rounded-full text-white hover:bg-grip-500 ring-4 ring-white/20"
                  >
                    <Camera className="w-6 h-6" />
                  </button>
                  <button
                    onClick={stopCamera}
                    className="p-3 bg-gray-900/80 backdrop-blur rounded-full text-white hover:bg-gray-800"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-3">
                <button onClick={startCamera} className="btn-primary flex items-center gap-2 flex-1">
                  <Camera className="w-4 h-4" />
                  Open Camera
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-secondary flex items-center gap-2 flex-1"
                >
                  <Upload className="w-4 h-4" />
                  Upload
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              capture="environment"
              onChange={handleFileUpload}
              className="hidden"
            />
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {capturedImages.length > 0 && (
            <div className="card">
              <h3 className="font-medium mb-3">
                Captured Images ({capturedImages.length})
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {capturedImages.map((img, i) => (
                  <div key={i} className="relative group">
                    <img
                      src={img.preview}
                      alt={`Capture ${i + 1}`}
                      className="w-full aspect-square object-cover rounded-lg"
                    />
                    <button
                      onClick={() => removeImage(i)}
                      className="absolute top-1 right-1 p-1 bg-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() =>
                    cameraActive ? capturePhoto() : fileInputRef.current?.click()
                  }
                  className="aspect-square border-2 border-dashed border-gray-700 rounded-lg flex items-center justify-center hover:border-grip-500 transition-colors"
                >
                  <ImagePlus className="w-6 h-6 text-gray-500" />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card">
            <h3 className="font-medium mb-3">Scan Details</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Production *</label>
                <select
                  value={selectedProduction}
                  onChange={(e) => {
                    setSelectedProduction(e.target.value);
                    setSelectedTruck('');
                  }}
                  className="input-field"
                >
                  <option value="">Select production</option>
                  {productions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Truck</label>
                <select
                  value={selectedTruck}
                  onChange={(e) => setSelectedTruck(e.target.value)}
                  className="input-field"
                  disabled={!selectedProduction}
                >
                  <option value="">Select truck (optional)</option>
                  {trucks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.truck_number ? `(${t.truck_number})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Scan Type</label>
                <select
                  value={scanType}
                  onChange={(e) => setScanType(e.target.value)}
                  className="input-field"
                >
                  <option value="full">Full Inventory</option>
                  <option value="partial">Partial Check</option>
                  <option value="verification">Verification</option>
                </select>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Environment</label>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="input-field"
                >
                  <option value="film_production">Film / TV Production (Grip & Electric)</option>
                  <option value="warehouse">Warehouse / Logistics</option>
                  <option value="av_events">AV / Live Events</option>
                  <option value="construction">Construction / Trade Tools</option>
                  <option value="general">General Inventory</option>
                </select>
                <p className="text-xs text-gray-600 mt-1">
                  Tunes the AI's expertise to what it's looking at
                </p>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="input-field"
                  placeholder="e.g., Basecamp Lot B"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-field resize-none"
                  rows={3}
                  placeholder="Any notes about this scan..."
                />
              </div>
            </div>
          </div>

          <button
            onClick={handleScan}
            disabled={scanning || capturedImages.length === 0 || !selectedProduction}
            className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-lg"
          >
            {scanning ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                AI is scanning...
              </>
            ) : (
              <>
                <Zap className="w-5 h-5" />
                Scan Equipment ({capturedImages.length} image{capturedImages.length !== 1 ? 's' : ''})
              </>
            )}
          </button>

          {scanning && (
            <div className="card text-center">
              <div className="scan-pulse text-grip-400 text-sm">
                Claude Vision AI is analyzing your images and identifying equipment...
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
