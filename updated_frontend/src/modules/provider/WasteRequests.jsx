import { useCallback } from 'react';
import { CheckCircle2, Trash2 } from 'lucide-react';
import { pickupTasksApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, Notice, PageHeader, Panel } from '../../shared/ui';
import { pickupItemsText, pickupLocation } from '../../shared/pickupUtils';

export default function WasteRequests() {
  const session = JSON.parse(localStorage.getItem('veggieloop_session') || 'null');
  const userId = session?.user?.id || session?.id;
  const loader = useCallback(() => pickupTasksApi.list(), []);
  const { data = [], loading, error, reload } = useApiResource(loader);
  const rows = data.filter((row) => !userId || String(row.provider) === String(userId));

  const remove = async (row) => {
    if (!window.confirm(`Delete pickup #${row.id}?`)) return;
    try {
      await pickupTasksApi.delete(row.id);
      reload();
    } catch (requestError) {
      window.alert(apiErrorMessage(requestError));
    }
  };

  const confirm = async (row) => {
    try {
      await pickupTasksApi.confirm(row.id);
      reload();
    } catch (requestError) {
      window.alert(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Traceable requests" title="My waste requests" description="Each request is one pickup location with one or more vegetable waste items inside it." />
      {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}
      <div className="grid gap-4">
        {loading ? <Panel className="p-5">Loading requests...</Panel> : rows.map((row) => (
          <Panel key={row.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-display font-bold">Pickup #{row.id} - {row.waste_type}</p>
              <p className="mt-1 text-sm text-slate-500">{row.estimated_quantity} kg estimated - {row.actual_quantity_collected ?? 'Not yet'} kg verified</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Items: {pickupItemsText(row)}</p>
              <p className="mt-1 text-xs text-slate-400">Location: {pickupLocation(row) || 'Not provided'}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={row.status === 'completed' ? 'success' : 'warning'}>{row.status}</Badge>
              {row.status === 'assigned' && !row.provider_confirmed && <Button onClick={() => confirm(row)}><CheckCircle2 size={15} />Confirm workers</Button>}
              {['pending', 'cancelled'].includes(row.status) && <Button variant="danger" onClick={() => remove(row)}><Trash2 size={15} />Delete</Button>}
            </div>
          </Panel>
        ))}
      </div>
    </>
  );
}
