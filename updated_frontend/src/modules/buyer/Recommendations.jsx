import { useCallback, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BellRing, Calculator, CheckCircle2, FlaskConical, LandPlot, Loader2, PackageSearch, ShoppingBag, Sparkles, Sprout, TestTube2 } from 'lucide-react';
import { recommendationsApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Field, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

const suggestedName = (row) => {
  if (row.recommended_fertilizer_details?.name) return row.recommended_fertilizer_details.name;
  const match = String(row.reason || '').match(/recommended\s+(.+?)\s+based on/i);
  return match?.[1] || null;
};

function RecommendationCard({ row, featured = false, requesting = false, requested = false, onRequestStock }) {
  const product = row.recommended_fertilizer_details;
  const name = suggestedName(row);
  const quantity = Number(row.recommended_quantity_kg);
  const stock = Number(product?.quantity_kg);
  const price = Number(product?.price_per_kg);
  const hasQuantity = Number.isFinite(quantity) && quantity > 0;
  const totalCost = hasQuantity && Number.isFinite(price) ? quantity * price : null;
  const stockCoverage = hasQuantity && Number.isFinite(stock) ? Math.min(100, (stock / quantity) * 100) : null;
  const matched = Boolean(name && hasQuantity);

  return (
    <motion.article initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} whileHover={{ y: featured ? 0 : -5 }} className={featured ? 'relative overflow-hidden rounded-[2rem] border border-mint/70 bg-[#0c291b] text-white shadow-[0_30px_90px_rgba(18,76,54,.25)]' : 'overflow-hidden rounded-2xl border border-white/70 bg-white shadow-panel transition hover:shadow-soft'}>
      <div className={`relative overflow-hidden ${featured ? 'min-h-[260px] p-7 sm:p-9' : 'min-h-40 p-5'} flex flex-col justify-between`}>
        <img src={product?.image || '/images/fertilizer-marketplace.png'} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35 transition duration-700 hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#092518] via-[#123d2a]/90 to-[#123d2a]/35" />
        <div className="absolute inset-0 hero-grid opacity-20" />
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 22, repeat: Infinity, ease: 'linear' }} className="absolute -right-20 -top-20 h-56 w-56 rounded-full border-[30px] border-mint/10" />
        <div className="relative flex items-start justify-between gap-4">
          <div><p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-mint">{featured ? 'Your new growing plan' : 'Saved growing plan'}</p><div className="mt-3 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-mint text-forest"><FlaskConical size={21} /></span><div><p className="text-xs font-bold text-white/55">{matched ? 'Recommended fertilizer' : 'Specialist consultation'}</p><h3 className={`${featured ? 'text-3xl' : 'text-xl'} font-display font-bold`}>{matched ? name : 'No exact fertilizer match'}</h3></div></div></div>
          <Badge tone={product?.is_available ? 'success' : matched ? 'warning' : 'neutral'}>{product?.is_available ? 'Available now' : matched ? 'Not in marketplace' : 'Needs review'}</Badge>
        </div>
        {hasQuantity && <div className="relative mt-8"><p className="text-xs font-bold uppercase tracking-[0.14em] text-white/55">Recommended application</p><div className="mt-1 flex items-baseline gap-2"><span className={`${featured ? 'text-6xl' : 'text-4xl'} font-display font-bold text-mint`}>{quantity.toFixed(quantity % 1 ? 2 : 0)}</span><span className="font-display text-xl font-bold">kg</span></div><p className="mt-1 text-xs text-white/55">for {row.area_acres} centin of {row.preferred_crop}</p></div>}
      </div>

      <div className={`${featured ? 'bg-white p-7 text-ink sm:p-9' : 'p-5'}`}>
        <div className="grid gap-3 sm:grid-cols-3">
          {[[Sprout, 'Crop', row.preferred_crop], [TestTube2, 'Soil', row.soil_type], [LandPlot, 'Area', `${row.area_acres} Centin`]].map(([Icon, label, value]) => <div key={label} className="flex items-center gap-3 rounded-xl bg-cream p-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-mint/40 text-forest"><Icon size={17} /></span><div><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">{label}</p><p className="text-sm font-bold capitalize">{value}</p></div></div>)}
        </div>
        <div className="mt-5 rounded-2xl border border-mint/40 bg-mint/15 p-4"><div className="flex items-start gap-3"><Sparkles className="mt-0.5 shrink-0 text-leaf" size={18} /><div><p className="text-xs font-extrabold uppercase tracking-wider text-leaf">Why this plan</p><p className="mt-1 text-sm leading-6 text-slate-600">{row.reason}</p></div></div></div>

        {product ? <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-center"><div><p className="text-xs font-bold text-slate-400">Estimated fertilizer cost</p><p className="mt-1 font-display text-2xl font-bold">Rs {totalCost?.toFixed(2)}</p><p className="text-xs text-slate-400">Rs {product.price_per_kg} per kg</p></div><div><div className="flex justify-between text-xs font-bold"><span>Stock coverage</span><span>{stockCoverage?.toFixed(0)}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/5"><motion.div initial={{ width: 0 }} whileInView={{ width: `${stockCoverage}%` }} viewport={{ once: true }} transition={{ duration: 0.8 }} className={`h-full rounded-full ${stock >= quantity ? 'bg-leaf' : 'bg-citrus'}`} /></div><p className="mt-2 text-xs text-slate-400">{product.quantity_kg} kg currently available</p></div><a href="#marketplace" className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-leaf"><ShoppingBag size={16} />View product</a></div> : matched ? <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800"><div className="flex items-start gap-3"><PackageSearch className="shrink-0" size={19} /><div><p className="font-bold">{name} is recommended but is not currently linked to a VeggieLoop marketplace product.</p><p className="mt-1 text-xs leading-5">Notify the Fertilizer Manager that buyers need this fertilizer. Your crop, soil, area, and requested quantity will be included automatically.</p></div></div><Button disabled={requesting || requested} onClick={() => onRequestStock(row, name)} className="mt-4 w-full sm:w-auto">{requesting ? <Loader2 className="animate-spin" size={16} /> : requested ? <CheckCircle2 size={16} /> : <BellRing size={16} />}{requesting ? 'Sending request...' : requested ? 'Manager notified' : 'Request from fertilizer manager'}</Button></div> : <div className="mt-5 flex items-start gap-3 rounded-2xl bg-sky-50 p-4 text-sky-800"><CheckCircle2 className="shrink-0" size={19} /><p className="text-sm">The available crop and soil dataset has no exact match. Consult an agronomist before applying fertilizer.</p></div>}
      </div>
    </motion.article>
  );
}

