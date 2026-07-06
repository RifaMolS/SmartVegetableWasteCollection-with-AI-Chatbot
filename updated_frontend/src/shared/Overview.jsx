import { useCallback } from 'react';
import { Boxes, ClipboardCheck, CreditCard, PackageCheck, Scale, ShoppingBag, Sparkles, Sprout, Truck, Users } from 'lucide-react';
import { fertilizerBatchesApi, fertilizerStockApi, ordersApi, pickupTasksApi, providerPaymentsApi, reportsApi, usersApi } from '../api/api';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { ROLE_LABELS } from '../data/appData';
import useApiResource from './useApiResource';
import { Badge, Button, EmptyState, Notice, PageHeader, Panel, StatCard } from './ui';
import { statusTone } from './status';

const roleDescriptions = {
  ADMIN: 'Monitor the entire circular workflow and resolve exceptions.',
  PROVIDER: 'Submit vegetable waste and follow verification, conversion, and wages.',
  DRIVER: 'Complete assigned pickups and fertilizer deliveries.',
  HELPER: 'Weigh delivered waste and maintain trusted quantity records.',
  FERTILIZER: 'Convert verified waste into traceable fertilizer batches.',
  BUYER: 'Purchase fertilizer and follow every delivery milestone.',
};

const nextActions = { ADMIN: 'assignments', PROVIDER: 'add-waste', DRIVER: 'pickups', HELPER: 'verification', FERTILIZER: 'production', BUYER: 'marketplace' };
const rows = (response) => response.data?.results || response.data || [];
const sum = (items, key) => items.reduce((total, item) => total + (Number(item[key]) || 0), 0);

async function loadOverview(role) {
  if (role === 'ADMIN') {
    const [report, users, pickups, orders] = await Promise.all([reportsApi.admin(), usersApi.list(), pickupTasksApi.list(), ordersApi.list()]);
    return { report: report.data || {}, users: rows(users), pickups: rows(pickups), orders: rows(orders) };
  }
  if (role === 'PROVIDER') {
    const [pickups, payments] = await Promise.all([pickupTasksApi.list(), providerPaymentsApi.list()]);
    return { pickups: rows(pickups), payments: rows(payments) };
  }
  if (role === 'DRIVER') {
    const [pickups, orders] = await Promise.all([pickupTasksApi.list(), ordersApi.list()]);
    return { pickups: rows(pickups), orders: rows(orders) };
  }
  if (role === 'HELPER') return { pickups: rows(await pickupTasksApi.list()) };
  if (role === 'FERTILIZER') {
    const [pickups, batches, stock, orders] = await Promise.all([pickupTasksApi.list(), fertilizerBatchesApi.list(), fertilizerStockApi.list(), ordersApi.list()]);
    return { pickups: rows(pickups), batches: rows(batches), stock: rows(stock), orders: rows(orders) };
  }
  const [stock, orders] = await Promise.all([fertilizerStockApi.list(), ordersApi.list()]);
  return { stock: rows(stock), orders: rows(orders) };
}

