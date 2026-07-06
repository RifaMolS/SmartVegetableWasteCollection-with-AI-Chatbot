import { useCallback, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { fertilizerStockApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Field, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

const emptyProduct = {
  name: '',
  quantity_kg: '0',
  price_per_kg: '',
  description: '',
  category: '',
  crop_suitability: '',
  usage_instructions: '',
  nutrient_summary: '',
  is_available: false,
};
const writableProduct = (product) => Object.fromEntries(Object.keys(emptyProduct).map((key) => [key, product[key]]));
const productSlug = (name) => name
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 120);
const normalizedName = (name) => String(name || '').trim().toLowerCase();

export default function Inventory() {
  const loader = useCallback(() => fertilizerStockApi.list(), []);
  const { data: rows = [], loading, error, reload } = useApiResource(loader);
  const [form, setForm] = useState(emptyProduct);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');

  const validate = (product) => product.name.trim() && Number(product.quantity_kg) >= 0 && Number(product.price_per_kg) > 0;
  const create = async (event) => {
    event.preventDefault();
    if (!validate(form)) {
      setMessage('Enter a product name, non-negative quantity, and valid price.');
      return;
    }
    const existingProduct = rows.find((row) => normalizedName(row.name) === normalizedName(form.name));
    if (existingProduct) {
      setMessage(`${existingProduct.name} already exists as Fertilizer #${existingProduct.id}. Edit the existing product below instead of creating a duplicate.`);
      return;
    }
    try {
      await fertilizerStockApi.create({ ...form, slug: productSlug(form.name) });
      setForm(emptyProduct);
      setMessage('Fertilizer product created. Convert and complete a production batch before making it available to buyers.');
      reload();
    } catch (requestError) {
      const requestMessage = apiErrorMessage(requestError);
      setMessage(requestMessage.includes('slug') || requestMessage.includes('name already exists')
        ? 'A fertilizer with this name already exists. Edit the existing product below instead of creating a duplicate.'
        : requestMessage);
    }
  };
  const save = async () => {
    if (!validate(editing)) {
      setMessage('Enter a product name, non-negative quantity, and valid price.');
      return;
    }
    try {
      await fertilizerStockApi.update(editing.id, writableProduct(editing));
      setEditing(null);
      setMessage('Fertilizer product updated.');
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };
  const remove = async (row) => {
    if (!window.confirm(`Delete ${row.name}?`)) return;
    try { await fertilizerStockApi.delete(row.id); reload(); } catch (requestError) { setMessage(apiErrorMessage(requestError)); }
  };
  const set = (setter, product, key, value) => setter({ ...product, [key]: value });

  const ProductFields = ({ product, setter }) => (
    <>
      <Field label="Product name"><input required className={inputClass} value={product.name || ''} onChange={(event) => set(setter, product, 'name', event.target.value)} /></Field>
      <Field label="Opening quantity (kg)" hint="Use 0 for products whose stock will come from waste conversion."><input required min="0" step="0.01" type="number" className={inputClass} value={product.quantity_kg ?? ''} onChange={(event) => set(setter, product, 'quantity_kg', event.target.value)} /></Field>
      <Field label="Price / kg"><input required min="0.01" step="0.01" type="number" className={inputClass} value={product.price_per_kg ?? ''} onChange={(event) => set(setter, product, 'price_per_kg', event.target.value)} /></Field>
      <Field label="Category"><input className={inputClass} value={product.category || ''} onChange={(event) => set(setter, product, 'category', event.target.value)} /></Field>
      <Field className="md:col-span-2" label="Description"><textarea rows="2" className={inputClass} value={product.description || ''} onChange={(event) => set(setter, product, 'description', event.target.value)} /></Field>
      <Field className="md:col-span-2" label="Crop suitability"><input className={inputClass} value={product.crop_suitability || ''} onChange={(event) => set(setter, product, 'crop_suitability', event.target.value)} /></Field>
      <Field label="Usage instructions"><textarea rows="2" className={inputClass} value={product.usage_instructions || ''} onChange={(event) => set(setter, product, 'usage_instructions', event.target.value)} /></Field>
      <Field label="Nutrient summary"><textarea rows="2" className={inputClass} value={product.nutrient_summary || ''} onChange={(event) => set(setter, product, 'nutrient_summary', event.target.value)} /></Field>
      <label className="flex items-center gap-3 rounded-xl bg-cream p-3 text-sm font-bold"><input type="checkbox" checked={Boolean(product.is_available)} onChange={(event) => set(setter, product, 'is_available', event.target.checked)} />Available to buyers after production</label>
    </>
  );

  return (
    <>
      <PageHeader eyebrow="Fertilizer stock" title="Fertilizer inventory" description="Manage live fertilizer product stock and buyer-facing product information." />
      {(error || message) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || message}</Notice></div>}
      <Panel className="mb-5 p-5"><form onSubmit={create} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"><ProductFields product={form} setter={setForm} /><div className="md:col-span-2 xl:col-span-4"><Button><Plus size={16} />Add fertilizer product</Button></div></form></Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        {loading ? <Panel className="p-5">Loading inventory...</Panel> : rows.length ? rows.map((row) => (
          <Panel key={row.id} className="overflow-hidden">
            <img src={row.image || '/images/fertilizer-marketplace.png'} alt={row.name} className="h-40 w-full object-cover" />
            <div className="p-5">
              {editing?.id === row.id ? <div className="grid gap-4 md:grid-cols-2"><ProductFields product={editing} setter={setEditing} /><div className="flex gap-2 md:col-span-2"><Button onClick={save}><Save size={15} />Save</Button><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button></div></div> : <>
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-leaf">Fertilizer #{row.id}</p><h3 className="font-display text-xl font-bold">{row.name}</h3></div><Badge tone={row.is_available ? 'success' : 'warning'}>{row.is_available ? 'Available' : 'Hidden'}</Badge></div>
                {row.description && <p className="mt-3 text-sm text-slate-500">{row.description}</p>}
                <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl bg-cream p-3"><p className="text-xs text-slate-400">Stock</p><b>{row.quantity_kg} kg</b></div><div className="rounded-xl bg-cream p-3"><p className="text-xs text-slate-400">Price</p><b>Rs {row.price_per_kg}/kg</b></div></div>
                <div className="mt-4 flex gap-2"><Button variant="secondary" onClick={() => setEditing({ ...row })}><Save size={15} />Edit</Button><Button variant="danger" onClick={() => remove(row)}><Trash2 size={15} />Delete</Button></div>
              </>}
            </div>
          </Panel>
        )) : <Panel className="lg:col-span-2"><EmptyState title="No fertilizer products" description="Create the first fertilizer stock product above." /></Panel>}
      </div>
    </>
  );
}
