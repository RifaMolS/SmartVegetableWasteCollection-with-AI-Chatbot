import { useCallback } from 'react';
import { wasteVerificationsApi } from '../../api/api';
import useApiResource from '../../shared/useApiResource';
import { Badge, Notice, PageHeader, Panel } from '../../shared/ui';

export default function VerificationHistory() {
  const loader = useCallback(() => wasteVerificationsApi.list(), []);
  const { data = [], loading, error } = useApiResource(loader);
  const rows = data;

  return (
    <>
      <PageHeader eyebrow="Helper records" title="Verification history" description="Live measured quantities retained by Django." />
      {error && <Notice tone="warning">{error}</Notice>}
      <Panel className="overflow-x-auto">
        {loading ? <p className="p-5">Loading...</p> : (
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-cream">
              <tr>
                <th className="p-4">Pickup</th>
                <th>Verified items</th>
                <th>Difference reason</th>
                <th>Estimated</th>
                <th>Verified</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-4">#{row.pickup_task}</td>
                  <td className="max-w-[280px] pr-4 text-xs text-slate-500">{row.items?.map(item=>`${item.actual_quantity} kg`).join(', ') || 'Overall verification'}</td>
                  <td className="max-w-[220px] pr-4 text-xs text-slate-500">{row.difference_reason || 'No difference reason'}</td>
                  <td>{row.estimated_quantity} kg</td>
                  <td>{row.actual_quantity} kg</td>
                  <td>
                    <Badge tone={Number(row.estimated_quantity) === Number(row.actual_quantity) ? 'success' : 'warning'}>
                      {Number(row.estimated_quantity) === Number(row.actual_quantity) ? 'Matched' : 'Difference notified'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}
