import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Camera, TrendingUp, Package, Truck, ArrowRight, Clock } from 'lucide-react';
import { api } from '../services/api';
import { User, Production, DashboardData } from '../types';

interface Props {
  user: User;
}

export default function DashboardPage({ user }: Props) {
  const [productions, setProductions] = useState<Production[]>([]);
  const [selectedProd, setSelectedProd] = useState('');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getProductions()
      .then((prods) => {
        setProductions(prods);
        if (prods.length > 0) {
          setSelectedProd(prods[0].id);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (selectedProd) {
      api.getDashboard(selectedProd).then(setDashboard).catch(console.error);
    }
  }, [selectedProd]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-grip-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (productions.length === 0) {
    return (
      <div className="text-center py-20">
        <Camera className="w-16 h-16 text-gray-600 mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">Welcome to GripScan</h2>
        <p className="text-gray-400 mb-6">
          Get started by creating a production and scanning your first truck.
        </p>
        <div className="flex gap-3 justify-center">
          <Link to="/productions" className="btn-primary">
            Create Production
          </Link>
          <Link to="/scan" className="btn-secondary">
            Start Scanning
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-20 md:pb-0">
      <div className="flex items-end justify-between mb-8 fade-up">
        <div>
          <p className="label-mono mb-2">
            <span className="text-grip-500">01 /</span> PRODUCTION OVERVIEW
          </p>
          <h1 className="text-4xl md:text-5xl">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-2">Welcome back, {user.fullName}</p>
        </div>
        <select
          value={selectedProd}
          onChange={(e) => setSelectedProd(e.target.value)}
          className="input-field w-auto"
        >
          {productions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {dashboard && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="card">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-grip-600/20 rounded-lg">
                  <Camera className="w-5 h-5 text-grip-400" />
                </div>
                <div>
                  <p className="display text-3xl">{dashboard.totalScans.total}</p>
                  <p className="label-mono mt-1">Total Scans</p>
                </div>
              </div>
            </div>
            <div className="card">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-600/20 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-green-400" />
                </div>
                <div>
                  <p className="display text-3xl">{dashboard.totalScans.completed}</p>
                  <p className="label-mono mt-1">Completed</p>
                </div>
              </div>
            </div>
            <div className="card">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-600/20 rounded-lg">
                  <Package className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <p className="display text-3xl">
                    {dashboard.categoryBreakdown.reduce(
                      (s, c) => s + parseInt(c.total_count),
                      0
                    )}
                  </p>
                  <p className="label-mono mt-1">Items Tracked</p>
                </div>
              </div>
            </div>
            <div className="card">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-600/20 rounded-lg">
                  <Truck className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                  <p className="display text-3xl">{dashboard.truckSummary.length}</p>
                  <p className="label-mono mt-1">Trucks</p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3>
                  <span className="text-grip-500">02 / </span>Equipment by Category
                </h3>
              </div>
              {dashboard.categoryBreakdown.length > 0 ? (
                <div className="space-y-3">
                  {dashboard.categoryBreakdown.map((cat) => {
                    const maxCount = Math.max(
                      ...dashboard.categoryBreakdown.map((c) => parseInt(c.total_count))
                    );
                    const pct = (parseInt(cat.total_count) / maxCount) * 100;
                    return (
                      <div key={cat.category}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-gray-300">{cat.category}</span>
                          <span className="text-gray-500">
                            {cat.total_count} ({cat.unique_items} types)
                          </span>
                        </div>
                        <div className="h-2 bg-gray-800 rounded-full">
                          <div
                            className="h-full bg-grip-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-gray-500 text-sm text-center py-8">
                  No equipment scanned yet
                </p>
              )}
            </div>

            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3>
                  <span className="text-grip-500">03 / </span>Recent Scans
                </h3>
                <Link
                  to="/scans"
                  className="text-sm text-grip-400 hover:text-grip-300 flex items-center gap-1"
                >
                  View all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {dashboard.recentScans.length > 0 ? (
                <div className="space-y-2">
                  {dashboard.recentScans.map((scan) => (
                    <Link
                      key={scan.id}
                      to={`/scans/${scan.id}`}
                      className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg hover:bg-gray-800 transition-colors"
                    >
                      <div>
                        <p className="text-sm font-medium">
                          {scan.truck_name || 'No truck'} &mdash; {scan.scanned_by_name}
                        </p>
                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {new Date(scan.scanned_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="badge bg-gray-800 text-gray-300">
                          {scan.item_count} items
                        </span>
                        <span
                          className={`badge ${
                            scan.status === 'completed'
                              ? 'bg-green-500/10 text-green-400'
                              : scan.status === 'processing'
                              ? 'bg-yellow-500/10 text-yellow-400'
                              : 'bg-red-500/10 text-red-400'
                          }`}
                        >
                          {scan.status}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-500 text-sm mb-3">No scans yet</p>
                  <Link to="/scan" className="btn-primary text-sm">
                    Start First Scan
                  </Link>
                </div>
              )}
            </div>

            <div className="card md:col-span-2">
              <h3 className="mb-4">
                <span className="text-grip-500">04 / </span>Truck Status
              </h3>
              {dashboard.truckSummary.length > 0 ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {dashboard.truckSummary.map((truck) => (
                    <div
                      key={truck.id}
                      className="p-3 bg-gray-800/50 rounded-lg"
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <Truck className="w-4 h-4 text-grip-400" />
                        <p className="font-medium text-sm">{truck.name}</p>
                      </div>
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span className="capitalize">{truck.department}</span>
                        <span>{truck.scan_count} scans</span>
                      </div>
                      {truck.last_scanned && (
                        <p className="text-xs text-gray-600 mt-1">
                          Last: {new Date(truck.last_scanned).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-sm text-center py-4">No trucks added</p>
              )}
            </div>
          </div>
        </>
      )}

      <div className="mt-6">
        <Link
          to="/scan"
          className="btn-primary w-full md:w-auto flex items-center justify-center gap-2 py-3 text-lg"
        >
          <Camera className="w-5 h-5" />
          New Scan
        </Link>
      </div>
    </div>
  );
}