export default function Recommendations() {
  const loader = useCallback(() => recommendationsApi.list(), []);
  const { data: history = [], loading, error, reload } = useApiResource(loader);
  const [form, setForm] = useState({ preferred_crop: '', soil_type: 'Loamy', area_acres: '' });
  const [message, setMessage] = useState('');
  const [latest, setLatest] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [requesting, setRequesting] = useState({});
  const [requested, setRequested] = useState({});
  const displayedHistory = useMemo(() => latest ? history.filter((row) => row.id !== latest.id) : history, [history, latest]);

  const submit = async (event) => {
    event.preventDefault(); setMessage(''); setSubmitting(true);
    try {
      const response = await recommendationsApi.create({ preferred_crop: form.preferred_crop.trim(), soil_type: form.soil_type, area_acres: Number(form.area_acres) });
      setLatest(response.data); setForm({ preferred_crop: '', soil_type: 'Loamy', area_acres: '' }); setMessage('Your personalized growing plan is ready.'); reload();
    } catch (requestError) { setMessage(apiErrorMessage(requestError)); }
    finally { setSubmitting(false); }
  };

  const requestStock = async (row, name) => {
    setMessage('');
    setRequesting((current) => ({ ...current, [row.id]: true }));
    try {
      await recommendationsApi.requestStock(row.id);
      setRequested((current) => ({ ...current, [row.id]: true }));
      setMessage(`${name} request sent to the Fertilizer Manager.`);
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    } finally {
      setRequesting((current) => ({ ...current, [row.id]: false }));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Growth assistant" title="Build your fertilizer plan" description="Choose your crop, soil, and growing area. VeggieLoop turns the backend recommendation into a practical application plan." />
      {message && <div className="mb-4"><Notice tone={latest ? 'success' : 'warning'}>{message}</Notice></div>}
      {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}
      <Panel className="relative overflow-hidden p-6"><div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-mint/35 blur-3xl" /><form onSubmit={submit} className="relative grid gap-5 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]"><Field label="Preferred crop"><input required placeholder="Example: Tomato" className={inputClass} value={form.preferred_crop} onChange={(event) => setForm({ ...form, preferred_crop: event.target.value })} /></Field><Field label="Soil type"><select className={inputClass} value={form.soil_type} onChange={(event) => setForm({ ...form, soil_type: event.target.value })}><option>Loamy</option><option>Clay</option><option>Sandy</option><option>Black soil</option></select></Field><Field label="Cultivation area (centin)"><input required min="0.1" step="0.01" type="number" className={inputClass} value={form.area_acres} onChange={(event) => setForm({ ...form, area_acres: event.target.value })} /></Field><div className="self-end"><Button disabled={submitting}><Calculator size={16} />{submitting ? 'Building plan...' : 'Build my plan'}</Button></div></form></Panel>
      {latest && <div className="mt-7"><RecommendationCard row={latest} featured requesting={requesting[latest.id]} requested={requested[latest.id]} onRequestStock={requestStock} /></div>}
      <div className="mt-12 flex items-end justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-leaf">Recommendation history</p><h3 className="mt-1 font-display text-2xl font-bold">Your saved growing plans</h3></div><Sprout className="text-leaf" /></div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">{loading ? <Panel className="p-5">Loading recommendations...</Panel> : displayedHistory.length ? displayedHistory.map((row) => <RecommendationCard key={row.id} row={row} requesting={requesting[row.id]} requested={requested[row.id]} onRequestStock={requestStock} />) : <Panel className="lg:col-span-2"><EmptyState icon={PackageSearch} title="No recommendations yet" description="Complete the form above to create your first fertilizer plan." /></Panel>}</div>
    </>
  );
}
