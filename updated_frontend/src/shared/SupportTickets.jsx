import { useCallback, useState } from 'react';
import { LifeBuoy, RefreshCw, Send, Trash2 } from 'lucide-react';
import { supportTicketsApi } from '../api/api';
import useApiResource, { apiErrorMessage } from './useApiResource';
import { Badge, Button, EmptyState, Field, Notice, PageHeader, Panel, inputClass } from './ui';

const tone = (status = '') => {
  const value = String(status).toLowerCase();
  if (value.includes('resolved') || value.includes('closed')) return 'success';
  if (value.includes('pending') || value.includes('open')) return 'warning';
  return 'info';
};

export default function SupportTickets({ manager = false }) {
  const loader = useCallback(() => supportTicketsApi.list(), []);
  const { data: tickets = [], loading, error, reload } = useApiResource(loader);
  const [form, setForm] = useState({ subject: '', message: '' });
  const [response, setResponse] = useState({});
  const [notice, setNotice] = useState('');

  const create = async (event) => {
    event.preventDefault();
    setNotice('');
    if (!form.subject.trim() || !form.message.trim()) {
      setNotice('Enter a subject and message.');
      return;
    }
    try {
      await supportTicketsApi.create(form);
      setForm({ subject: '', message: '' });
      setNotice('Support ticket submitted.');
      reload();
    } catch (requestError) {
      setNotice(apiErrorMessage(requestError));
    }
  };

  const resolve = async (ticket) => {
    const adminResponse = (response[ticket.id] || ticket.admin_response || '').trim();
    if (!adminResponse) {
      setNotice('Enter a response before resolving the ticket.');
      return;
    }
    try {
      await supportTicketsApi.update(ticket.id, { admin_response: adminResponse, status: 'resolved' });
      setNotice('Ticket updated.');
      reload();
    } catch (requestError) {
      setNotice(apiErrorMessage(requestError));
    }
  };

  const remove = async (ticket) => {
    if (!window.confirm(`Delete ticket #${ticket.id}?`)) return;
    try {
      await supportTicketsApi.delete(ticket.id);
      reload();
    } catch (requestError) {
      setNotice(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Support" title="Support tickets" description={manager ? 'Review and resolve support requests from users.' : 'Submit questions or issues and track support responses.'} action={<Button variant="secondary" onClick={reload}><RefreshCw size={16} />Refresh</Button>} />
      {(error || notice) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || notice}</Notice></div>}
      {!manager && (
        <Panel className="mb-5 max-w-3xl p-5">
          <form onSubmit={create} className="grid gap-4">
            <Field label="Subject"><input className={inputClass} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /></Field>
            <Field label="Message"><textarea rows="3" className={inputClass} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} /></Field>
            <Button className="w-fit"><Send size={16} />Submit ticket</Button>
          </form>
        </Panel>
      )}
      <div className="grid gap-4">
        {loading ? <Panel className="p-5">Loading tickets...</Panel> : tickets.length ? tickets.map((ticket) => (
          <Panel key={ticket.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display font-bold">#{ticket.id} · {ticket.subject}</p>
                <p className="mt-1 text-sm text-slate-500">{ticket.message}</p>
                {ticket.user_details && <p className="mt-1 text-xs text-slate-400">{ticket.user_details.name} · {ticket.user_details.email}</p>}
              </div>
              <Badge tone={tone(ticket.status)}>{ticket.status || 'open'}</Badge>
            </div>
            {ticket.admin_response && <p className="mt-4 rounded-lg bg-cream p-3 text-sm"><b>Response:</b> {ticket.admin_response}</p>}
            {manager && (
              <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-end">
                <Field label="Response"><input className={inputClass} value={response[ticket.id] || ''} onChange={(event) => setResponse({ ...response, [ticket.id]: event.target.value })} placeholder={ticket.admin_response || 'Type response'} /></Field>
                <Button onClick={() => resolve(ticket)}>Resolve</Button>
                <Button variant="danger" onClick={() => remove(ticket)}><Trash2 size={15} />Delete</Button>
              </div>
            )}
          </Panel>
        )) : <Panel><EmptyState icon={LifeBuoy} title="No support tickets" description="Tickets submitted through the system will appear here." /></Panel>}
      </div>
    </>
  );
}
