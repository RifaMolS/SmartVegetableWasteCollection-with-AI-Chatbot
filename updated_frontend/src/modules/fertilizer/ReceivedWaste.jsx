import { useCallback, useEffect, useState } from 'react';
import { Factory } from 'lucide-react';
import { fertilizerBatchesApi, fertilizerStockApi, pickupTasksApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Field, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

export default function ReceivedWaste() {
  const loader = useCallback(() => pickupTasksApi.list(), []);
  const { data = [], loading, error, reload } = useApiResource(loader);
  const [stock, setStock] = useState([]);
  const [batches, setBatches] = useState([]);
  const [selectedStock, setSelectedStock] = useState({});
  const [message, setMessage] = useState('');
  const convertedPickupIds = new Set(batches.flatMap((batch) => [
    ...(batch.pickup_tasks || []),
    ...(batch.pickup_task ? [batch.pickup_task] : []),
  ]).map(String));
  const rows = data.filter((task) => task.status === 'completed' && !convertedPickupIds.has(String(task.id)));

  useEffect(() => {
    Promise.all([fertilizerStockApi.list(), fertilizerBatchesApi.list()])
      .then(([stockResponse, batchResponse]) => {
        setStock(stockResponse.data?.results || stockResponse.data || []);
        setBatches(batchResponse.data?.results || batchResponse.data || []);
      })
      .catch((requestError) => setMessage(apiErrorMessage(requestError)));
  }, []);

  const convert = async (task) => {
    const fertilizerStock = selectedStock[task.id];
    if (!fertilizerStock) {
      setMessage('Select a fertilizer stock item before converting.');
      return;
    }
    const product = stock.find((item) => String(item.id) === String(fertilizerStock));
    if (!window.confirm(`Convert Pickup #${task.id} into ${product?.name || `Fertilizer #${fertilizerStock}`}? This pickup can be converted only once.`)) return;
    try {
      await pickupTasksApi.convert(task.id, { fertilizer_stock: Number(fertilizerStock) });
      setMessage(`Pickup #${task.id} converted into a fertilizer batch.`);
      const batchResponse = await fertilizerBatchesApi.list();
      setBatches(batchResponse.data?.results || batchResponse.data || []);
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Facility intake" title="Received verified waste" description="Link each completed pickup to the fertilizer product it will produce. Stock increases only after its production batch is completed." />
      {(error || message) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || message}</Notice></div>}
      <div className="grid gap-4">
        {loading ? <Panel className="p-5">Loading...</Panel> : rows.length ? rows.map((task) => (
          <Panel key={task.id} className="grid gap-4 p-5 lg:grid-cols-[1fr_260px_auto] lg:items-end">
            <div>
              <p className="font-display font-bold">Pickup #{task.id} · {task.waste_type}</p>
              <p className="mt-1 text-xs text-slate-400">{task.actual_quantity_collected || task.estimated_quantity} kg verified · {task.provider_details?.name || `Provider #${task.provider}`}</p>
              {task.items?.length > 0 && <p className="mt-1 text-xs text-slate-400">{task.items.map((item) => `${item.waste_name}: ${item.actual_quantity_collected || item.estimated_quantity} kg`).join(', ')}</p>}
            </div>
            <Field label="Fertilizer stock">
              <select className={inputClass} value={selectedStock[task.id] || ''} onChange={(event) => setSelectedStock({ ...selectedStock, [task.id]: event.target.value })}>
                <option value="">Select stock</option>
                {stock.map((item) => <option key={item.id} value={item.id}>{item.name} · current stock {item.quantity_kg} kg</option>)}
              </select>
            </Field>
            <div className="flex items-center gap-2"><Badge tone="success">Ready</Badge><Button onClick={() => convert(task)}><Factory size={16} />Convert</Button></div>
          </Panel>
        )) : <Panel><EmptyState title="No verified waste" description="Completed pickup tasks will appear here for conversion." /></Panel>}
      </div>
    </>
  );
}