function buildStats(role, data) {
  const pickups = data.pickups || [];
  const orders = data.orders || [];
  if (role === 'ADMIN') return [
    ['Users', data.users?.length || 0, `${data.users?.filter((item) => item.role === 'worker' && !item.is_active).length || 0} workers pending`, Users],
    ['Pickup requests', pickups.length, `${pickups.filter((item) => item.status === 'pending').length} awaiting assignment`, Truck],
    ['Completed pickups', pickups.filter((item) => item.status === 'completed').length, `${sum(pickups, 'actual_quantity_collected').toFixed(1)} kg verified`, ClipboardCheck],
    ['Buyer orders', orders.length, `${orders.filter((item) => item.status === 'completed').length} completed`, ShoppingBag],
  ];
  if (role === 'PROVIDER') return [
    ['Waste requests', pickups.length, `${pickups.filter((item) => item.status === 'pending').length} pending`, Truck],
    ['Estimated waste', `${sum(pickups, 'estimated_quantity').toFixed(1)} kg`, 'Across submitted requests', Boxes],
    ['Verified waste', `${sum(pickups, 'actual_quantity_collected').toFixed(1)} kg`, `${pickups.filter((item) => item.status === 'completed').length} completed`, ClipboardCheck],
    ['Payments', `Rs ${sum(data.payments || [], 'amount').toFixed(2)}`, `${data.payments?.filter((item) => item.status === 'paid').length || 0} paid`, CreditCard],
  ];
  if (role === 'DRIVER') return [
    ['Assigned pickups', pickups.length, `${pickups.filter((item) => item.status === 'assigned').length} ready`, Truck],
    ['Collections in progress', pickups.filter((item) => item.status === 'in_progress').length, 'Awaiting helper verification', ClipboardCheck],
    ['Deliveries', orders.length, `${orders.filter((item) => item.delivery_status === 'out_for_delivery').length} out for delivery`, PackageCheck],
    ['Delivered', orders.filter((item) => item.delivery_status === 'delivered').length, 'Live order records', ShoppingBag],
  ];
  if (role === 'HELPER') return [
    ['Awaiting verification', pickups.filter((item) => ['assigned', 'in_progress'].includes(item.status)).length, 'Assigned pickup records', Scale],
    ['Verified pickups', pickups.filter((item) => item.actual_quantity_collected != null).length, `${sum(pickups, 'actual_quantity_collected').toFixed(1)} kg measured`, ClipboardCheck],
    ['Quantity differences', pickups.filter((item) => item.actual_quantity_collected != null && Number(item.actual_quantity_collected) !== Number(item.estimated_quantity)).length, 'Live measured discrepancies', Scale],
    ['Completed', pickups.filter((item) => item.status === 'completed').length, 'Ready for conversion', Boxes],
  ];
  if (role === 'FERTILIZER') return [
    ['Verified pickups', pickups.filter((item) => item.status === 'completed').length, `${sum(pickups, 'actual_quantity_collected').toFixed(1)} kg available`, Boxes],
    ['Production batches', data.batches?.length || 0, `${sum(data.batches || [], 'fertilizer_produced_kg').toFixed(1)} kg produced`, Sprout],
    ['Available stock', `${sum(data.stock || [], 'quantity_kg').toFixed(1)} kg`, `${data.stock?.length || 0} products`, Sprout],
    ['Buyer orders', orders.length, `${orders.filter((item) => item.payment_method === 'cash_on_delivery').length} COD`, ShoppingBag],
  ];
  return [
    ['Fertilizers', data.stock?.length || 0, `${sum(data.stock || [], 'quantity_kg').toFixed(1)} kg available`, Sprout],
    ['Orders placed', orders.length, `${orders.filter((item) => !['completed', 'cancelled'].includes(item.status)).length} active`, ShoppingBag],
    ['Delivered', orders.filter((item) => item.delivery_status === 'delivered').length, 'Confirmed deliveries', PackageCheck],
    ['Total ordered', `${sum(orders, 'quantity').toFixed(1)} kg`, `Rs ${sum(orders, 'total_price').toFixed(2)} value`, CreditCard],
  ];
}

export { roleDescriptions };

