import { useCallback, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Trash2 } from 'lucide-react';
import { fertilizerBatchesApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

export default function ProductionBatches() {
  const loader = useCallback(() => fertilizerBatchesApi.list(), []);
  const { data: batches = [], loading, error, reload } = useApiResource(loader);
  const [message, setMessage] = useState('');
  const [outputs, setOutputs] = useState({});
  const [contributions, setContributions] = useState({});

  const remove = async (batch) => {
    if (!window.confirm(`Delete batch #${batch.id}?`)) return;
    try {
      await fertilizerBatchesApi.delete(batch.id);
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  const complete = async (batch) => {
    const linkedContributions = contributions[batch.id] || batch.contributions || [];
    if (!linkedContributions.length) {
      setMessage(`Batch #${batch.id} has no provider contribution. It cannot be completed safely.`);
      return;
    }
    const fertilizerProduced = Number(outputs[batch.id]);
    if (fertilizerProduced <= 0) {
      setMessage('Enter the fertilizer quantity produced before completing the batch.');
      return;
    }
    try {
      await fertilizerBatchesApi.complete(batch.id, { fertilizer_produced_kg: fertilizerProduced });
      setMessage(`Batch #${batch.id} completed and fertilizer stock updated.`);
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  const loadContributions = async (batch) => {
    try {
      const response = await fertilizerBatchesApi.contributions(batch.id);
      setContributions((current) => ({ ...current, [batch.id]: response.data?.results || response.data || [] }));
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Fertilizer management" title="Production batches" description="Complete batches created through Received waste. Provider contributions must be present before fertilizer sales can generate provider wages." action={<Button variant="secondary" onClick={reload}><RefreshCw size={16} />Refresh</Button>} />
      {(error || message) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || message}</Notice></div>}
      <Notice tone="info">Start from Received waste and convert one verified pickup once. Do not create a second batch for the same pickup. Check provider contributions here before completing production.</Notice>
      <div className="mt-5 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {loading ? <Panel className="p-5">Loading batches...</Panel> : batches.length ? batches.map((batch) => {
          const linkedContributions = contributions[batch.id] || batch.contributions || [];
          return (
            <Panel key={batch.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-xs font-extrabold uppercase tracking-[0.12em] text-leaf">Batch #{batch.id}</p><h3 className="mt-1 font-display font-bold">{batch.fertilizer_stock_details?.name || `Stock #${batch.fertilizer_stock}`}</h3><p className="mt-1 text-xs text-slate-400">Pickup {batch.pickup_task ? `#${batch.pickup_task}` : (batch.pickup_tasks || []).map((id) => `#${id}`).join(', ') || 'not linked'}</p></div>
                <div className="flex items-center gap-2"><Badge tone={batch.status === 'completed' ? 'success' : 'warning'}>{batch.status}</Badge><Button variant="danger" onClick={() => remove(batch)}><Trash2 size={15} /></Button></div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-lg bg-cream p-3"><p className="text-xs text-slate-400">Waste processed</p><p className="font-display text-xl font-bold">{batch.waste_processed_kg || 0} kg</p></div><div className="rounded-lg bg-mint/20 p-3"><p className="text-xs text-slate-400">Fertilizer produced</p><p className="font-display text-xl font-bold">{batch.fertilizer_produced_kg || 0} kg</p></div></div>
              <Button className="mt-4" variant="secondary" onClick={() => loadContributions(batch)}>Refresh provider contributions</Button>
              <div className="mt-3 grid gap-2">{linkedContributions.length ? linkedContributions.map((row) => <div key={row.id} className="rounded-lg bg-cream p-3 text-xs"><b>{row.provider_details?.name || `Provider #${row.provider}`}</b><p className="mt-1 text-slate-500">{row.verified_quantity_kg} kg · contribution value Rs {row.contribution_value}</p></div>) : <div className="flex gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800"><AlertTriangle className="shrink-0" size={15} /><span>No provider contributions. Do not use this batch for wage-enabled sales until the backend conversion record is fixed.</span></div>}</div>
              {!['completed', 'cancelled'].includes(batch.status) && <div className="mt-4 flex gap-2"><input min="0.01" step="0.01" type="number" className={inputClass} placeholder="Produced kg" value={outputs[batch.id] || ''} onChange={(event) => setOutputs({ ...outputs, [batch.id]: event.target.value })} /><Button disabled={!linkedContributions.length} onClick={() => complete(batch)}><CheckCircle2 size={15} />Complete</Button></div>}
            </Panel>
          );
        }) : <Panel className="lg:col-span-2 xl:col-span-3"><EmptyState title="No production batches" description="Convert a completed verified pickup from Received waste to create its production batch." /></Panel>}
      </div>
    </>
  );
}
