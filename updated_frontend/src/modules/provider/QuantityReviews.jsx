import { useCallback, useMemo, useState } from 'react';
import { Check, MessageSquareWarning } from 'lucide-react';
import { pickupTasksApi, wasteDisputesApi, wasteVerificationsApi } from '../../api/api';
import QuantityDisputeDetails from '../../shared/QuantityDisputeDetails';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Button, EmptyState, Field, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

const rows = (response) => response.data?.results || response.data || [];

export default function QuantityReviews() {
  const loader = useCallback(async () => {
    const [disputes, verifications, pickups] = await Promise.all([wasteDisputesApi.list(), wasteVerificationsApi.list(), pickupTasksApi.list()]);
    return { disputes: rows(disputes), verifications: rows(verifications), pickups: rows(pickups) };
  }, []);
  const { data = {}, loading, error, reload } = useApiResource(loader, {});
  const [reason, setReason] = useState({});
  const [message, setMessage] = useState('');
  const reviewRows = useMemo(() => (data.disputes || []).map((dispute) => {
    const verification = (data.verifications || []).find((item) => String(item.id) === String(dispute.verification));
    const pickup = (data.pickups || []).find((item) => String(item.id) === String(verification?.pickup_task));
    return { dispute, verification, pickup };
  }), [data]);

  const respond = async (row, decision) => {
    setMessage('');
    try {
      await wasteDisputesApi.providerResponse(row.id, { decision, provider_reason: reason[row.id] || '' });
      setMessage(decision === 'accept' ? 'Helper quantity accepted.' : 'Quantity dispute submitted to Admin.');
      reload();
    } catch (requestError) { setMessage(apiErrorMessage(requestError)); }
  };

  return <><PageHeader eyebrow="Quantity review" title="Review helper quantity changes" description="Compare your submitted quantities with the Helper's measured quantities before accepting or disputing." />{(error || message) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || message}</Notice></div>}<div className="grid gap-5">{loading ? <Panel className="p-5">Loading quantity reviews...</Panel> : reviewRows.length ? reviewRows.map(({ dispute, verification, pickup }) => <QuantityDisputeDetails key={dispute.id} dispute={dispute} verification={verification} pickup={pickup}>{dispute.status === 'awaiting_provider' && <><Field label="Why do you disagree? Required only when disputing"><textarea rows="3" className={inputClass} value={reason[dispute.id] || ''} onChange={(event) => setReason({ ...reason, [dispute.id]: event.target.value })} placeholder="Explain which measurement is incorrect and why" /></Field><div className="mt-3 flex flex-wrap gap-2"><Button onClick={() => respond(dispute, 'accept')}><Check size={16} />Accept helper measurement</Button><Button variant="danger" disabled={!reason[dispute.id]?.trim()} onClick={() => respond(dispute, 'dispute')}><MessageSquareWarning size={16} />Dispute and send to Admin</Button></div></>}</QuantityDisputeDetails>) : <Panel><EmptyState title="No quantity changes to review" description="Helper verification differences will appear here with full quantity details." /></Panel>}</div></>;
}
