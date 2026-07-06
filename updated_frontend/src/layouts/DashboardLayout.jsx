import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck, ChevronRight, Leaf, Loader2, LogOut, Menu, RefreshCw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { notificationsApi } from '../api/api';
import { ROLE_LABELS, roleNavigation } from '../data/appData';
import { Badge, cn } from '../shared/ui';
import { apiErrorMessage } from '../shared/useApiResource';
import { roleDescriptions } from '../shared/Overview';
import Chatbot from '../shared/Chatbot';

const notificationMeta = {
  new_waste: ['New waste request', 'info'],
  worker_assigned: ['Pickup assigned', 'warning'],
  pickup_confirmed: ['Pickup confirmed', 'success'],
  waste_converted: ['Waste converted', 'success'],
  worker_approved: ['Worker account approved', 'success'],
  worker_rejected: ['Worker account rejected', 'danger'],
  verification_completed: ['Waste verification completed', 'success'],
  verification_difference: ['Quantity difference recorded', 'warning'],
  provider_accepted: ['Quantity accepted', 'success'],
  provider_disputed: ['Quantity disputed', 'danger'],
  dispute_resolved: ['Dispute resolved', 'success'],
  order_placed: ['New fertilizer order', 'info'],
  order_cancelled: ['Order cancelled', 'danger'],
  delivery_driver_assigned: ['Delivery assigned', 'warning'],
  delivery_status_changed: ['Delivery status updated', 'info'],
  delivery_confirmed: ['Delivery confirmed', 'success'],
  cod_completed: ['COD payment completed', 'success'],
  provider_payment_created: ['Provider payment created', 'info'],
  provider_payment_paid: ['Provider payment paid', 'success'],
  fertilizer_stock_requested: ['Buyer fertilizer request', 'warning'],
  fertilizer_stock_request_updated: ['Fertilizer request updated', 'info'],
  support_ticket_created: ['Support ticket created', 'info'],
  support_ticket_responded: ['Support ticket updated', 'success'],
};

const normalizeNotification = (item) => {
  if (item.notification_type) {
    const [fallbackTitle, tone] = notificationMeta[item.notification_type] || ['Workflow update', 'info'];
    return {
      ...item,
      title: item.title || fallbackTitle,
      tone,
      createdAt: item.created_at,
      pickupId: item.pickup_task_id || (item.related_object_type === 'pickup_task' ? item.related_object_id : null),
    };
  }
  return { ...item, title: item.title || 'Workflow update', tone: 'info', createdAt: item.created_at };
};

