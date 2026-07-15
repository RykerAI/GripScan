import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle,
  XCircle,
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Check,
  RefreshCw,
  Download,
  ArrowLeftRight,
  PackagePlus,
} from 'lucide-react';
import { api } from '../services/api';
import { Scan, ScanItem, User } from '../types';
import { toCsv, downloadCsv } from '../utils/csv';

interface Props {
  user: User;
}

const conditionColors: Record<string, string> = {
  excellent: 'text-green-400 bg-green-400/10',
  good: 'text-blue-400 bg-blue-400/10',
  fair: 'text-yellow-400 bg-yellow-400/10',
  damaged: 'text-red-400 bg-red-400/10',
  unknown: 'text-gray-400 bg-gray-400/10',
};

const statusConfig: Record<string, { icon: any; color: string; label: string }> = {
  processing: { icon: Clock, color: 'text-yellow-400', label: 'Processing' },
  completed: { icon: CheckCircle, color: 'text-green-400', label: 'Completed' },
  failed: { icon: XCircle, color: 'text-red-400', label: 'Failed' },
  needs_review: { icon: AlertCircle, color: 'text-orange-400', label: 'Needs Review' },
};

export default function ScanResultPage({ user }: Props) {
  const { id } = useParams<{ id: string }>();
  const [scan, setScan] = useState<Scan | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);

  async function loadScan() {
    if (!id) return;
    try {
      const data = await api.getScan(id);
      setScan(data);
      if (data.status === 'processing') {
        setPolling(true);
      } else {
        setPolling(false);
      }
    } catch (err) {
      console.error('Failed to load scan:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadScan();
  }, [id]);

  useEffect(() => {
    if (!polling) return;
    const interval = setInterval(loadScan, 3000);
    return () => clearInterval(interval);
  }, [polling]);

  async function handleVerify(itemId: string, verified: boolean) {
    try {
      await api.verifyItem(itemId, verified);
      loadScan();
    } catch (err) {
      console.error('Verify failed:', err);
    }
  }

  async function handleAddToLibrary(itemId: string) {
    try {
      await api.addItemToLibrary(itemId);
      loadScan();
    } catch (err) {
      console.error('Add to library failed:', err);
    }
  }

  function handleExport() {
    if (!scan?.items) return;
    const csv = toCsv(
      ['Item', 'Category', 'Brand', 'Model', 'Qty', 'Confidence', 'Condition', 'Location', 'Verified', 'In Library'],
      scan.items.map((i) => [
        i.detected_name,
        i.detected_category,
        i.detected_brand,
        i.detected_model,
        i.quantity,
        `${Math.round(i.confidence * 100)}%`,
        i.condition,
        i.location_in_truck,
        i.verified ? 'yes' : 'no',
        i.equipment_id ? 'yes' : 'no',
      ])
    );
    const label = (scan.truck_name || scan.production_name || 'scan').replace(/[^a-z0-9]+/gi, '-');
    downloadCsv(`gripscan-${label}-${scan.scanned_at.slice(0, 10)}.csv`, csv);
  }

  const canManage = user.role === 'admin' || user.role === 'supervisor';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-grip-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!scan) {
    return <div className="text-center py-20 text-gray-400">Scan not found</div>;
  }

  const items = scan.items || [];
  const categories = [...new Set(items.map((i) => i.detected_category))].sort();
  const status = statusConfig[scan.status] || statusConfig.processing;
  const StatusIcon = status.icon;

  const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);
  const verifiedCount = items.filter((i) => i.verified).length;
  const avgConfidence =
    items.length > 0
      ? items.reduce((sum, i) => sum + i.confidence, 0) / items.length
      : 0;

  return (
    <div className="pb-20 md:pb-0">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold">Scan Results</h1>
            <span className={`badge ${status.color} bg-opacity-10`}>
              <StatusIcon className="w-3.5 h-3.5 mr-1" />
              {status.label}
            </span>
          </div>
          <p className="text-gray-400 text-sm">
            {scan.production_name}
            {scan.truck_name ? ` / ${scan.truck_name}` : ''} &mdash;{' '}
            {new Date(scan.scanned_at).toLocaleString()}
          </p>
        </div>
        {scan.status === 'processing' && (
          <div className="flex items-center gap-2 text-yellow-400 text-sm">
            <RefreshCw className="w-4 h-4 animate-spin" />
            Auto-refreshing...
          </div>
        )}
        {scan.status === 'completed' && (
          <div className="flex items-center gap-2">
            <button onClick={handleExport} className="btn-secondary flex items-center gap-2 text-xs">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <Link
              to={`/compare?baseline=${scan.id}`}
              className="btn-secondary flex items-center gap-2 text-xs"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Compare
            </Link>
          </div>
        )}
      </div>

      {scan.status === 'processing' && (
        <div className="card mb-6 text-center py-12">
          <div className="w-16 h-16 border-4 border-grip-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">AI is analyzing your images</h2>
          <p className="text-gray-400">
            Claude Vision is identifying every piece of equipment in your photos.
            This usually takes 15-30 seconds.
          </p>
        </div>
      )}

      {scan.status === 'completed' && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="card text-center">
              <p className="text-3xl font-bold text-grip-400">{totalQuantity}</p>
              <p className="text-sm text-gray-400">Total Items</p>
            </div>
            <div className="card text-center">
              <p className="text-3xl font-bold">{items.length}</p>
              <p className="text-sm text-gray-400">Unique Types</p>
            </div>
            <div className="card text-center">
              <p className="text-3xl font-bold text-green-400">
                {Math.round(avgConfidence * 100)}%
              </p>
              <p className="text-sm text-gray-400">Avg Confidence</p>
            </div>
            <div className="card text-center">
              <p className="text-3xl font-bold">
                {verifiedCount}/{items.length}
              </p>
              <p className="text-sm text-gray-400">Verified</p>
            </div>
          </div>

          <div className="space-y-3">
            {categories.map((category) => {
              const catItems = items.filter((i) => i.detected_category === category);
              const expanded = expandedCategory === category;
              const catTotal = catItems.reduce((s, i) => s + i.quantity, 0);

              return (
                <div key={category} className="card">
                  <button
                    onClick={() =>
                      setExpandedCategory(expanded ? null : category)
                    }
                    className="w-full flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <h3 className="font-medium">{category}</h3>
                      <span className="badge bg-gray-800 text-gray-300">
                        {catTotal} item{catTotal !== 1 ? 's' : ''}
                      </span>
                    </div>
                    {expanded ? (
                      <ChevronUp className="w-5 h-5 text-gray-500" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-500" />
                    )}
                  </button>

                  {expanded && (
                    <div className="mt-4 space-y-2">
                      {catItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between p-3 bg-gray-800/50 rounded-lg"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-medium text-sm">
                                {item.detected_name}
                              </p>
                              {item.quantity > 1 && (
                                <span className="badge bg-grip-600/20 text-grip-400">
                                  x{item.quantity}
                                </span>
                              )}
                              <span
                                className={`badge ${
                                  conditionColors[item.condition]
                                }`}
                              >
                                {item.condition}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                              {item.detected_brand && (
                                <span>{item.detected_brand}</span>
                              )}
                              {item.detected_model && (
                                <span>{item.detected_model}</span>
                              )}
                              {item.location_in_truck && (
                                <span>Location: {item.location_in_truck}</span>
                              )}
                            </div>
                            <div className="mt-1">
                              <div className="flex items-center gap-1.5">
                                <div className="flex-1 h-1.5 bg-gray-700 rounded-full max-w-[100px]">
                                  <div
                                    className="h-full rounded-full bg-grip-500"
                                    style={{
                                      width: `${item.confidence * 100}%`,
                                    }}
                                  />
                                </div>
                                <span className="text-xs text-gray-500">
                                  {Math.round(item.confidence * 100)}%
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="ml-3 flex items-center gap-1">
                            {canManage && !item.equipment_id && (
                              <button
                                onClick={() => handleAddToLibrary(item.id)}
                                className="p-1.5 text-gray-500 hover:text-grip-400 hover:bg-grip-400/10 rounded transition-colors"
                                title="Add to equipment library"
                              >
                                <PackagePlus className="w-4 h-4" />
                              </button>
                            )}
                            {item.verified ? (
                              <span className="badge bg-green-500/20 text-green-400">
                                <Check className="w-3 h-3 mr-1" />
                                Verified
                              </span>
                            ) : (
                              <button
                                onClick={() => handleVerify(item.id, true)}
                                className="p-1.5 text-gray-500 hover:text-green-400 hover:bg-green-400/10 rounded transition-colors"
                                title="Verify item"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {scan.status === 'failed' && (
        <div className="card text-center py-12">
          <XCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Scan Failed</h2>
          <p className="text-gray-400 mb-4">
            The AI was unable to process your images. This can happen with very dark
            or blurry photos.
          </p>
          <Link to="/scan" className="btn-primary inline-flex items-center gap-2">
            Try Again
          </Link>
        </div>
      )}
    </div>
  );
}
