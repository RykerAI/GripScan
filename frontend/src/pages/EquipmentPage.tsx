import { useState, useEffect } from 'react';
import { Package, Search } from 'lucide-react';
import { api } from '../services/api';
import { EquipmentCategory } from '../types';

export default function EquipmentPage() {
  const [categories, setCategories] = useState<EquipmentCategory[]>([]);
  const [equipment, setEquipment] = useState<any[]>([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getCategories().then(setCategories).catch(console.error);
    api
      .getEquipment()
      .then(setEquipment)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      api
        .getEquipment({ categoryId: selectedCat || undefined, search: search || undefined })
        .then(setEquipment)
        .catch(console.error);
    }, 300);
    return () => clearTimeout(timer);
  }, [selectedCat, search]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-grip-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="pb-20 md:pb-0">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Equipment Library</h1>
      </div>

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-10"
            placeholder="Search equipment..."
          />
        </div>
        <select
          value={selectedCat}
          onChange={(e) => setSelectedCat(e.target.value)}
          className="input-field md:w-64"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name} ({cat.item_count})
            </option>
          ))}
        </select>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {equipment.map((item) => (
          <div key={item.id} className="card hover:bg-gray-800/50 transition-colors">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-gray-800 rounded-lg shrink-0">
                <Package className="w-5 h-5 text-grip-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{item.name}</p>
                <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                  {item.brand && <span>{item.brand}</span>}
                  {item.model && <span>{item.model}</span>}
                </div>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="badge bg-gray-800 text-gray-400 text-xs">
                    {item.category_name}
                  </span>
                  {item.replacement_value && (
                    <span className="badge bg-green-500/10 text-green-400 text-xs">
                      ${parseFloat(item.replacement_value).toLocaleString()}
                    </span>
                  )}
                  {item.power_draw_watts > 0 && (
                    <span className="badge bg-yellow-500/10 text-yellow-400 text-xs">
                      {item.power_draw_watts}W
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {equipment.length === 0 && (
        <div className="text-center py-20">
          <Package className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400">
            {search ? 'No equipment matches your search' : 'No equipment in the library yet'}
          </p>
        </div>
      )}
    </div>
  );
}