const notificationDate = (item) => {
  const value = item.createdAt || item.created_at;
  if (!value) return item.time || 'Recent';
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

function NotificationPanel({ close, notifications, error, loading, refresh, markRead, markAllRead }) {
  const unread = notifications.filter((item) => item.is_read !== true);
  return (
    <motion.div initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} className="absolute right-0 top-12 z-50 w-[min(92vw,410px)] overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-soft">
      <div className="flex items-center justify-between border-b border-ink/[0.06] px-4 py-4">
        <div><p className="font-display font-bold">Notifications</p><p className="text-xs text-slate-400">{unread.length} unread workflow update{unread.length === 1 ? '' : 's'}</p></div>
        <div className="flex gap-1">
          <button onClick={refresh} aria-label="Refresh notifications" className="rounded-lg p-2 text-slate-400 hover:bg-cream hover:text-forest"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
          <button onClick={close} aria-label="Close notifications" className="rounded-lg p-2 text-slate-400 hover:bg-cream hover:text-forest"><X size={17} /></button>
        </div>
      </div>
      {unread.length > 0 && <div className="border-b border-ink/[0.06] px-4 py-2 text-right"><button onClick={markAllRead} className="inline-flex items-center gap-1.5 text-xs font-extrabold text-leaf"><CheckCheck size={14} />Mark all read</button></div>}
      <div className="grid max-h-[430px] gap-2 overflow-y-auto p-3">
        {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>}
        {loading && !notifications.length ? <div className="flex items-center justify-center gap-2 p-7 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" />Loading notifications...</div> : notifications.length ? notifications.map((item) => (
          <button key={item.id} onClick={() => markRead(item)} className={cn('relative rounded-xl border p-3 text-left transition hover:border-leaf/30 hover:bg-mint/10', item.is_read === false ? 'border-mint bg-mint/15' : 'border-ink/[0.06] bg-cream/60')}>
            {item.is_read === false && <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-coral" />}
            <div className="flex items-start justify-between gap-3 pr-4"><p className="text-sm font-extrabold">{item.title}</p><Badge tone={item.tone || 'info'}>{item.pickupId ? `Pickup #${item.pickupId}` : 'Update'}</Badge></div>
            <p className="mt-1 text-xs leading-5 text-slate-500">{item.message}</p>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-300">{notificationDate(item)}</p>
          </button>
        )) : <div className="p-7 text-center"><Bell className="mx-auto text-slate-300" size={25} /><p className="mt-3 text-sm font-bold text-slate-500">No notifications yet</p><p className="mt-1 text-xs leading-5 text-slate-400">New workflow events sent to your account will appear here.</p></div>}
      </div>
    </motion.div>
  );
}

export default function DashboardLayout({ role, active, setActive, children, session, onSession }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const user = session?.user || session || {};
  const displayName = role === 'ADMIN' && /^demo admin$/i.test(user.name || '') ? 'Admin' : (user.name || user.email);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const unread = notifications.filter((item) => item.is_read === false).length;
  const select = (id) => { setActive(id); setSidebarOpen(false); };

  const loadNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    setNotificationError('');
    try {
      const response = await notificationsApi.list();
      const remote = (response.data?.results || response.data || []).map(normalizeNotification);
      setNotifications(remote.sort((a, b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0)));
    } catch (error) {
      setNotificationError(apiErrorMessage(error));
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const interval = window.setInterval(loadNotifications, 45000);
    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  const markRead = async (item) => {
    if (item.is_read !== false) return;
    setNotifications((current) => current.map((notification) => notification.id === item.id ? { ...notification, is_read: true } : notification));
    if (item.id) {
      try { await notificationsApi.markRead(item.id); }
      catch (error) { setNotificationError(apiErrorMessage(error)); loadNotifications(); }
    }
  };

  const markAllRead = async () => {
    const remoteUnread = notifications.filter((item) => item.id && item.is_read === false);
    setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
    const results = await Promise.allSettled(remoteUnread.map((item) => notificationsApi.markRead(item.id)));
    if (results.some((result) => result.status === 'rejected')) {
      setNotificationError('Some notifications could not be marked as read.');
      loadNotifications();
    }
  };

  const toggleNotifications = () => {
    const next = !notificationsOpen;
    setNotificationsOpen(next);
    if (next) loadNotifications();
  };

  const logout = () => {
    localStorage.removeItem('veggieloop_session');
    onSession?.(null);
  };

  return (
    <div className="min-h-screen bg-cream text-ink">
      <aside className={cn('dashboard-sidebar fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-hidden border-r border-white/5 bg-[#0b2417] text-white shadow-2xl transition-transform lg:translate-x-0', sidebarOpen ? 'translate-x-0' : '-translate-x-full')}>
        <div className="pointer-events-none absolute -left-24 top-20 h-64 w-64 rounded-full bg-mint/10 blur-3xl" /><div className="pointer-events-none absolute -right-28 bottom-12 h-72 w-72 rounded-full bg-citrus/10 blur-3xl" />
        <div className="relative flex h-20 items-center justify-between border-b border-white/10 px-5"><Link to="/" className="flex items-center gap-2 font-display text-lg font-bold"><motion.span animate={{ rotate: [0, 8, 0] }} transition={{ duration: 5, repeat: Infinity }} className="grid h-10 w-10 place-items-center rounded-xl bg-mint text-forest shadow-lg shadow-mint/15"><Leaf size={19} /></motion.span>VeggieLoop</Link><button onClick={() => setSidebarOpen(false)} className="lg:hidden"><X /></button></div>
        <div className="relative mx-3 mt-4 rounded-2xl border border-white/10 bg-white/[0.06] p-4"><p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-mint/70">Active workspace</p><p className="mt-1 font-display font-bold">{ROLE_LABELS[role]}</p><div className="mt-3 h-1 rounded-full bg-white/10"><div className="h-full w-2/3 rounded-full bg-gradient-to-r from-mint to-citrus" /></div></div>
        <nav className="relative flex-1 space-y-1 overflow-y-auto p-3">{roleNavigation[role].map(([id, label, Icon], index) => <motion.button initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.04 }} key={id} onClick={() => select(id)} className={cn('group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold transition', active === id ? 'bg-mint text-forest shadow-lg shadow-black/10' : 'text-white/55 hover:bg-white/[0.08] hover:text-white')}><span className={cn('grid h-8 w-8 place-items-center rounded-lg transition', active === id ? 'bg-forest/10' : 'bg-white/[0.05] group-hover:bg-white/10')}><Icon size={16} /></span><span className="flex-1">{label}</span>{active === id && <ChevronRight size={14} />}</motion.button>)}</nav>
        <div className="border-t border-white/10 p-3"><Link to="/" onClick={logout} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-bold text-white/55 hover:bg-white/[0.06] hover:text-white"><LogOut size={17} />Logout</Link></div>
      </aside>
      <div className="dashboard-surface lg:pl-72">
        <header className="sticky top-0 z-30 flex h-20 items-center gap-3 border-b border-white/70 bg-white/75 px-4 shadow-sm backdrop-blur-2xl sm:px-6 lg:px-8">
          <button onClick={() => setSidebarOpen(true)} className="grid h-10 w-10 place-items-center rounded-lg border border-ink/10 lg:hidden"><Menu size={18} /></button>
          <div className="min-w-0 flex-1"><p className="truncate font-display text-base font-bold">{ROLE_LABELS[role]}</p><p className="hidden truncate text-xs text-slate-400 sm:block">{roleDescriptions[role]}</p></div>
          <div className="relative">
            <button onClick={toggleNotifications} aria-label="Open notifications" className="relative grid h-10 w-10 place-items-center rounded-lg border border-ink/10 bg-white text-slate-500 hover:text-forest"><Bell size={18} />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-coral px-1 text-[10px] font-extrabold text-white">{unread > 9 ? '9+' : unread}</span>}</button>
            <AnimatePresence>{notificationsOpen && <NotificationPanel notifications={notifications} error={notificationError} loading={notificationsLoading} refresh={loadNotifications} markRead={markRead} markAllRead={markAllRead} close={() => setNotificationsOpen(false)} />}</AnimatePresence>
          </div>
          <div className="hidden items-center gap-2 rounded-lg border border-ink/10 bg-white p-1.5 pr-3 sm:flex"><span className="grid h-8 w-8 place-items-center rounded-md bg-forest text-xs font-extrabold text-white">{ROLE_LABELS[role].slice(0, 2).toUpperCase()}</span><div><p className="text-xs font-extrabold">{displayName}</p>{user.email && <p className="text-[10px] text-slate-400">{user.email}</p>}</div></div>
        </header>
        <main className="relative z-10 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
      {sidebarOpen && <button aria-label="Close sidebar" onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-ink/50 lg:hidden" />}
      {role === 'BUYER' && <Chatbot />}
    </div>
  );
}
