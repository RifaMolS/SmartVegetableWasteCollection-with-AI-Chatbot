import { useCallback, useState } from 'react';
import { CalendarDays, Check, Send, Trash2, X } from 'lucide-react';
import { leavesApi } from '../api/api';
import useApiResource, { apiErrorMessage } from './useApiResource';
import { Badge, Button, EmptyState, Field, Notice, PageHeader, Panel, inputClass } from './ui';

export default function Leaves({ manager = false }) {
  const loader = useCallback(() => leavesApi.list(), []);
  const { data: leaves = [], loading, error, reload } = useApiResource(loader);
  const [form, setForm] = useState({ start_date: '', end_date: '', reason: '' });
  const [message, setMessage] = useState('');

  const create = async (event) => {
    event.preventDefault();
    if (!form.start_date || !form.end_date || !form.reason.trim()) {
      setMessage('Enter the leave dates and reason.');
      return;
    }
    if (form.end_date < form.start_date) {
      setMessage('End date cannot be before start date.');
      return;
    }
    try {
      await leavesApi.create(form);
      setForm({ start_date: '', end_date: '', reason: '' });
      setMessage('Leave request submitted.');
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  const decide = async (leave, approved) => {
    try {
      await (approved ? leavesApi.approve(leave.id) : leavesApi.reject(leave.id));
      setMessage(`Leave request ${approved ? 'approved' : 'rejected'}.`);
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };
  const remove = async (leave) => {
    if (!window.confirm(`Delete leave request #${leave.id}?`)) return;
    try {
      await leavesApi.delete(leave.id);
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow={manager ? 'Admin workforce' : 'Worker schedule'} title={manager ? 'Worker leave requests' : 'My leave requests'} description="Leave requests and approval statuses are loaded from Django." />
      {(error || message) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || message}</Notice></div>}
      {!manager && (
        <Panel className="mb-5 p-5">
          <form onSubmit={create} className="grid gap-4 md:grid-cols-[180px_180px_1fr_auto] md:items-end">
            <Field label="Start date"><input required type="date" className={inputClass} value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} /></Field>
            <Field label="End date"><input required type="date" className={inputClass} value={form.end_date} onChange={(event) => setForm({ ...form, end_date: event.target.value })} /></Field>
            <Field label="Reason"><input required className={inputClass} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></Field>
            <Button><Send size={16} />Request leave</Button>
          </form>
        </Panel>
      )}
      <div className="grid gap-4">
        {loading ? <Panel className="p-5">Loading leave requests...</Panel> : leaves.length ? leaves.map((leave) => (
          <Panel key={leave.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2"><p className="font-display font-bold">Leave #{leave.id}</p><Badge tone={leave.status === 'approved' ? 'success' : leave.status === 'rejected' ? 'danger' : 'warning'}>{leave.status}</Badge></div>
              {leave.worker_details && <p className="mt-1 text-xs font-bold text-slate-500">{leave.worker_details.name} - {leave.worker_details.sub_role}</p>}
              <p className="mt-1 text-sm text-slate-500">{leave.start_date} to {leave.end_date}</p>
              <p className="mt-1 text-xs text-slate-400">{leave.reason}</p>
            </div>
            {manager && leave.status === 'pending' && <div className="flex gap-2"><Button onClick={() => decide(leave, true)}><Check size={15} />Approve</Button><Button variant="danger" onClick={() => decide(leave, false)}><X size={15} />Reject</Button></div>}
            {!manager && leave.status === 'pending' && <Button variant="danger" onClick={() => remove(leave)}><Trash2 size={15} />Delete request</Button>}
          </Panel>
        )) : <Panel><EmptyState icon={CalendarDays} title="No leave requests" description="Leave requests from Django will appear here." /></Panel>}
      </div>
    </>
  );
}
