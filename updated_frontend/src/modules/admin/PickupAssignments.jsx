import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Truck } from 'lucide-react';
import { pickupTasksApi, usersApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Field, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';
import { pickupItemsText, pickupLocation } from '../../shared/pickupUtils';

export default function PickupAssignments() {
  const loader = useCallback(() => pickupTasksApi.list(), []);
  const { data: tasks = [], loading, error, reload } = useApiResource(loader);
  const [users, setUsers] = useState([]);
  const [forms, setForms] = useState({});
  const [message, setMessage] = useState('');

  useEffect(() => {
    usersApi.list().then((response) => setUsers(response.data?.results || response.data || []));
  }, []);

  const drivers = users.filter((user) => String(user.sub_role).toLowerCase() === 'driver' && user.is_active && user.is_available !== false);
  const helpers = users.filter((user) => String(user.sub_role).toLowerCase() === 'helper' && user.is_active && user.is_available !== false);
  const pendingTasks = tasks.filter((task) => task.status === 'pending');
  const assignedTasks = tasks.filter((task) => ['assigned', 'in_progress'].includes(task.status));

  const set = (id, key, value) => setForms((current) => ({ ...current, [id]: { ...current[id], [key]: value } }));

  const assign = async (task) => {
    const form = forms[task.id] || {};
    if (!form.driver || !form.helper) {
      window.alert('Select both a driver and helper.');
      return;
    }
    try {
      await pickupTasksApi.update(task.id, {
        driver: Number(form.driver),
        helper: Number(form.helper),
        status: 'assigned',
      });
      setForms((current) => {
        const next = { ...current };
        delete next[task.id];
        return next;
      });
      setMessage(`Pickup #${task.id} assigned successfully.`);
      reload();
    } catch (requestError) {
      window.alert(apiErrorMessage(requestError));
    }
  };

  const userName = (id, fallback) => users.find((user) => String(user.id) === String(id))?.name || fallback || 'Not assigned';

  return (
    <>
      <PageHeader eyebrow="Admin logistics" title="Pickup assignments" description="Assign pending pickup tasks to one active Driver and one active Helper." action={<Button variant="secondary" onClick={reload}><RefreshCw size={16} />Refresh</Button>} />
      {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}
      {message && <div className="mb-4"><Notice tone="success">{message}</Notice></div>}

      <h2 className="mb-3 font-display text-lg font-bold">Pending pickups ({pendingTasks.length})</h2>
      <div className="mb-7 grid gap-4">
        {loading ? <Panel className="p-5">Loading pickup tasks...</Panel> : pendingTasks.length ? pendingTasks.map((task) => (
          <Panel key={task.id} className="grid gap-4 p-5 lg:grid-cols-[1fr_210px_210px_auto] lg:items-end">
            <div>
              <p className="font-display font-bold">Pickup #{task.id} - {task.waste_type}</p>
              <p className="text-xs text-slate-400">{task.estimated_quantity} kg - {task.provider_details?.name || `Provider #${task.provider}`}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Items: {pickupItemsText(task)}</p>
              <p className="mt-1 text-xs text-slate-500">Location: {pickupLocation(task) || 'Not provided'}</p>
            </div>
            <Field label="Driver">
              <select className={inputClass} value={forms[task.id]?.driver || ''} onChange={(event) => set(task.id, 'driver', event.target.value)}>
                <option value="">Select driver</option>
                {drivers.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
              </select>
            </Field>
            <Field label="Helper">
              <select className={inputClass} value={forms[task.id]?.helper || ''} onChange={(event) => set(task.id, 'helper', event.target.value)}>
                <option value="">Select helper</option>
                {helpers.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
              </select>
            </Field>
            <Button onClick={() => assign(task)}><Truck size={16} />Assign</Button>
          </Panel>
        )) : <Panel><EmptyState icon={CheckCircle2} title="No pending pickups" description="New provider pickup requests will appear here for assignment." /></Panel>}
      </div>

      <h2 className="mb-3 font-display text-lg font-bold">Assigned pickups ({assignedTasks.length})</h2>
      <div className="grid gap-4">
        {assignedTasks.length ? assignedTasks.map((task) => (
          <Panel key={task.id} className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display font-bold">Pickup #{task.id} - {task.waste_type}</p>
                <Badge tone={task.status === 'in_progress' ? 'info' : 'success'}>{task.status}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-400">{task.estimated_quantity} kg - {task.provider_details?.name || `Provider #${task.provider}`}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Items: {pickupItemsText(task)}</p>
              <p className="mt-1 text-xs text-slate-500">Location: {pickupLocation(task) || 'Not provided'}</p>
            </div>
            <div className="grid gap-1 text-sm font-semibold text-slate-600 sm:text-right">
              <span>Driver: {task.driver_details?.name || userName(task.driver)}</span>
              <span>Helper: {task.helper_details?.name || userName(task.helper)}</span>
            </div>
          </Panel>
        )) : <Panel><EmptyState icon={Truck} title="No assigned pickups" description="Assigned pickups will move here after Admin assigns workers." /></Panel>}
      </div>
    </>
  );
}
