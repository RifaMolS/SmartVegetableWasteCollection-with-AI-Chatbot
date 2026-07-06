import { AlertTriangle, Scale, UserRound } from 'lucide-react';
import { Badge, Panel } from './ui';

const number = (value) => Number(value) || 0;
const signed = (value, suffix = '') => `${value > 0 ? '+' : ''}${value.toFixed(2)}${suffix}`;

export default function QuantityDisputeDetails({ dispute, verification, pickup, children }) {
  if (!verification) {
    return <Panel className="p-5"><p className="font-display font-bold">Dispute #{dispute.id}</p><p className="mt-2 text-sm text-slate-500">Verification details are not available from the backend.</p>{children}</Panel>;
  }

  const estimated = number(verification.estimated_quantity);
  const actual = number(verification.actual_quantity);
  const difference = actual - estimated;
  const percentage = estimated ? (difference / estimated) * 100 : 0;
  const verificationItems = verification.items || [];
  const pickupItems = pickup?.items || [];
  const itemRows = verificationItems.map((verifiedItem) => {
    const pickupItem = pickupItems.find((item) => String(item.id) === String(verifiedItem.pickup_task_item)) || {};
    const itemEstimated = number(pickupItem.estimated_quantity);
    const itemActual = number(verifiedItem.actual_quantity);
    const price = number(pickupItem.waste_price_per_kg);
    return { ...verifiedItem, ...pickupItem, estimated: itemEstimated, actual: itemActual, difference: itemActual - itemEstimated, valueDifference: (itemActual - itemEstimated) * price };
  });
  const valueDifference = itemRows.reduce((total, item) => total + item.valueDifference, 0);

  return (
    <Panel className="overflow-hidden border-mint/60">
      <div className="bg-gradient-to-r from-[#102f21] to-[#1f6648] p-5 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-mint">Quantity review · Pickup #{verification.pickup_task}</p><h3 className="mt-1 font-display text-xl font-bold">{pickup?.waste_type || `Verification #${verification.id}`}</h3><p className="mt-2 flex items-center gap-2 text-xs text-white/60"><UserRound size={14} />Measured by {verification.helper_details?.name || `Helper #${verification.helper}`}</p></div>
          <Badge tone={dispute.status === 'accepted' || dispute.status === 'resolved' ? 'success' : dispute.status === 'disputed' ? 'danger' : 'warning'}>{String(dispute.status).replaceAll('_', ' ')}</Badge>
        </div>
      </div>

      <div className="p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-cream p-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Provider estimate</p><p className="mt-2 font-display text-2xl font-bold">{estimated.toFixed(2)} kg</p></div>
          <div className="rounded-xl bg-mint/20 p-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Helper measurement</p><p className="mt-2 font-display text-2xl font-bold">{actual.toFixed(2)} kg</p></div>
          <div className={`rounded-xl p-4 ${difference === 0 ? 'bg-slate-100' : difference > 0 ? 'bg-emerald-50' : 'bg-red-50'}`}><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total difference</p><p className={`mt-2 font-display text-2xl font-bold ${difference > 0 ? 'text-emerald-700' : difference < 0 ? 'text-red-700' : ''}`}>{signed(difference, ' kg')}</p><p className="text-xs text-slate-400">{signed(percentage, '%')} from estimate</p></div>
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900"><AlertTriangle className="mt-0.5 shrink-0" size={18} /><div><p className="text-xs font-extrabold uppercase tracking-wider">Helper's reason for the change</p><p className="mt-1 text-sm leading-6">{verification.difference_reason || 'No difference reason was supplied.'}</p></div></div>

        {itemRows.length > 0 && <div className="mt-5"><div className="mb-3 flex items-center gap-2"><Scale size={17} className="text-leaf" /><h4 className="font-display font-bold">Affected waste items</h4></div><div className="grid gap-2">{itemRows.map((item) => <div key={item.id} className="grid gap-3 rounded-xl border border-ink/[0.07] bg-white p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center"><div><p className="font-bold">{item.waste_name || `Item #${item.pickup_task_item}`}</p><p className="mt-1 text-xs text-slate-400">{item.difference_reason || 'No item-specific reason'}</p></div><div className="text-sm"><span className="text-slate-400">Estimated </span><b>{item.estimated.toFixed(2)} kg</b></div><div className="text-sm"><span className="text-slate-400">Measured </span><b>{item.actual.toFixed(2)} kg</b></div><Badge tone={item.difference === 0 ? 'neutral' : item.difference > 0 ? 'success' : 'danger'}>{signed(item.difference, ' kg')}</Badge></div>)}</div></div>}

        <div className="mt-4 rounded-xl bg-cream p-4 text-sm"><b>Estimated value impact:</b> <span className={valueDifference >= 0 ? 'text-emerald-700' : 'text-red-700'}>{signed(valueDifference, ' Rs')}</span><p className="mt-1 text-xs text-slate-400">Calculated from each affected item's current waste price. The backend remains the final source for payment values.</p></div>
        {dispute.provider_reason && <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm"><b>Provider dispute reason:</b> {dispute.provider_reason}</p>}
        {dispute.admin_resolution && <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm"><b>Admin resolution:</b> {dispute.admin_resolution}</p>}
        {children && <div className="mt-5 border-t border-ink/[0.07] pt-5">{children}</div>}
      </div>
    </Panel>
  );
}
