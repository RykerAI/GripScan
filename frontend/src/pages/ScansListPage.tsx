import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle, XCircle, AlertCircle, Camera } from 'lucide-react';
import { api } from '../services/api';
import { Scan } from '../types';

export default function ScansListPage() {
  const [scans, setScans] = useState<Scan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getScans()
      .then(setScans)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const statusIcons: Record<string, any> = {
    processing: Clock,
    completed: CheckCircle,
    failed: XCircle,
    needs_review: AlertCircle,
  };

  const statusColors: Record<string, string> = {
    processing: 'text-yellow-400',
    completed: 'text-green-400',
    failed: 'text-red-400',
    needs_review: 'text-orange-400',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-grip-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="pb-20 md:pb-0">
      <div className="flex items-end justify-between mb-8 fade-up">
        <div>
          <p className="label-mono mb-2">
            <span className="text-grip-500">04 /</span> TAKES
          </p>
          <h1 className="text-4xl md:text-5xl">All Scans</h1>
        </div>
        <Link to="/scan" className="btn-primary flex items-center gap-2">
          <Camera className="w-4 h-4" />
          New Scan
        </Link>
      </div>

      {scans.length === 0 ? (
        <div className="text-center py-20">
          <Camera className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400">No scans yet. Start by scanning a truck.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {scans.map((scan) => {
            const Icon = statusIcons[scan.status] || Clock;
            const color = statusColors[scan.status] || 'text-gray-400';

            return (
              <Link
                key={scan.id}
                to={`/scans/${scan.id}`}
                className="card flex items-center justify-between hover:bg-gray-800/50 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className={`p-2 rounded-lg bg-gray-800 ${color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-medium">
                      {scan.production_name}
                      {scan.truck_name ? ` / ${scan.truck_name}` : ''}
                    </p>
                    <div className="flex items-center gap-3 text-sm text-gray-500 mt-0.5">
                      <span>{scan.scanned_by_name}</span>
                      <span>{new Date(scan.scanned_at).toLocaleString()}</span>
                      {scan.location && <span>{scan.location}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="badge bg-gray-800 text-gray-300">
                    {scan.item_count || '0'} items
                  </span>
                  <span className="capitalize text-sm text-gray-400">{scan.scan_type}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
