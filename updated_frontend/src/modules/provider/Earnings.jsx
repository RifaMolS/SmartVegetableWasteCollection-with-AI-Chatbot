import { useCallback } from 'react';
import { Download } from 'lucide-react';
import { providerPaymentsApi } from '../../api/api';
import useApiResource from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Notice, PageHeader, Panel } from '../../shared/ui';
import { downloadProviderBill } from '../../shared/pdfUtils';

export default function Earnings() {
  const session = JSON.parse(localStorage.getItem('veggieloop_session') || 'null');
  const userId = session?.user?.id || session?.id;
  const loader = useCallback(() => providerPaymentsApi.list(), []);
  const { data = [], loading, error } = useApiResource(loader);
  const rows = data.filter((row) => !userId || String(row.provider) === String(userId));

  return (
    <>
      <PageHeader
        eyebrow="Provider finance"
        title="Earnings and wages"
        description="Payments appear after Admin distributes a completed fertilizer order's wage pool and marks it paid. Download your bill as PDF."
      />
      {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}
      <Panel className="overflow-x-auto">
        {loading ? (
          <p className="p-5">Loading payments...</p>
        ) : rows.length ? (
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-cream">
              <tr>
                <th className="p-4">Payment ID</th>
                <th>Order</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Paid date</th>
                <th>Bill</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-4">#{row.id}</td>
                  <td>{row.order ? `#${row.order}` : '-'}</td>
                  <td className="font-bold">Rs {row.amount}</td>
                  <td><Badge tone={row.status === 'paid' ? 'success' : 'warning'}>{row.status}</Badge></td>
                  <td>{row.notes || '-'}</td>
                  <td>{row.paid_at ? new Date(row.paid_at).toLocaleString('en-IN') : '-'}</td>
                  <td>
                    <Button
                      variant="secondary"
                      onClick={() => downloadProviderBill(row)}
                      title="Download bill as PDF"
                    >
                      <Download size={14} />
                      Bill
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState
            title="No earnings yet"
            description="Your contribution-linked fertilizer must be sold and its provider wage pool distributed before a payment appears."
          />
        )}
      </Panel>
    </>
  );
}
