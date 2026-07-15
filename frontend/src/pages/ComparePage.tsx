import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { ArrowLeftRight, Download, AlertTriangle, PackagePlus, PackageMinus, CheckCircle } from 'lucide-react';
import { api } from '../services/api';
import { Scan } from '../types';
import { toCsv, downloadCsv } from '../utils/csv';

interface CompareItem {
  name: string;
  category: string | null;
  brand: string | null;
  quantity: number;
  location: string | null;
  unitValue: number | null;
  missingQuantity?: number;
  addedQuantity?: number;
  baselineQuantity?: number;
  currentQuantity?: number;
  delta?: number;
}

interface CompareResult {
  baseline: any;
  current: any;
  missing: CompareItem[];
  added: CompareItem[];
  changed: CompareItem[];
  matchedCount: number;
  stats: {
    baselineTotal: number;
    currentTotal: number;
    baselineUniqueItems: number;
    currentUniqueItems: number;
    valueAtRisk: number;
  };
}

export default function ComparePage() {
  const [searchParams] = useSearchParams();
  const [scans, setScans] = useState<Scan[]>([]);
  const [baselineId, setBaselineId] = useState(searchParams.get('baseline') || '');
  const [currentId, setCurrentId] = useState('');
  const [result, setResult] = useState<CompareResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getScans({ status: 'completed' })
      .then(setScans)
      .catch((err) => setError(err.message));
  }, []);

  async function runCompare() {
    if (!baselineId || !currentId) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await api.compareScans(baselineId, currentId);
      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Comparison failed');
    } finally {
      setLoading(false);
    }
  }

  function exportCsv() {
    if (!result) return;
    const rows: unknown[][] = [];
    for (const i of result.missing) {
      rows.push(['MISSING', i.name, i.category, i.brand, i.missingQuantity, '', i.location, i.unitValue]);
    }
    for (const i of result.changed) {
      rows.push(['COUNT CHANGED', i.name, i.category, i.brand, i.baselineQuantity, i.currentQuantity, i.location, i.unitValue]);
    }
    for (const i of result.added) {
      rows.push(['ADDED', i.name, i.category, i.brand, '', i.addedQuantity, i.location, i.unitValue]);
    }
    const csv = toCsv(
      ['Status', 'Item', 'Category', 'Brand', 'Baseline Qty', 'Current Qty', 'Location', 'Unit Value'],
      rows
    );
    downloadCsv(`gripscan-reconcile-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  }

  const scanLabel = (s: Scan) =>
    `${s.truck_name || s.production_name} — ${new Date(s.scanned_at).toLocaleString()} (${s.item_count} items)`;

  return (
    <div className="pb-20 md:pb-0">
      <div className="flex items-end justify-between mb-8 fade-up">
        <div>
          <p className="label-mono mb-2">
            <span className="text-grip-500">05 /</span> RECONCILE
          </p>
          <h1 className="text-4xl md:text-5xl">Compare</h1>
          <p className="text-gray-500 text-sm mt-2">
            Check-out vs check-in. Instantly see what went missing, what changed, what showed up.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-sm text-sm mb-4">
          {error}
        </div>
      )}

      <div className="card mb-6 fade-up d1">
        <h3 className="mb-4">Select two completed scans</h3>
        <div className="grid md:grid-cols-[1fr,auto,1fr,auto] gap-3 items-end">
          <div>
            <label className="label-mono block mb-2">Baseline (check-out)</label>
            <select
              value={baselineId}
              onChange={(e) => setBaselineId(e.target.value)}
              className="input-field"
            >
              <option value="">Select scan...</option>
              {scans.map((s) => (
                <option key={s.id} value={s.id} disabled={s.id === currentId}>
                  {scanLabel(s)}
                </option>
              ))}
            </select>
          </div>
          <ArrowLeftRight className="w-5 h-5 text-grip-500 hidden md:block mb-3" />
          <div>
            <label className="label-mono block mb-2">Current (check-in)</label>
            <select
              value={currentId}
              onChange={(e) => setCurrentId(e.target.value)}
              className="input-field"
            >
              <option value="">Select scan...</option>
              {scans.map((s) => (
                <option key={s.id} value={s.id} disabled={s.id === baselineId}>
                  {scanLabel(s)}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={runCompare}
            disabled={!baselineId || !currentId || loading}
            className="btn-primary whitespace-nowrap"
          >
            {loading ? 'Comparing...' : 'Run Comparison'}
          </button>
        </div>
        {scans.length < 2 && (
          <p className="text-gray-500 text-sm mt-4">
            You need at least two completed scans.{' '}
            <Link to="/scan" className="text-grip-400 underline underline-offset-4">
              Run a scan
            </Link>
          </p>
        )}
      </div>

      {result && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 fade-up">
            <div className="card border-red-500/40">
              <p className="display text-3xl text-red-400">{result.missing.length}</p>
              <p className="label-mono mt-1">Missing Items</p>
            </div>
            <div className="card">
              <p className="display text-3xl text-yellow-400">{result.changed.length}</p>
              <p className="label-mono mt-1">Count Changed</p>
            </div>
            <div className="card">
              <p className="display text-3xl text-blue-400">{result.added.length}</p>
              <p className="label-mono mt-1">New Items</p>
            </div>
            <div className="card border-grip-500/40">
              <p className="display text-3xl text-grip-400">
                ${result.stats.valueAtRisk.toLocaleString()}
              </p>
              <p className="label-mono mt-1">Value At Risk</p>
            </div>
          </div>

          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-gray-500">
              <CheckCircle className="w-4 h-4 inline mr-1 text-green-400" />
              {result.matchedCount} item types matched exactly · {result.stats.baselineTotal} →{' '}
              {result.stats.currentTotal} total units
            </p>
            <button onClick={exportCsv} className="btn-secondary flex items-center gap-2">
              <Download className="w-4 h-4" /> Export CSV
            </button>
          </div>

          {result.missing.length > 0 && (
            <div className="card border-red-500/30 mb-4">
              <h3 className="mb-3 !text-red-400">
                <PackageMinus className="w-4 h-4 inline mr-2" />
                Missing — in baseline, not found in current
              </h3>
              <div className="space-y-2">
                {result.missing.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 bg-red-500/5 border border-red-500/20 rounded-sm"
                  >
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-gray-500">
                        {item.category}
                        {item.location ? ` · was: ${item.location}` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="badge bg-red-500/15 text-red-400">
                        −{item.missingQuantity}
                      </span>
                      {item.unitValue ? (
                        <p className="text-xs text-gray-500 mt-1">
                          ${(item.unitValue * (item.missingQuantity || 0)).toLocaleString()} at risk
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.changed.length > 0 && (
            <div className="card mb-4">
              <h3 className="mb-3 !text-yellow-400">
                <AlertTriangle className="w-4 h-4 inline mr-2" />
                Quantity changed
              </h3>
              <div className="space-y-2">
                {result.changed.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 bg-gray-800/50 rounded-sm"
                  >
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-gray-500">{item.category}</p>
                    </div>
                    <span
                      className={`badge ${
                        (item.delta || 0) < 0
                          ? 'bg-yellow-500/15 text-yellow-400'
                          : 'bg-blue-500/15 text-blue-400'
                      }`}
                    >
                      {item.baselineQuantity} → {item.currentQuantity} (
                      {(item.delta || 0) > 0 ? '+' : ''}
                      {item.delta})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.added.length > 0 && (
            <div className="card mb-4">
              <h3 className="mb-3 !text-blue-400">
                <PackagePlus className="w-4 h-4 inline mr-2" />
                New — in current, not in baseline
              </h3>
              <div className="space-y-2">
                {result.added.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 bg-gray-800/50 rounded-sm"
                  >
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-gray-500">{item.category}</p>
                    </div>
                    <span className="badge bg-blue-500/15 text-blue-400">
                      +{item.addedQuantity}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.missing.length === 0 &&
            result.changed.length === 0 &&
            result.added.length === 0 && (
              <div className="card text-center py-12">
                <CheckCircle className="w-12 h-12 text-green-400 mx-auto mb-3" />
                <p className="display text-2xl mb-1">All Accounted For</p>
                <p className="text-gray-500 text-sm">
                  Both scans contain identical inventory. Nothing missing, nothing new.
                </p>
              </div>
            )}
        </>
      )}
    </div>
  );
}
