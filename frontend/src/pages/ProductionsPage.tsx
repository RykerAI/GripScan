import { useState, useEffect, FormEvent } from 'react';
import { FolderOpen, Plus, Truck as TruckIcon, Camera, X } from 'lucide-react';
import { api } from '../services/api';
import { User, Production, Truck } from '../types';

interface Props {
  user: User;
}

export default function ProductionsPage({ user }: Props) {
  const [productions, setProductions] = useState<Production[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewProd, setShowNewProd] = useState(false);
  const [showNewTruck, setShowNewTruck] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [detail, setDetail] = useState<Production | null>(null);

  const [prodName, setProdName] = useState('');
  const [prodCode, setProdCode] = useState('');
  const [truckName, setTruckName] = useState('');
  const [truckNum, setTruckNum] = useState('');
  const [truckDept, setTruckDept] = useState('lighting');
  const [error, setError] = useState('');

  async function loadProductions() {
    try {
      const prods = await api.getProductions();
      setProductions(prods);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProductions();
  }, []);

  async function handleExpand(id: string) {
    if (expanded === id) {
      setExpanded(null);
      setDetail(null);
      return;
    }
    setExpanded(id);
    try {
      const data = await api.getProduction(id);
      setDetail(data);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleCreateProduction(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.createProduction({
        name: prodName,
        productionCode: prodCode || undefined,
      });
      setProdName('');
      setProdCode('');
      setShowNewProd(false);
      loadProductions();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleCreateTruck(e: FormEvent) {
    e.preventDefault();
    if (!showNewTruck) return;
    setError('');
    try {
      await api.createTruck({
        name: truckName,
        productionId: showNewTruck,
        truckNumber: truckNum || undefined,
        department: truckDept,
      });
      setTruckName('');
      setTruckNum('');
      setShowNewTruck(null);
      if (expanded) {
        const data = await api.getProduction(expanded);
        setDetail(data);
      }
      loadProductions();
    } catch (err: any) {
      setError(err.message);
    }
  }

  const canCreate = user.role === 'admin' || user.role === 'supervisor';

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
            <span className="text-grip-500">03 /</span> SLATE
          </p>
          <h1 className="text-4xl md:text-5xl">Productions</h1>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowNewProd(!showNewProd)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            New Production
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg text-sm mb-4">
          {error}
        </div>
      )}

      {showNewProd && (
        <form onSubmit={handleCreateProduction} className="card mb-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">New Production</h3>
            <button type="button" onClick={() => setShowNewProd(false)} className="text-gray-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Name *</label>
              <input
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="input-field"
                placeholder="Production name"
                required
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Code</label>
              <input
                value={prodCode}
                onChange={(e) => setProdCode(e.target.value)}
                className="input-field"
                placeholder="e.g., PROJ-001"
              />
            </div>
          </div>
          <button type="submit" className="btn-primary">
            Create Production
          </button>
        </form>
      )}

      {productions.length === 0 ? (
        <div className="text-center py-20">
          <FolderOpen className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400">No productions yet. Create one to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {productions.map((prod) => (
            <div key={prod.id} className="card">
              <button
                onClick={() => handleExpand(prod.id)}
                className="w-full flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-grip-600/20 rounded-lg">
                    <FolderOpen className="w-5 h-5 text-grip-400" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium">{prod.name}</p>
                    <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
                      {prod.production_code && <span>{prod.production_code}</span>}
                      <span className="capitalize">{prod.status.replace('_', ' ')}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="badge bg-gray-800 text-gray-300">
                    <TruckIcon className="w-3 h-3 mr-1" />
                    {prod.truck_count}
                  </span>
                  <span className="badge bg-gray-800 text-gray-300">
                    <Camera className="w-3 h-3 mr-1" />
                    {prod.scan_count}
                  </span>
                </div>
              </button>

              {expanded === prod.id && detail && (
                <div className="mt-4 pt-4 border-t border-gray-800">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-medium text-gray-400">Trucks</h4>
                    {canCreate && (
                      <button
                        onClick={() => setShowNewTruck(showNewTruck === prod.id ? null : prod.id)}
                        className="text-sm text-grip-400 hover:text-grip-300 flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Truck
                      </button>
                    )}
                  </div>

                  {showNewTruck === prod.id && (
                    <form onSubmit={handleCreateTruck} className="bg-gray-800/50 rounded-lg p-3 mb-3 space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={truckName}
                          onChange={(e) => setTruckName(e.target.value)}
                          className="input-field text-sm"
                          placeholder="Truck name"
                          required
                        />
                        <input
                          value={truckNum}
                          onChange={(e) => setTruckNum(e.target.value)}
                          className="input-field text-sm"
                          placeholder="Number (LT-01)"
                        />
                        <select
                          value={truckDept}
                          onChange={(e) => setTruckDept(e.target.value)}
                          className="input-field text-sm"
                        >
                          <option value="lighting">Lighting</option>
                          <option value="grip">Grip</option>
                          <option value="electric">Electric</option>
                          <option value="camera">Camera</option>
                          <option value="sound">Sound</option>
                          <option value="art">Art</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                      <button type="submit" className="btn-primary text-sm py-1.5">
                        Add
                      </button>
                    </form>
                  )}

                  {detail.trucks && detail.trucks.length > 0 ? (
                    <div className="space-y-2">
                      {detail.trucks.map((truck: any) => (
                        <div
                          key={truck.id}
                          className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg"
                        >
                          <div className="flex items-center gap-3">
                            <TruckIcon className="w-4 h-4 text-gray-500" />
                            <div>
                              <p className="text-sm font-medium">{truck.name}</p>
                              <p className="text-xs text-gray-500 capitalize">
                                {truck.department}
                                {truck.truck_number ? ` - ${truck.truck_number}` : ''}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">No trucks added</p>
                  )}

                  {detail.members && detail.members.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-sm font-medium text-gray-400 mb-2">Team</h4>
                      <div className="flex flex-wrap gap-2">
                        {detail.members.map((m: any) => (
                          <span key={m.id} className="badge bg-gray-800 text-gray-300">
                            {m.full_name} ({m.department})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
