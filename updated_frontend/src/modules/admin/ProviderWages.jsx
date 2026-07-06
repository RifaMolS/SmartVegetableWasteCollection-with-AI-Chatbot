import { useCallback } from 'react';
import { CircleDollarSign, Trash2 } from 'lucide-react';
import { providerPaymentsApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Notice, PageHeader, Panel } from '../../shared/ui';

const percentage = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '-';
  return `${(number <= 1 ? number * 100 : number).toFixed(2)}%`;
};

export default function ProviderWages() {
  const loader = useCallback(() => providerPaymentsApi.list(), []);
  const { data: rows = [], loading, error, reload } = useApiResource(loader);
  const pay = async (row) => { try { await providerPaymentsApi.markPaid(row.id); reload(); } catch (requestError) { window.alert(apiErrorMessage(requestError)); } };
  const remove = async (row) => { if (!window.confirm(`Delete payment #${row.id}?`)) return; try { await providerPaymentsApi.delete(row.id); reload(); } catch (requestError) { window.alert(apiErrorMessage(requestError)); } };
  return (
    <>
      <PageHeader eyebrow="Admin finance" title="Provider wage payments" description="First distribute a wage pool from a completed paid order under Orders & delivery. Then mark the generated provider payments paid here." />
      {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}
      <Panel className="overflow-x-auto">
        {loading ? <p className="p-5">Loading payments...</p> : rows.length ? <table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-cream"><tr><th className="p-4">ID</th><th>Provider</th><th>Order</th><th>Contribution</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t"><td className="p-4">#{row.id}</td><td>{row.provider_details?.name || `Provider #${row.provider}`}</td><td>{row.order ? `#${row.order}` : '-'}</td><td>{percentage(row.contribution_percentage)}</td><td className="font-bold">Rs {row.amount}</td><td><Badge tone={row.status === 'paid' ? 'success' : 'warning'}>{row.status}</Badge></td><td><div className="flex gap-2"><Button disabled={row.status === 'paid'} onClick={() => pay(row)}><CircleDollarSign size={15} />Pay</Button><Button variant="danger" onClick={() => remove(row)}><Trash2 size={15} /></Button></div></td></tr>)}</tbody></table> : <EmptyState title="No provider payments yet" description="Complete a contribution-linked fertilizer order, distribute its wage pool under Orders & delivery, then return here." />}
      </Panel>
    </>
  );
}
