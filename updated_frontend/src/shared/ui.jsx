import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Clock3, Info, Search } from 'lucide-react';

export const cn = (...items) => items.filter(Boolean).join(' ');

export function Button({ children, variant = 'primary', className, ...props }) {
  const variants = {
    primary: 'bg-forest text-white hover:bg-[#103d2b] shadow-lg shadow-forest/15',
    secondary: 'border border-ink/10 bg-white text-ink hover:border-leaf/40 hover:bg-mint/10',
    ghost: 'text-slate-600 hover:bg-ink/5 hover:text-ink',
    danger: 'bg-coral/10 text-red-700 hover:bg-coral/20',
  };
  return (
    <button
      className={cn(
        'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-extrabold transition duration-200 hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-leaf/40 disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-50',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({ children, tone = 'neutral' }) {
  const tones = {
    neutral: 'bg-slate-100 text-slate-600',
    success: 'bg-emerald-50 text-emerald-700',
    warning: 'bg-amber-50 text-amber-700',
    danger: 'bg-red-50 text-red-700',
    info: 'bg-sky-50 text-sky-700',
  };
  return <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold', tones[tone])}>{children}</span>;
}

export function Panel({ children, className }) {
  return <section className={cn('rounded-2xl border border-white/70 bg-white/90 shadow-[0_18px_55px_rgba(18,32,25,0.09)] backdrop-blur-xl transition duration-300 hover:border-mint/70 hover:shadow-[0_24px_70px_rgba(18,76,54,0.13)]', className)}>{children}</section>;
}

export function PageHeader({ eyebrow, title, description, action }) {
  return (
    <div className="relative mb-7 overflow-hidden rounded-2xl border border-white/70 bg-gradient-to-r from-white via-white/90 to-mint/25 p-5 shadow-panel sm:p-6 lg:flex lg:items-end lg:justify-between">
      <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full border-[28px] border-mint/25" />
      <div className="relative">
        <p className="mb-1 text-xs font-extrabold uppercase tracking-[0.2em] text-leaf">{eyebrow}</p>
        <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>}
      </div>
      {action && <div className="relative mt-4 lg:mt-0">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, detail, icon: Icon, index = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      whileHover={{ y: -7, scale: 1.015 }}
      className="group relative overflow-hidden rounded-2xl border border-white/75 bg-gradient-to-br from-white via-white to-mint/15 p-5 shadow-panel transition"
    >
      <div className="absolute -bottom-16 -right-12 h-32 w-32 rounded-full bg-mint/25 blur-2xl transition duration-500 group-hover:bg-mint/50" />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
          <p className="mt-3 font-display text-2xl font-bold text-ink">{value}</p>
          <p className="mt-1 text-xs font-semibold text-leaf">{detail}</p>
        </div>
        <div className="relative grid h-11 w-11 place-items-center rounded-xl bg-forest text-mint shadow-lg shadow-forest/15 transition duration-300 group-hover:rotate-6 group-hover:scale-110">
          <Icon size={19} />
        </div>
      </div>
      <div className="mt-5 h-1 overflow-hidden rounded-full bg-ink/5"><motion.div initial={{ width: 0 }} animate={{ width: `${48 + (index * 12)}%` }} transition={{ delay: 0.25 + index * 0.08, duration: 0.8 }} className="h-full rounded-full bg-gradient-to-r from-leaf to-mint" /></div>
    </motion.div>
  );
}

export function Field({ label, error, hint, className, children }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-2 block text-xs font-extrabold uppercase tracking-[0.1em] text-slate-500">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-xs font-semibold text-red-600">{error}</span> : hint ? <span className="mt-1.5 block text-xs text-slate-400">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-ink/10 bg-white px-3.5 py-3 text-sm font-semibold text-ink outline-none transition placeholder:text-slate-300 focus:border-leaf focus:ring-4 focus:ring-mint/25';

export function EmptyState({ icon: Icon = Search, title, description }) {
  return (
    <div className="grid min-h-52 place-items-center p-8 text-center">
      <div>
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-mint/25 text-forest"><Icon size={22} /></div>
        <h3 className="mt-4 font-display font-bold text-ink">{title}</h3>
        <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}

export function Timeline({ steps, current }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {steps.map((step, index) => {
        const complete = index <= current;
        return (
          <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.08 }} key={step} className="flex items-center gap-3 rounded-xl border border-ink/[0.07] bg-gradient-to-r from-cream/80 to-white p-3 shadow-sm">
            <div className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full', complete ? 'bg-forest text-white' : 'bg-slate-200 text-slate-400')}>
              {complete ? <CheckCircle2 size={15} /> : <Clock3 size={15} />}
            </div>
            <span className={cn('text-xs font-bold', complete ? 'text-ink' : 'text-slate-400')}>{step}</span>
          </motion.div>
        );
      })}
    </div>
  );
}

export function Notice({ tone = 'info', children }) {
  const styles = {
    info: ['bg-sky-50 text-sky-800', Info],
    warning: ['bg-amber-50 text-amber-800', AlertCircle],
    success: ['bg-emerald-50 text-emerald-800', CheckCircle2],
  };
  const [className, Icon] = styles[tone];
  return <div className={cn('flex gap-3 rounded-lg p-4 text-sm font-semibold', className)}><Icon className="shrink-0" size={18} />{children}</div>;
}