export default function Overview({ role, setActive }) {
  const loader = useCallback(() => loadOverview(role), [role]);
  const { data = {}, loading, error, reload } = useApiResource(loader, {});
  const stats = buildStats(role, data);
  const activity = [...(data.pickups || []), ...(data.orders || [])].sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at)).slice(0, 5);
  const statusRows = [...(data.pickups || []), ...(data.orders || [])].reduce((result, item) => {
    const name = item.delivery_status || item.status || 'unknown';
    result[name] = (result[name] || 0) + 1;
    return result;
  }, {});
  const chartData = Object.entries(statusRows).map(([name, value]) => ({ name: name.replaceAll('_', ' '), value }));
  const trendData = activity.slice().reverse().map((item, index) => ({ name: `#${item.id}`, value: Number(item.quantity || item.actual_quantity_collected || item.estimated_quantity || index + 1) }));
  const colors = ['#164c36', '#2f8f63', '#9fe3bd', '#f4bf4f', '#ef766b', '#6ca8d9'];
  return (
    <>
      <PageHeader eyebrow="Live workspace" title={`${ROLE_LABELS[role]} overview`} description={roleDescriptions[role]} action={<div className="flex gap-2"><Button variant="secondary" onClick={reload}>Refresh</Button><Button onClick={() => setActive(nextActions[role])}><Sparkles size={16} />Open next action</Button></div>} />
      {error && <div className="mb-5"><Notice tone="warning">{error}</Notice></div>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(([label, value, detail, Icon], index) => <StatCard key={label} label={label} value={loading ? '...' : value} detail={detail} icon={Icon} index={index} />)}</div>
      <div className="mt-6 grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
        <Panel className="overflow-hidden p-5"><div><h2 className="font-display text-lg font-bold">Live quantity pulse</h2><p className="text-xs text-slate-400">Recent quantities visible to this workspace</p></div><div className="mt-5 h-64">{trendData.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={trendData}><defs><linearGradient id={`overview-${role}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2f8f63" stopOpacity={0.45}/><stop offset="100%" stopColor="#9fe3bd" stopOpacity={0.03}/></linearGradient></defs><CartesianGrid strokeDasharray="4 4" stroke="#12201912"/><XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false}/><Tooltip/><Area type="monotone" dataKey="value" stroke="#2f8f63" strokeWidth={3} fill={`url(#overview-${role})`} /></AreaChart></ResponsiveContainer> : <EmptyState title="No trend yet" description="Recent quantities will create this live chart." />}</div></Panel>
        <Panel className="p-5"><div><h2 className="font-display text-lg font-bold">Workflow status</h2><p className="text-xs text-slate-400">Current distribution of live records</p></div><div className="mt-3 h-52">{chartData.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={chartData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={4}>{chartData.map((entry, index) => <Cell key={entry.name} fill={colors[index % colors.length]} />)}</Pie><Tooltip/></PieChart></ResponsiveContainer> : <EmptyState title="No status data" description="Workflow statuses will appear here." />}</div><div className="flex flex-wrap gap-2">{chartData.slice(0, 5).map((item, index) => <span key={item.name} className="inline-flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-1 text-[10px] font-bold capitalize text-slate-500"><span className="h-2 w-2 rounded-full" style={{ background: colors[index % colors.length] }} />{item.name} {item.value}</span>)}</div></Panel>
      </div>
      <Panel className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink/[0.06] p-5"><div><h2 className="font-display text-lg font-bold">Recent live activity</h2><p className="text-xs text-slate-400">Latest records visible to your account</p></div><Badge tone="success">API connected</Badge></div>
        {activity.length ? <div className="grid divide-y divide-ink/[0.06]">{activity.map((item) => <div key={`${item.fertilizer ? 'order' : 'pickup'}-${item.id}`} className="flex flex-col justify-between gap-3 p-4 transition hover:bg-mint/10 sm:flex-row sm:items-center"><div><p className="text-sm font-extrabold">{item.fertilizer ? `Order #${item.id}` : `Pickup #${item.id}`}</p><p className="mt-1 text-xs text-slate-400">{item.fertilizer_details?.name || item.waste_type || 'Workflow record'} - {item.quantity || item.actual_quantity_collected || item.estimated_quantity || 0} kg</p></div><Badge tone={statusTone(item.delivery_status || item.status)}>{item.delivery_status || item.status}</Badge></div>)}</div> : <EmptyState title="No activity yet" description="New records from Django will appear here." />}
      </Panel>
    </>
  );
}
