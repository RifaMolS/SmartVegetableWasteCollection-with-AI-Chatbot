import { useCallback, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { pickupTasksApi, wasteDisputesApi, wasteVerificationsApi } from '../../api/api';
import QuantityDisputeDetails from '../../shared/QuantityDisputeDetails';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Button, EmptyState, Field, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

const rows = (response) => response.data?.results || response.data || [];

export default function Discrepancies() {
  const loader = useCallback(async () => {
    const [disputes, verifications, pickups] = await Promise.all([wasteDisputesApi.list(), wasteVerificationsApi.list(), pickupTasksApi.list()]);
    return { disputes: rows(disputes), verifications: rows(verifications), pickups: rows(pickups) };
  }, []);
  const { data = {}, loading, error, reload } = useApiResource(loader, {});
  const [resolution, setResolution] = useState({});
  const [notice, setNotice] = useState('');
  const reviewRows = useMemo(() => (data.disputes || []).map((dispute) => {
    const verification = (data.verifications || []).find((item) => String(item.id) === String(dispute.verification));
    const pickup = (data.pickups || []).find((item) => String(item.id) === String(verification?.pickup_task));
    return { dispute, verification, pickup };
  }), [data]);

  const resolve = async (dispute) => {
    const adminResolution = (resolution[dispute.id] || '').trim();
    if (!adminResolution) { setNotice('Enter an Admin resolution before resolving the dispute.'); return; }
    try { await wasteDisputesApi.resolve(dispute.id, { admin_resolution: adminResolution }); setNotice('Dispute resolved.'); reload(); }
    catch (requestError) { setNotice(apiErrorMessage(requestError)); }
  };

  return <><PageHeader eyebrow="Admin resolution" title="Quantity discrepancy reviews" description="Review the original estimate, Helper measurement, affected items, and Provider reason before resolving." />{(error || notice) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || notice}</Notice></div>}<div className="grid gap-5">{loading ? <Panel className="p-5">Loading disputes...</Panel> : reviewRows.length ? reviewRows.map(({ dispute, verification, pickup }) => <QuantityDisputeDetails key={dispute.id} dispute={dispute} verification={verification} pickup={pickup}>{dispute.status === 'disputed' && <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><Field label="Admin resolution"><textarea rows="3" className={inputClass} value={resolution[dispute.id] || ''} onChange={(event) => setResolution({ ...resolution, [dispute.id]: event.target.value })} placeholder="Record the final decision and reasoning" /></Field><Button onClick={() => resolve(dispute)}><CheckCircle2 size={16} />Resolve dispute</Button></div>}</QuantityDisputeDetails>) : <Panel><EmptyState title="No quantity disputes" description="Provider disputes will appear here with their complete verification details." /></Panel>}</div></>;
}
