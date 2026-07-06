import { useCallback, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { vegetablesApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Button, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

// Waste price = market price × 12.5%  (less than a quarter of the market price)
const WASTE_RATIO = 0.125;
const wastePrice = (row) => {
  const backendWastePrice = Number(row?.waste_price_per_kg);
  if (Number.isFinite(backendWastePrice)) return backendWastePrice;
  return Number(row?.price_per_kg || 0) * WASTE_RATIO;
};

export default function VegetablePricing() {
  const loader = useCallback(() => vegetablesApi.list(), []);
  const { data: rows = [], setData: setRows, loading, error, reload } = useApiResource(loader);
  const [newRow, setNewRow] = useState({ name: '', price_per_kg: '' });
  const [message, setMessage] = useState('');

  const save = async (row) => {
    setMessage('');
    try {
      await vegetablesApi.update(row.id, { name: row.name, price_per_kg: row.price_per_kg });
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  const create = async () => {
    setMessage('');
    if (!newRow.name.trim() || Number(newRow.price_per_kg) <= 0) {
      setMessage('Enter the vegetable name and a valid market price.');
      return;
    }
    if (rows.some((row) => row.name.toLowerCase() === newRow.name.trim().toLowerCase())) {
      setMessage(`${newRow.name} already exists. Update the existing row instead of adding it again.`);
      return;
    }
    try {
      await vegetablesApi.create({ name: newRow.name.trim(), price_per_kg: newRow.price_per_kg });
      setNewRow({ name: '', price_per_kg: '' });
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  const remove = async (row) => {
    if (!window.confirm(`Delete ${row.name}?`)) return;
    setMessage('');
    try {
      await vegetablesApi.delete(row.id);
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Admin pricing" title="Daily vegetable market prices" description="Waste price = 12.5% of market price (much less than quarter). Set by backend; shown here for reference." />
      {(error || message) && <div className="mb-4"><Notice tone="warning">{error || message}</Notice></div>}
      <Panel className="mb-5 grid gap-3 p-4 sm:grid-cols-[1fr_180px_auto]">
        <input className={inputClass} placeholder="Vegetable name" value={newRow.name} onChange={(event) => setNewRow({ ...newRow, name: event.target.value })} />
        <input className={inputClass} type="number" min="0.01" placeholder="Market price / kg" value={newRow.price_per_kg} onChange={(event) => setNewRow({ ...newRow, price_per_kg: event.target.value })} />
        <Button onClick={create}><Plus size={16} />Add vegetable</Button>
      </Panel>
      <Panel className="overflow-x-auto">
        {loading ? <p className="p-5">Loading prices...</p> : (
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-cream"><tr><th className="p-4">ID</th><th>Vegetable</th><th>Market price / kg</th><th>Waste price / kg</th><th>Actions</th></tr></thead>
            <tbody>{rows.map((row, index) => (
              <tr key={row.id} className="border-t border-ink/[0.06]">
                <td className="p-4">{row.id}</td>
                <td><input className="rounded-md border p-2 font-bold" value={row.name} onChange={(event) => setRows(rows.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /></td>
                <td><input type="number" className="w-28 rounded-md border p-2" value={row.price_per_kg} onChange={(event) => setRows(rows.map((item, i) => i === index ? { ...item, price_per_kg: event.target.value, waste_price_per_kg: Number(event.target.value || 0) * WASTE_RATIO } : item))} /></td>
                <td className="font-bold text-leaf">₹{wastePrice(row).toFixed(2)}</td>
                <td><div className="flex gap-2"><Button variant="secondary" onClick={() => save(row)}><Save size={15} />Save</Button><Button variant="danger" onClick={() => remove(row)}><Trash2 size={15} /></Button></div></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
    </>
  );
}
