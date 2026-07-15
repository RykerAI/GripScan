import { useState, useEffect, FormEvent } from 'react';
import { Package, Search, Plus, Pencil, Trash2, X, ScanBarcode } from 'lucide-react';
import { api } from '../services/api';
import { EquipmentCategory, User } from '../types';

interface Props {
  user: User;
}

interface EquipmentForm {
  name: string;
  categoryId: string;
  brand: string;
  model: string;
  barcode: string;
  serialNumber: string;
  replacementValue: string;
  powerDrawWatts: string;
  isConsumable: boolean;
}

const emptyForm: EquipmentForm = {
  name: '',
  categoryId: '',
  brand: '',
  model: '',
  barcode: '',
  serialNumber: '',
  replacementValue: '',
  powerDrawWatts: '',
  isConsumable: false,
};

export default function EquipmentPage({ user }: Props) {
  const [categories, setCategories] = useState<EquipmentCategory[]>([]);
  const [equipment, setEquipment] = useState<any[]>([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeMsg, setBarcodeMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EquipmentForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const canManage = user.role === 'admin' || user.role === 'supervisor';

  function refresh() {
    return api
      .getEquipment({ categoryId: selectedCat || undefined, search: search || undefined })
      .then(setEquipment)
      .catch(console.error);
  }

  useEffect(() => {
    api.getCategories().then(setCategories).catch(console.error);
    api
      .getEquipment()
      .then(setEquipment)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timer = setTimeout(refresh, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCat, search]);

  async function handleBarcodeLookup(e: FormEvent) {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;
    setBarcodeMsg('');
    try {
      const item = await api.barcodeLookup(code);
      setSearch(item.name);
      setBarcodeMsg(`Found: ${item.name}`);
    } catch {
      setBarcodeMsg(`No item with code "${code}"`);
    }
    setBarcodeInput('');
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(item: any) {
    setEditingId(item.id);
    setForm({
      name: item.name || '',
      categoryId: item.category_id || '',
      brand: item.brand || '',
      model: item.model || '',
      barcode: item.barcode || '',
      serialNumber: item.serial_number || '',
      replacementValue: item.replacement_value ? String(item.replacement_value) : '',
      powerDrawWatts: item.power_draw_watts ? String(item.power_draw_watts) : '',
      isConsumable: !!item.is_consumable,
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Name is required');
      return;
    }
    setSaving(true);
    setFormError('');
    const payload: any = {
      name: form.name.trim(),
      categoryId: form.categoryId || undefined,
      brand: form.brand.trim() || undefined,
      model: form.model.trim() || undefined,
      barcode: form.barcode.trim() || undefined,
      serialNumber: form.serialNumber.trim() || undefined,
      replacementValue: form.replacementValue ? parseFloat(form.replacementValue) : undefined,
      powerDrawWatts: form.powerDrawWatts ? parseInt(form.powerDrawWatts) : undefined,
      isConsumable: form.isConsumable,
    };
    try {
      if (editingId) {
        await api.updateEquipment(editingId, payload);
      } else {
        await api.createEquipment(payload);
      }
      setModalOpen(false);
      await refresh();
    } catch (err: any) {
      setFormError(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: any) {
    if (!window.confirm(`Delete "${item.name}" from the library? Scan history is kept.`)) return;
    try {
      await api.deleteEquipment(item.id);
      await refresh();
    } catch (err: any) {
      alert(err.message || 'Delete failed');
    }
  }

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
            <span className="text-grip-500">02 /</span> MANIFEST
          </p>
          <h1 className="text-4xl md:text-5xl">Equipment Library</h1>
        </div>
        {canManage && (
          <button onClick={openCreate} className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Equipment
          </button>
        )}
      </div>

      <div className="flex flex-col md:flex-row gap-3 mb-2">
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
        <form onSubmit={handleBarcodeLookup} className="relative md:w-72">
          <ScanBarcode className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-grip-500" />
          <input
            type="text"
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            className="input-field pl-10"
            placeholder="Scan / type barcode + Enter"
          />
        </form>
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
      {barcodeMsg && <p className="label-mono !text-grip-400 mb-4">{barcodeMsg}</p>}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
        {equipment.map((item) => (
          <div key={item.id} className="card hover:bg-gray-800/50 transition-colors group">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-gray-800 rounded-lg shrink-0">
                <Package className="w-5 h-5 text-grip-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{item.name}</p>
                <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                  {item.brand && <span>{item.brand}</span>}
                  {item.model && <span>{item.model}</span>}
                  {item.barcode && (
                    <span className="font-mono text-gray-600">#{item.barcode}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="badge bg-gray-800 text-gray-400 text-xs">
                    {item.category_name || 'Uncategorized'}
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
              {canManage && (
                <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => openEdit(item)}
                    className="p-1.5 text-gray-500 hover:text-grip-400 hover:bg-gray-800 rounded-sm"
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(item)}
                    className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-gray-800 rounded-sm"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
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

      {modalOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-lg max-h-[85vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="display text-2xl">
                {editingId ? 'Edit Equipment' : 'Add Equipment'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-gray-500 hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-sm text-sm">
                {formError}
              </div>
            )}

            <div>
              <label className="label-mono block mb-2">Name *</label>
              <input
                className="input-field"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., ARRI SkyPanel S60-C"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-mono block mb-2">Brand</label>
                <input
                  className="input-field"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                />
              </div>
              <div>
                <label className="label-mono block mb-2">Model</label>
                <input
                  className="input-field"
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="label-mono block mb-2">Category</label>
              <select
                className="input-field"
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-mono block mb-2">Barcode</label>
                <input
                  className="input-field font-mono"
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  placeholder="Scan into this field"
                />
              </div>
              <div>
                <label className="label-mono block mb-2">Serial #</label>
                <input
                  className="input-field font-mono"
                  value={form.serialNumber}
                  onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-mono block mb-2">Value ($)</label>
                <input
                  className="input-field"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.replacementValue}
                  onChange={(e) => setForm({ ...form, replacementValue: e.target.value })}
                />
              </div>
              <div>
                <label className="label-mono block mb-2">Power (W)</label>
                <input
                  className="input-field"
                  type="number"
                  min="0"
                  value={form.powerDrawWatts}
                  onChange={(e) => setForm({ ...form, powerDrawWatts: e.target.value })}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-gray-400">
              <input
                type="checkbox"
                checked={form.isConsumable}
                onChange={(e) => setForm({ ...form, isConsumable: e.target.checked })}
                className="accent-grip-500"
              />
              Consumable / expendable item
            </label>

            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={saving} className="btn-primary flex-1">
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add to Library'}
              </button>
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
