import { useCallback } from 'react';
import { Truck } from 'lucide-react';
import { pickupTasksApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, Notice, PageHeader, Panel } from '../../shared/ui';
import { pickupItemsText, pickupLocation } from '../../shared/pickupUtils';

export default function AssignedPickups() {
  const session = JSON.parse(localStorage.getItem('veggieloop_session') || 'null');
  const userId = session?.user?.id || session?.id;
  const loader = useCallback(() => pickupTasksApi.list(), []);
  const { data = [], loading, error, reload } = useApiResource(loader);
  const rows = data.filter((row) => String(row.driver) === String(userId) && !['completed', 'cancelled'].includes(row.status));

  const advance = async (row) => {
    try {
      await pickupTasksApi.update(row.id, { status: 'in_progress' });
      reload();
    } catch (requestError) {
      window.alert(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Driver collection" title="Assigned pickups" description="View pickup location, waste items, and collection status." />
      {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}
      <div className="grid gap-4">
        {loading ? <Panel className="p-5">Loading pickups...</Panel> : rows.map((row) => (
          <Panel key={row.id} className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
            <div>
              <p className="font-display font-bold">Pickup #{row.id} - {row.provider_details?.name || `Provider #${row.provider}`}</p>
              <p className="mt-1 text-xs text-slate-400">{row.waste_type} - {row.estimated_quantity} kg estimated</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Items: {pickupItemsText(row)}</p>
              <p className="mt-1 text-xs text-slate-500">Location: {pickupLocation(row) || 'Not provided'}</p>
            </div>
            <div className="flex items-center gap-3">
              <Badge tone={row.status === 'completed' ? 'success' : 'warning'}>{row.status}</Badge>
              {row.status === 'assigned'
                ? <Button onClick={() => advance(row)}><Truck size={16} />Mark collected</Button>
                : <Button disabled variant="secondary">Awaiting helper verification</Button>}
            </div>
          </Panel>
        ))}
      </div>
    </>
  );
}
