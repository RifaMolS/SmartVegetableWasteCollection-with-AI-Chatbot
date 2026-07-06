import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, CircleDollarSign, Download, Info, Truck, XCircle } from 'lucide-react';
import { fertilizerBatchesApi, ordersApi, providerPaymentsApi, usersApi } from '../api/api';
import useApiResource, { apiErrorMessage } from './useApiResource';
import { Badge, Button, EmptyState, Field, Notice, PageHeader, Panel, Timeline, cn, inputClass } from './ui';
import { downloadBuyerBill } from './pdfUtils';

const steps = ['Order placed', 'Driver assigned', 'Out for delivery', 'Delivered'];
const stepIndex = { pending: 0, assigned: 1, out_for_delivery: 2, delivered: 3, cancelled: 0 };

export default function OrderTracking({ buyer = false }) {
  const session = JSON.parse(localStorage.getItem('veggieloop_session') || 'null');
  const user = session?.user || session || {};
  const role = String(user.role || '').toLowerCase();
  const subRole = String(user.sub_role || '').toLowerCase();
  const admin = role === 'admin';
  const loader = useCallback(() => ordersApi.list(), []);
  const { data = [], loading, error, reload } = useApiResource(loader);
  const orders = useMemo(() => buyer ? data.filter((row) => String(row.buyer) === String(user.id)) : data, [buyer, data, user.id]);
  const [selectedId, setSelectedId] = useState(null);
  const [events, setEvents] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [driverId, setDriverId] = useState('');
  const [wagePool, setWagePool] = useState('');
  const [batches, setBatches] = useState([]);
  const [payments, setPayments] = useState([]);
  const [actionError, setActionError] = useState('');
  const selected = orders.find((order) => order.id === selectedId) || orders[0] || null;

  useEffect(() => {
    if (admin) Promise.all([usersApi.list(), fertilizerBatchesApi.list(), providerPaymentsApi.list()])
      .then(([usersResponse, batchResponse, paymentResponse]) => {
        setDrivers((usersResponse.data?.results || usersResponse.data || []).filter((account) => String(account.sub_role).toLowerCase() === 'driver' && account.is_active && account.is_available !== false));
        setBatches(batchResponse.data?.results || batchResponse.data || []);
        setPayments(paymentResponse.data?.results || paymentResponse.data || []);
      }).catch((requestError) => setActionError(apiErrorMessage(requestError)));
  }, [admin]);

  useEffect(() => {
    if (!selected) {
      setEvents([]);
      return;
    }
    setSelectedId(selected.id);
    setDriverId(selected.delivery_driver || '');
    ordersApi.deliveryEvents(selected.id).then((response) => setEvents(response.data?.results || response.data || [])).catch((requestError) => setActionError(apiErrorMessage(requestError)));
  }, [selected]);

  const act = async (action) => {
    setActionError('');
    try {
      await action();
      reload();
      if (selected) {
        const response = await ordersApi.deliveryEvents(selected.id);
        setEvents(response.data?.results || response.data || []);
      }
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    }
  };

  const assign = () => {
    if (!driverId) {
      setActionError('Select an available driver.');
      return;
    }
    act(() => ordersApi.assignDriver(selected.id, { delivery_driver: Number(driverId) }));
  };
  const distribute = () => {
    if (untraceablePreviousPayments.length) {
      setActionError('Wage distribution is blocked because this fertilizer already has payments without batch-allocation records. The backend must allocate sold quantity to production batches before another wage distribution.');
      return;
    }
    if (!eligibleContributions.length) {
      setActionError('This fertilizer has no provider contribution records. The backend must create contributions during pickup conversion before wages can be distributed.');
      return;
    }
    if (Number(wagePool) <= 0) {
      setActionError('Enter a valid provider wage pool.');
      return;
    }
    if (Number(wagePool) > Number(selected.total_price)) {
      setActionError(`The provider wage pool cannot be greater than this order's value of Rs ${selected.total_price}.`);
      return;
    }
    act(async () => {
      await ordersApi.distributeWages(selected.id, { distributable_pool: Number(wagePool) });
      const paymentResponse = await providerPaymentsApi.list();
      setPayments(paymentResponse.data?.results || paymentResponse.data || []);
    });
  };
  const confirm = () => act(() => ordersApi.confirmDelivery(selected.id));
  const cancel = () => { if (window.confirm(`Cancel order #${selected.id}?`)) act(() => ordersApi.cancel(selected.id, {})); };
  const advance = () => act(() => ordersApi.deliveryStatus(selected.id, { delivery_status: selected.delivery_status === 'assigned' ? 'out_for_delivery' : 'delivered' }));
  const eligibleBatches = selected ? batches.filter((batch) => String(batch.fertilizer_stock) === String(selected.fertilizer) && batch.status === 'completed') : [];
  const eligibleContributions = eligibleBatches.flatMap((batch) => batch.contributions || []);
  const existingPayments = selected ? payments.filter((payment) => String(payment.order) === String(selected.id)) : [];
  const missingContributionBatches = eligibleBatches.filter((batch) => !(batch.contributions || []).length);
  const untraceablePreviousPayments = selected ? payments.filter((payment) => {
    if (String(payment.order) === String(selected.id)) return false;
    const paymentOrder = orders.find((order) => String(order.id) === String(payment.order));
    return String(paymentOrder?.fertilizer) === String(selected.fertilizer)
      && !payment.batch_contribution
      && !payment.stock_allocation;
  }) : [];

  return (
    <>
      <PageHeader eyebrow={buyer ? 'Buyer tracking' : 'Orders and delivery'} title={buyer ? 'My fertilizer orders' : 'Buyer orders and delivery'} description="Live order, payment, assignment, and timestamped delivery history from Django." />
      {(error || actionError) && <div className="mb-4"><Notice tone="warning">{error || actionError}</Notice></div>}
      {loading ? <Panel className="p-5">Loading orders...</Panel> : orders.length ? (
        <div className="grid gap-5 xl:grid-cols-[330px_1fr]">
          <div className="grid gap-3">{orders.map((order) => (
            <button key={order.id} onClick={() => setSelectedId(order.id)} className={cn('overflow-hidden rounded-xl border bg-white text-left transition hover:-translate-y-1 hover:shadow-panel', selected?.id === order.id ? 'border-leaf' : 'border-ink/10')}>
              <img src={order.fertilizer_details?.image || '/images/fertilizer-marketplace.png'} alt="" className="h-24 w-full object-cover" />
              <div className="p-4"><div className="flex justify-between gap-2"><b>Order #{order.id}</b><Badge tone={order.delivery_status === 'delivered' ? 'success' : 'warning'}>{order.delivery_status || order.status}</Badge></div><p className="mt-2 text-sm">{order.fertilizer_details?.name || `Fertilizer #${order.fertilizer}`}</p><p className="text-xs text-slate-400">{order.quantity} kg - Rs {order.total_price}</p></div>
            </button>
          ))}</div>
          {selected && <Panel className="overflow-hidden">
            <div className="h-40 bg-cover bg-center" style={{ backgroundImage: `linear-gradient(90deg,rgba(12,36,24,.75),rgba(12,36,24,.05)),url('${selected.fertilizer_details?.image || '/images/fertilizer-marketplace.png'}')` }} />
            <div className="p-5">
              <div className="flex flex-wrap justify-between gap-3 border-b pb-5">
                <div><p className="font-display text-xl font-bold">Order #{selected.id}</p><p className="text-sm text-slate-500">Buyer: {selected.buyer_details?.name || `#${selected.buyer}`} - Driver: {selected.delivery_driver_details?.name || selected.delivery_driver || 'Not assigned'}</p><p className="mt-1 text-xs text-slate-400">Payment: {selected.payment_method || 'COD'} - {selected.payment_status || 'pending'}</p></div>
                <div className="flex flex-wrap gap-2">
                  {buyer && selected.delivery_status === 'delivered' && selected.status !== 'completed' && <Button onClick={confirm}><CheckCircle2 size={16} />Confirm delivery</Button>}
                  {buyer && ['pending', 'confirmed'].includes(selected.status) && <Button variant="danger" onClick={cancel}><XCircle size={15} />Cancel</Button>}
                  {subRole === 'driver' && ['assigned', 'out_for_delivery'].includes(selected.delivery_status) && <Button onClick={advance}><Truck size={16} />{selected.delivery_status === 'assigned' ? 'Start delivery' : 'Mark delivered'}</Button>}
                  {buyer && <Button variant="secondary" onClick={() => downloadBuyerBill(selected)} title="Download invoice as PDF"><Download size={14} />Invoice</Button>}
                </div>
              </div>
              {admin && <div className="mt-5 grid gap-3 rounded-xl bg-cream p-4 md:grid-cols-[1fr_auto] md:items-end"><Field label="Assign available delivery driver"><select className={inputClass} value={driverId} onChange={(event) => setDriverId(event.target.value)}><option value="">Select driver</option>{drivers.map((driver) => <option key={driver.id} value={driver.id}>{driver.name}</option>)}</select></Field><Button onClick={assign}><Truck size={16} />Assign driver</Button></div>}
              {admin && selected.status === 'completed' && <div className="mt-4 rounded-xl border border-mint/50 bg-mint/15 p-4"><div className="mb-4 flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-forest text-mint"><CircleDollarSign size={17} /></span><div><p className="font-display font-bold">Provider wage distribution</p><p className="mt-1 text-xs leading-5 text-slate-500">A completed delivery does not automatically identify a Provider. Wages can be shared only when the sold fertilizer's production batch records which Provider supplied its verified waste. Maximum pool: Rs {selected.total_price}.</p></div></div>{existingPayments.length ? <Notice tone="success">Wages were already distributed for this order. Open Provider wages to review or mark the payments paid.</Notice> : eligibleContributions.length ? <><div className="mb-3 flex flex-wrap gap-2">{eligibleContributions.map((row) => <Badge key={`${row.batch}-${row.id}`} tone="success">{row.provider_details?.name || `Provider #${row.provider}`}: {row.verified_quantity_kg} kg</Badge>)}</div><div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end"><Field label="Provider wage pool (Rs)" hint={`Enter any amount from Rs 0.01 to Rs ${selected.total_price}.`}><input min="0.01" max={selected.total_price} step="0.01" type="number" className={inputClass} value={wagePool} onChange={(event) => setWagePool(event.target.value)} placeholder={`Example: ${(Number(selected.total_price) * 0.2).toFixed(2)}`} /></Field><Button onClick={distribute}><CircleDollarSign size={16} />Distribute to providers</Button></div></> : <div className="rounded-xl bg-amber-50 p-4 text-amber-800"><div className="flex gap-3"><AlertTriangle className="shrink-0" size={18} /><div><b>Order #{selected.id} is completed, but its fertilizer has no Provider link.</b><p className="mt-1 text-xs leading-5">The backend can see that <b>{selected.fertilizer_details?.name || `Fertilizer #${selected.fertilizer}`}</b> was sold, but its completed production {missingContributionBatches.length === 1 ? 'batch has' : 'batches have'} no contribution rows identifying the Provider.</p></div></div><div className="mt-3 flex flex-wrap gap-2">{missingContributionBatches.length ? missingContributionBatches.map((batch) => <Badge key={batch.id} tone="warning">Batch #{batch.id} · Pickup #{batch.pickup_task || 'not linked'} · no contribution</Badge>) : <Badge tone="warning">No completed contribution-linked batch found</Badge>}</div><p className="mt-3 border-t border-amber-200 pt-3 text-xs font-semibold">Required backend fix: create a Provider contribution when the pickup is converted into a batch. Changing the wage amount or delivery status cannot repair this existing data.</p></div>}</div>}
              {admin && selected.status !== 'completed' && <div className="mt-4 flex gap-3 rounded-xl bg-sky-50 p-4 text-sm text-sky-800"><Info className="shrink-0" size={18} /><p>Provider wages become available only after the Buyer confirms delivery and the order becomes completed and paid.</p></div>}
              <div className="mt-5"><Timeline steps={steps} current={stepIndex[selected.delivery_status] || 0} /></div>
              <div className="mt-6"><h3 className="font-display font-bold">Delivery history</h3><div className="mt-3 grid gap-2">{events.length ? events.map((event, index) => <div key={event.id || index} className="flex justify-between gap-4 rounded-xl bg-cream p-3 text-xs"><span className="font-bold">{event.status}</span><span className="text-slate-400">{event.created_at ? new Date(event.created_at).toLocaleString('en-IN') : 'Recent'}</span></div>) : <p className="text-sm text-slate-400">No delivery events yet.</p>}</div></div>
            </div>
          </Panel>}
        </div>
      ) : <Panel><EmptyState title="No orders found" description="Orders created through Django will appear here." /></Panel>}
    </>
  );
}
