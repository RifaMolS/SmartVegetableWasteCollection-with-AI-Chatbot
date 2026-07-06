import { useCallback, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { pickupTasksApi, wasteVerificationsApi } from '../../api/api';
import { pickupLocation } from '../../shared/pickupUtils';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, Field, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

const itemActual = (forms, taskId, item) => forms[taskId]?.items?.[item.id] ?? item.actual_quantity_collected ?? item.estimated_quantity;

export default function WasteVerification() {
  const session = JSON.parse(localStorage.getItem('veggieloop_session') || 'null');
  const userId = session?.user?.id || session?.id;
  const loader = useCallback(() => pickupTasksApi.list(), []);
  const { data = [], loading, error, reload } = useApiResource(loader);
  const [forms, setForms] = useState({});
  const [message, setMessage] = useState('');
  const pending = useMemo(
    () => data.filter((row) => String(row.helper) === String(userId) && row.status === 'in_progress'),
    [data, userId]
  );

  const updateItem = (taskId, itemId, value) => {
    setForms((current) => ({
      ...current,
      [taskId]: {
        ...current[taskId],
        items: { ...current[taskId]?.items, [itemId]: value },
      },
    }));
  };

  const updateReason = (taskId, value) => {
    setForms((current) => ({ ...current, [taskId]: { ...current[taskId], reason: value } }));
  };

  const verify = async (row) => {
    const items = row.items || [];
    const actual = items.length
      ? items.reduce((total, item) => total + Number(itemActual(forms, row.id, item) || 0), 0)
      : Number(forms[row.id]?.actual ?? row.estimated_quantity);
    const estimated = Number(row.estimated_quantity);
    const reason = (forms[row.id]?.reason || '').trim();
    if (actual < 0 || (items.length && items.some((item) => Number(itemActual(forms, row.id, item)) < 0))) {
      setMessage('Actual quantities cannot be negative.');
      return;
    }
    if (actual !== estimated && !reason) {
      setMessage('A reason is required when the verified total differs from the estimate.');
      return;
    }
    try {
      await wasteVerificationsApi.create({
        pickup_task: row.id,
        actual_quantity: actual,
        difference_reason: reason,
        items: items.map((item) => ({
          pickup_task_item: item.id,
          actual_quantity: Number(itemActual(forms, row.id, item)),
          difference_reason: Number(itemActual(forms, row.id, item)) !== Number(item.estimated_quantity) ? reason : '',
        })),
      });
      setMessage(`Pickup #${row.id} verified successfully.`);
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Helper workspace" title="Verify delivered waste quantity" description="Measure each waste item. The verified total and any difference are saved by Django." />
      {(error || message) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || message}</Notice></div>}
      <div className="grid gap-4">
        {loading ? <Panel className="p-5">Loading pickup tasks...</Panel> : pending.map((row) => {
          const items = row.items || [];
          const actualTotal = items.length
            ? items.reduce((total, item) => total + Number(itemActual(forms, row.id, item) || 0), 0)
            : Number(forms[row.id]?.actual ?? row.estimated_quantity);
          return (
            <Panel key={row.id} className="grid gap-5 p-5 lg:grid-cols-[1fr_340px]">
              <div>
                <div className="flex items-center gap-2"><p className="font-display font-bold">Pickup #{row.id} - {row.waste_type}</p><Badge tone="warning">{row.status}</Badge></div>
                <p className="mt-2 text-sm text-slate-500">Provider: {row.provider_details?.name || `#${row.provider}`} - Estimated: {row.estimated_quantity} kg</p>
                <p className="mt-1 text-xs text-slate-500">Location: {pickupLocation(row) || 'Not provided'}</p>
                <div className="mt-5 grid gap-3">
                  {items.length ? items.map((item) => (
                    <Field key={item.id} label={`${item.waste_name} actual quantity (estimated ${item.estimated_quantity} kg)`}>
                      <input min="0" step="0.1" type="number" className={inputClass} value={itemActual(forms, row.id, item)} onChange={(event) => updateItem(row.id, item.id, event.target.value)} />
                    </Field>
                  )) : (
                    <Field label="Actual measured quantity (kg)">
                      <input min="0" step="0.1" type="number" className={inputClass} value={forms[row.id]?.actual ?? row.estimated_quantity} onChange={(event) => setForms((current) => ({ ...current, [row.id]: { ...current[row.id], actual: event.target.value } }))} />
                    </Field>
                  )}
                </div>
              </div>
              <div>
                <div className="rounded-xl bg-cream p-4"><p className="text-xs font-bold uppercase text-slate-400">Verified total</p><p className="mt-1 font-display text-3xl font-bold">{actualTotal.toFixed(2)} kg</p></div>
                <Field className="mt-3" label="Difference reason"><textarea rows="3" className={inputClass} value={forms[row.id]?.reason || ''} onChange={(event) => updateReason(row.id, event.target.value)} placeholder="Required only when total quantity changes" /></Field>
                <Button className="mt-3 w-full" onClick={() => verify(row)}><Check size={16} />Verify and notify</Button>
              </div>
            </Panel>
          );
        })}
      </div>
    </>
  );
}
