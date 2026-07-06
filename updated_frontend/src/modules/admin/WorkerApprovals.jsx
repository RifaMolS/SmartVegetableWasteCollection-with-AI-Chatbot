import { useCallback } from 'react';
import { Check, CheckCircle2, RefreshCw, ShieldOff, X } from 'lucide-react';
import { usersApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Notice, PageHeader, Panel } from '../../shared/ui';

export default function WorkerApprovals() {
  const loader = useCallback(() => usersApi.list(), []);
  const { data = [], loading, error, reload } = useApiResource(loader);
  const workers = data.filter((user) => String(user.role).toLowerCase() === 'worker');
  const pendingWorkers = workers.filter((worker) => !worker.is_active);
  const activeWorkers = workers.filter((worker) => worker.is_active);

  const updateStatus = async (worker, isActive) => {
    try {
      await usersApi.update(worker.id, { is_active: isActive });
      reload();
    } catch (requestError) {
      window.alert(apiErrorMessage(requestError));
    }
  };

  const remove = async (worker) => {
    if (!window.confirm(`Reject and permanently delete ${worker.name}?`)) return;
    try {
      await usersApi.delete(worker.id);
      reload();
    } catch (requestError) {
      window.alert(apiErrorMessage(requestError));
    }
  };

  const WorkerRow = ({ worker, pending }) => (
    <Panel className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-display font-bold">{worker.name}</p>
          <Badge tone={pending ? 'warning' : 'success'}>{pending ? 'Pending approval' : 'Active'}</Badge>
          <Badge tone="info">{worker.sub_role || 'Worker'}</Badge>
        </div>
        <p className="mt-1 text-xs text-slate-400">#{worker.id} · {worker.email} · {worker.phone || 'No phone'} · {worker.address || 'No address'}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" onClick={() => remove(worker)}><X size={15} />Reject & delete</Button>
        {pending
          ? <Button onClick={() => updateStatus(worker, true)}><Check size={15} />Approve</Button>
          : <Button variant="secondary" onClick={() => updateStatus(worker, false)}><ShieldOff size={15} />Deactivate</Button>}
      </div>
    </Panel>
  );

  return (
    <>
      <PageHeader eyebrow="Admin control" title="Worker approvals" description="Review every Driver and Helper account and control whether it can login." action={<Button variant="secondary" onClick={reload}><RefreshCw size={16} />Refresh</Button>} />
      {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}
      <h2 className="mb-3 font-display text-lg font-bold">Pending approval ({pendingWorkers.length})</h2>
      <div className="mb-7 grid gap-4">
        {loading
          ? <Panel className="p-5">Loading workers...</Panel>
          : pendingWorkers.length
            ? pendingWorkers.map((worker) => <WorkerRow key={worker.id} worker={worker} pending />)
            : <Panel><EmptyState icon={CheckCircle2} title="No workers waiting" description="Workers saved as inactive will appear here." /></Panel>}
      </div>

      <h2 className="mb-3 font-display text-lg font-bold">Active workers ({activeWorkers.length})</h2>
      <div className="grid gap-4">
        {activeWorkers.length
          ? activeWorkers.map((worker) => <WorkerRow key={worker.id} worker={worker} />)
          : <Panel><EmptyState icon={CheckCircle2} title="No active workers" description="Approved workers will appear here." /></Panel>}
      </div>
    </>
  );
}
