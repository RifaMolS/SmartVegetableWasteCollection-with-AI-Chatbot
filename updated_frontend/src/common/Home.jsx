import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight, Bell, CheckCheck, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck,
  Leaf, LogOut, Menu, PackageCheck, Recycle, RefreshCw, Route, ShieldCheck, ShoppingBag,
  Sparkles, Sprout, Truck, X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fertilizerStockApi, notificationsApi, ordersApi } from '../api/api';
import Chatbot from '../shared/Chatbot';
import OrderTracking from '../shared/OrderTracking';
import Profile from '../shared/Profile';
import Marketplace from '../modules/buyer/Marketplace';
import Recommendations from '../modules/buyer/Recommendations';
import useApiResource, { apiErrorMessage } from '../shared/useApiResource';
import { Badge, Button, EmptyState, Field, Notice, Panel, inputClass } from '../shared/ui';

const workflow = [
  ['Request', 'Providers submit traceable vegetable waste.', Leaf],
  ['Collect', 'Approved workers collect assigned requests.', Truck],
  ['Verify', 'Helpers record trusted measured quantities.', ClipboardCheck],
  ['Produce', 'Verified waste becomes organic fertilizer.', Recycle],
  ['Deliver', 'Buyers order and follow delivery progress.', Route],
  ['Reward', 'Completed sales support provider payments.', ShieldCheck],
];

const reveal = {
  hidden: { opacity: 0, y: 34, filter: 'blur(7px)' },
  visible: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } },
};

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};

const guestSlides = [
  {
    eyebrow: 'From verified waste',
    title: 'See how yesterday’s vegetable waste feeds tomorrow’s harvest.',
    text: 'VeggieLoop connects collection, verification, production, ordering, and delivery in one traceable cycle.',
    image: '/images/hero-soil-cycle.png',
    action: '#workflow',
    actionLabel: 'Explore the circular journey',
  },
  {
    eyebrow: 'Organic fertilizer marketplace',
    title: 'Find locally produced nutrition made for healthier soil.',
    text: 'Buyers receive live stock, transparent prices, recommendations, reviews, and tracked cash-on-delivery orders after signing in.',
    image: '/images/fertilizer-marketplace.png',
    action: '/login',
    actionLabel: 'Sign in as a Buyer',
  },
];

// Retained while the product-highlight carousel is being evaluated for an authenticated marketplace page.
// eslint-disable-next-line no-unused-vars
function HomepageCarousel({ products, isBuyer, onBuy }) {
  const liveSlides = products.slice(0, 8).map((product) => ({
    id: product.id,
    eyebrow: product.category || 'Live fertilizer stock',
    title: product.name,
    text: product.description || product.crop_suitability || product.nutrient_summary || '',
    image: product.image || '/images/fertilizer-marketplace.png',
    stock: product.quantity_kg,
    price: product.price_per_kg,
    product,
  }));
  const slides = isBuyer && liveSlides.length ? liveSlides : guestSlides;
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const active = slides[current % slides.length];
  const move = useCallback((direction) => setCurrent((value) => (value + direction + slides.length) % slides.length), [slides.length]);

  useEffect(() => {
    setCurrent(0);
  }, [slides.length, isBuyer]);

  useEffect(() => {
    if (paused || slides.length < 2) return undefined;
    const timer = window.setInterval(() => move(1), 5500);
    return () => window.clearInterval(timer);
  }, [move, paused, slides.length]);

  return (
    <section aria-label="Homepage highlights" className="relative -mt-12 z-20 mx-auto max-w-7xl px-5 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45, duration: 0.7 }}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative overflow-hidden rounded-[2rem] border border-white/60 bg-white shadow-[0_30px_90px_rgba(16,47,33,0.2)]"
      >
        <AnimatePresence mode="wait">
          <motion.article
            key={`${isBuyer ? 'product' : 'guest'}-${active.id || active.title}`}
            initial={{ opacity: 0, x: 70, scale: 0.985 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -70, scale: 0.985 }}
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            drag={slides.length > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={(_, info) => {
              if (info.offset.x < -70) move(1);
              if (info.offset.x > 70) move(-1);
            }}
            className="relative grid min-h-[390px] cursor-grab overflow-hidden active:cursor-grabbing lg:grid-cols-[1.05fr_.95fr]"
          >
            <div className="relative z-10 flex flex-col justify-center bg-gradient-to-br from-white via-white to-mint/20 p-7 sm:p-10 lg:p-14">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-leaf">{active.eyebrow}</p>
              <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold leading-tight sm:text-4xl">{active.title}</h2>
              {active.text && <p className="mt-4 max-w-xl text-sm leading-7 text-slate-500">{active.text}</p>}
              {active.product ? (
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-forest px-4 py-2 text-sm font-extrabold text-white">Rs {active.price} / kg</span>
                  <span className="rounded-full bg-mint/45 px-4 py-2 text-sm font-extrabold text-forest">{active.stock} kg available</span>
                  <Button disabled={Number(active.stock) <= 0} onClick={() => onBuy(active.product)}><ShoppingBag size={16} />Buy now</Button>
                </div>
              ) : active.action.startsWith('/') ? (
                <Link to={active.action} className="mt-7 inline-flex w-fit items-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-leaf">{active.actionLabel}<ArrowRight size={16} /></Link>
              ) : (
                <a href={active.action} className="mt-7 inline-flex w-fit items-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-leaf">{active.actionLabel}<ArrowRight size={16} /></a>
              )}
            </div>
            <div className="relative min-h-64 overflow-hidden lg:min-h-full">
              <motion.img key={active.image} initial={{ scale: 1.08 }} animate={{ scale: 1 }} transition={{ duration: 5.5, ease: 'linear' }} src={active.image} alt={active.title} className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-[#0c2418]/15 lg:from-white/10" />
              <div className="absolute bottom-5 right-5 rounded-2xl border border-white/25 bg-[#0c2418]/75 px-4 py-3 text-xs font-bold text-white backdrop-blur-xl"><Sparkles size={14} className="mb-1 text-mint" />{isBuyer && liveSlides.length ? 'Live from Django inventory' : 'The VeggieLoop cycle'}</div>
            </div>
          </motion.article>
        </AnimatePresence>

        {slides.length > 1 && <>
          <button aria-label="Previous carousel slide" onClick={() => move(-1)} className="absolute left-3 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/50 bg-white/85 text-forest shadow-lg backdrop-blur transition hover:scale-105 hover:bg-white sm:left-5"><ChevronLeft size={21} /></button>
          <button aria-label="Next carousel slide" onClick={() => move(1)} className="absolute right-3 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/50 bg-white/85 text-forest shadow-lg backdrop-blur transition hover:scale-105 hover:bg-white sm:right-5"><ChevronRight size={21} /></button>
          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/25 bg-[#0c2418]/70 px-3 py-2 backdrop-blur-xl">
            {slides.map((slide, index) => <button key={slide.id || slide.title} aria-label={`Open carousel slide ${index + 1}`} onClick={() => setCurrent(index)} className={`h-2 rounded-full transition-all ${current === index ? 'w-7 bg-mint' : 'w-2 bg-white/45 hover:bg-white'}`} />)}
          </div>
        </>}
      </motion.div>
    </section>
  );
}

const heroImageSlides = [
  {
    eyebrow: 'Smart waste collection',
    title: 'Save fresh resources from the landfill.',
    text: 'Traceable collection turns vegetable market waste into a valuable beginning.',
    image: '/images/carousel-collection.png',
  },
  {
    eyebrow: 'Verified production',
    title: 'Transform vegetable waste into richer soil.',
    text: 'Clean processing creates dependable organic fertilizer from every verified batch.',
    image: '/images/carousel-production.png',
  },
  {
    eyebrow: 'Healthier harvests',
    title: 'Grow more with a truly circular fertilizer.',
    text: 'Locally produced soil nutrition supports stronger farms and a healthier future.',
    image: '/images/carousel-harvest.png',
  },
];

function HeroImageCarousel({ isBuyer, user, products, activeOrders }) {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const active = heroImageSlides[current];
  const move = useCallback((direction) => setCurrent((value) => (value + direction + heroImageSlides.length) % heroImageSlides.length), []);

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setInterval(() => move(1), 6000);
    return () => window.clearInterval(timer);
  }, [move, paused]);

  return (
    <section
      aria-label="VeggieLoop image highlights"
      className="relative mt-16 min-h-[620px] overflow-hidden bg-[#0c2418] text-white sm:mt-[72px] lg:min-h-[700px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <AnimatePresence mode="sync">
        <motion.img
          key={active.image}
          initial={{ opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ opacity: { duration: 0.75 }, scale: { duration: 6.5, ease: 'linear' } }}
          src={active.image}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-r from-[#071b11]/95 via-[#0b281a]/70 to-[#0c2418]/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#071b11]/65 via-transparent to-black/10" />
      <div className="absolute inset-0 hero-grid opacity-15" />
      <motion.div
        key={active.title}
        initial={{ opacity: 0, x: -35 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.2, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.1}
        onDragEnd={(_, info) => {
          if (info.offset.x < -70) move(1);
          if (info.offset.x > 70) move(-1);
        }}
        className="relative mx-auto flex min-h-[620px] max-w-7xl cursor-grab items-center px-5 pb-20 pt-16 active:cursor-grabbing lg:min-h-[700px] lg:px-8"
      >
        <div className="max-w-3xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-mint/30 bg-[#0c2418]/35 px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-mint backdrop-blur-md"><Sparkles size={13} />{active.eyebrow}</div>
          <h1 className="font-display text-5xl font-bold leading-[1.02] drop-shadow-lg sm:text-6xl lg:text-7xl">{isBuyer && current === 0 ? `Welcome back, ${user?.name || 'grower'}.` : active.title}</h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-white/80 drop-shadow sm:text-lg">{active.text}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#marketplace" className="inline-flex items-center gap-2 rounded-xl bg-mint px-5 py-3 text-sm font-extrabold text-forest transition hover:-translate-y-0.5 hover:bg-white">Explore fertilizers <ArrowRight size={17} /></a>
            {!isBuyer && <Link to="/register" className="rounded-xl border border-white/25 bg-[#0c2418]/35 px-5 py-3 text-sm font-extrabold backdrop-blur-md transition hover:bg-white/15">Create buyer account</Link>}
          </div>
          {isBuyer && <div className="mt-8 flex flex-wrap gap-3 text-xs font-bold text-white/80"><span className="rounded-full border border-white/15 bg-black/20 px-4 py-2 backdrop-blur-md">{products.length} fertilizer products</span><span className="rounded-full border border-white/15 bg-black/20 px-4 py-2 backdrop-blur-md">{activeOrders.length} active orders</span></div>}
        </div>
      </motion.div>
      <button aria-label="Previous image" onClick={() => move(-1)} className="absolute left-4 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/25 bg-black/25 text-white backdrop-blur-md transition hover:scale-105 hover:bg-white hover:text-forest lg:left-8"><ChevronLeft size={22} /></button>
      <button aria-label="Next image" onClick={() => move(1)} className="absolute right-4 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/25 bg-black/25 text-white backdrop-blur-md transition hover:scale-105 hover:bg-white hover:text-forest lg:right-8"><ChevronRight size={22} /></button>
      <div className="absolute bottom-7 left-1/2 z-20 flex -translate-x-1/2 gap-2 rounded-full border border-white/15 bg-black/25 px-3 py-2 backdrop-blur-md">
        {heroImageSlides.map((slide, index) => <button key={slide.image} aria-label={`Show image ${index + 1}`} onClick={() => setCurrent(index)} className={`h-2 rounded-full transition-all ${current === index ? 'w-8 bg-mint' : 'w-2 bg-white/50 hover:bg-white'}`} />)}
      </div>
    </section>
  );
}

function GuestMarketplaceCard() {
  return (
    <motion.div
      variants={reveal}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.35 }}
      className="relative mt-10 overflow-hidden rounded-[2rem] bg-[#102f21] p-1 shadow-[0_30px_80px_rgba(16,47,33,0.22)]"
    >
      <div className="marketplace-orbit marketplace-orbit-one" />
      <div className="marketplace-orbit marketplace-orbit-two" />
      <div className="relative grid gap-8 overflow-hidden rounded-[1.75rem] border border-white/10 bg-gradient-to-br from-white/[0.08] to-transparent p-7 text-white md:grid-cols-[1fr_auto] md:items-center lg:p-10">
        <img src="/images/fertilizer-marketplace.png" alt="" className="absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-luminosity" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#102f21] via-[#102f21]/90 to-[#102f21]/45" />
        <div className="relative z-10">
          <motion.span animate={{ rotate: [0, 8, -5, 0], scale: [1, 1.06, 1] }} transition={{ duration: 5, repeat: Infinity }} className="grid h-14 w-14 place-items-center rounded-2xl bg-mint text-forest shadow-[0_12px_35px_rgba(159,227,189,0.25)]"><Sprout size={28} /></motion.span>
          <p className="mt-7 text-xs font-extrabold uppercase tracking-[0.2em] text-mint">Your growing shelf awaits</p>
          <h3 className="mt-3 max-w-2xl font-display text-2xl font-bold leading-tight sm:text-3xl">Sign in to unlock live organic fertilizer stock, transparent prices, and doorstep ordering.</h3>
          <div className="mt-6 flex flex-wrap gap-3 text-xs font-bold text-white/65">
            {['Live inventory', 'Verified batches', 'Cash on delivery'].map((item) => <span key={item} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-2"><CheckCircle2 size={13} className="text-mint" />{item}</span>)}
          </div>
        </div>
        <motion.div whileHover={{ scale: 1.04, rotate: -1 }} whileTap={{ scale: 0.97 }} className="relative z-10">
          <Link to="/login" className="group inline-flex min-h-14 items-center gap-3 rounded-2xl bg-mint px-6 py-3 text-sm font-extrabold text-forest shadow-[0_16px_40px_rgba(159,227,189,0.2)] transition hover:bg-white">Enter buyer marketplace <ArrowRight size={18} className="transition group-hover:translate-x-1" /></Link>
        </motion.div>
      </div>
    </motion.div>
  );
}

function WorkflowJourney() {
  return (
    <section id="workflow" className="relative overflow-hidden bg-[#0d291c] py-20 text-white lg:py-28">
      <div className="absolute inset-0 hero-grid opacity-20" />
      <motion.div animate={{ x: [-30, 30, -30], y: [0, 35, 0] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} className="absolute -left-28 top-10 h-72 w-72 rounded-full bg-mint/10 blur-3xl" />
      <motion.div animate={{ x: [20, -40, 20], y: [30, -20, 30] }} transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }} className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-citrus/10 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
        <motion.div variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }} className="grid gap-8 lg:grid-cols-[.75fr_1.25fr] lg:items-end">
          <div><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-mint">The circular journey</p><h2 className="mt-3 font-display text-4xl font-bold leading-tight sm:text-5xl">Nothing useful should reach the end of the line.</h2></div>
          <p className="max-w-xl text-sm leading-7 text-white/55 lg:justify-self-end">Every action leaves a visible trail, from the provider's first request to the buyer's healthier harvest.</p>
        </motion.div>
        <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }} className="relative mt-14 grid gap-4 lg:grid-cols-3">
          <div className="absolute left-[8%] right-[8%] top-14 hidden h-px bg-gradient-to-r from-transparent via-mint/35 to-transparent lg:block" />
          {workflow.map(([title, text, Icon], index) => (
            <motion.article
              key={title}
              variants={reveal}
              whileHover={{ y: -9, scale: 1.015 }}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.055] p-6 backdrop-blur-sm transition-colors hover:border-mint/35 hover:bg-white/[0.09]"
            >
              <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-mint/0 blur-2xl transition group-hover:bg-mint/10" />
              <div className="relative flex items-center justify-between"><motion.span whileHover={{ rotate: 12 }} className="grid h-12 w-12 place-items-center rounded-2xl bg-mint text-forest shadow-[0_8px_25px_rgba(159,227,189,0.18)]"><Icon size={21} /></motion.span><span className="font-display text-3xl font-bold text-white/10">0{index + 1}</span></div>
              <h3 className="relative mt-7 font-display text-xl font-bold">{title}</h3><p className="relative mt-2 text-sm leading-6 text-white/50">{text}</p>
              <motion.div initial={{ width: 0 }} whileInView={{ width: '42%' }} viewport={{ once: true }} transition={{ delay: index * 0.1 + 0.3, duration: 0.6 }} className="mt-6 h-0.5 rounded-full bg-mint/60" />
            </motion.article>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function ProductCard({ product, onBuy, index }) {
  return (
    <motion.article
      variants={reveal}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      transition={{ delay: index * 0.06 }}
      whileHover={{ y: -7 }}
      className="group overflow-hidden rounded-2xl border border-ink/[0.08] bg-white shadow-panel"
    >
      <div className="relative grid h-52 place-items-center overflow-hidden bg-gradient-to-br from-[#dff5e6] via-[#bce8ca] to-[#91d4ad]">
        <img src={product.image || '/images/fertilizer-marketplace.png'} alt={product.name} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0c2418]/60 via-transparent to-transparent" />
        <Badge tone={Number(product.quantity_kg) > 0 ? 'success' : 'warning'}>
          {product.quantity_kg} kg available
        </Badge>
      </div>
      <div className="p-5">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-leaf">Organic fertilizer #{product.id}</p>
        <h3 className="mt-2 font-display text-xl font-bold">{product.name}</h3>
        {product.description && <p className="mt-2 text-sm leading-6 text-slate-500">{product.description}</p>}
        <div className="mt-5 flex items-end justify-between gap-4">
          <div><span className="font-display text-2xl font-bold">Rs {product.price_per_kg}</span><span className="text-xs text-slate-400"> / kg</span></div>
          <Button disabled={Number(product.quantity_kg) <= 0} onClick={() => onBuy(product)}><ShoppingBag size={16} />Buy now</Button>
        </div>
      </div>
    </motion.article>
  );
}

function OrderDialog({ product, close, placed }) {
  const [form, setForm] = useState({ quantity: '1', delivery_address: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const total = (Number(form.quantity) || 0) * Number(product.price_per_kg);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (Number(form.quantity) <= 0 || Number(form.quantity) > Number(product.quantity_kg)) {
      setError(`Enter a quantity between 1 and ${product.quantity_kg} kg.`);
      return;
    }
    setBusy(true);
    try {
      await ordersApi.create({
        fertilizer: product.id,
        quantity: Number(form.quantity),
        delivery_address: form.delivery_address,
      });
      placed();
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-ink/65 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
      <motion.form initial={{ opacity: 0, y: 25, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 15 }} onSubmit={submit} onClick={(event) => event.stopPropagation()} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-leaf">Cash on delivery</p><h2 className="mt-1 font-display text-2xl font-bold">{product.name}</h2></div>
          <button type="button" onClick={close} className="rounded-full bg-cream p-2"><X size={18} /></button>
        </div>
        {error && <div className="mt-4"><Notice tone="warning">{error}</Notice></div>}
        <div className="mt-5 grid gap-4">
          <Field label="Quantity (kg)"><input required min="1" max={product.quantity_kg} step="0.1" type="number" className={inputClass} value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></Field>
          <Field label="Delivery address"><textarea required rows="3" className={inputClass} value={form.delivery_address} onChange={(event) => setForm({ ...form, delivery_address: event.target.value })} /></Field>
        </div>
        <div className="mt-5 flex items-center justify-between rounded-xl bg-cream p-4"><span className="text-sm font-bold text-slate-500">Estimated total</span><strong className="font-display text-xl">Rs {total.toFixed(2)}</strong></div>
        <Button disabled={busy} className="mt-5 w-full"><PackageCheck size={17} />{busy ? 'Placing order...' : 'Place COD order'}</Button>
      </motion.form>
    </motion.div>
  );
}

function BuyerNotifications() {
  const loader = useCallback(() => notificationsApi.list(), []);
  const resource = useApiResource(loader);
  const notifications = resource.data || [];
  const unread = notifications.filter((item) => item.is_read === false).length;
  const markRead = async (item) => {
    if (item.is_read !== false) return;
    await notificationsApi.markRead(item.id);
    resource.reload();
  };
  const markAllRead = async () => {
    await Promise.all(notifications.filter((item) => item.is_read === false).map((item) => notificationsApi.markRead(item.id)));
    resource.reload();
  };
  return (
    <section id="buyer-notifications" className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-leaf">Live updates</p><h2 className="mt-2 font-display text-3xl font-bold">Buyer notifications</h2><p className="mt-2 text-sm text-slate-500">{unread} unread order and delivery update{unread === 1 ? '' : 's'}.</p></div>
        <div className="flex gap-2"><Button variant="secondary" onClick={resource.reload}><RefreshCw size={15} />Refresh</Button>{unread > 0 && <Button onClick={markAllRead}><CheckCheck size={15} />Mark all read</Button>}</div>
      </div>
      {resource.error && <div className="mt-5"><Notice tone="warning">{resource.error}</Notice></div>}
      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {notifications.length ? notifications.slice(0, 9).map((item, index) => <motion.button initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }} viewport={{ once: true }} key={item.id} onClick={() => markRead(item)} className={`rounded-2xl border p-5 text-left shadow-panel transition hover:-translate-y-1 hover:shadow-soft ${item.is_read === false ? 'border-mint bg-mint/20' : 'border-ink/[0.07] bg-white'}`}><div className="flex items-start justify-between gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-forest text-white"><Bell size={17} /></span><Badge tone={item.is_read === false ? 'warning' : 'neutral'}>{item.is_read === false ? 'Unread' : 'Read'}</Badge></div><h3 className="mt-4 font-display font-bold">{item.title || 'Workflow update'}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{item.message}</p><p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-300">{item.created_at ? new Date(item.created_at).toLocaleString('en-IN') : 'Recent'}</p></motion.button>) : <Panel className="md:col-span-2 xl:col-span-3"><EmptyState icon={Bell} title="No notifications yet" description="Order and delivery updates will appear here." /></Panel>}
      </div>
    </section>
  );
}

export default function PublicHome({ session, onSession }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState('');
  const user = session?.user || session;
  const isBuyer = String(user?.role || '').toLowerCase() === 'buyer';
  const stockLoader = useCallback(() => isBuyer ? fertilizerStockApi.list() : Promise.resolve({ data: [] }), [isBuyer]);
  const orderLoader = useCallback(() => isBuyer ? ordersApi.list() : Promise.resolve({ data: [] }), [isBuyer]);
  const stockResource = useApiResource(stockLoader);
  const orderResource = useApiResource(orderLoader);
  const products = isBuyer ? stockResource.data || [] : [];
  const orders = useMemo(() => isBuyer ? orderResource.data || [] : [], [isBuyer, orderResource.data]);
  const activeOrders = useMemo(() => orders.filter((order) => !['completed', 'cancelled'].includes(order.status)), [orders]);

  const logout = () => {
    localStorage.removeItem('veggieloop_session');
    onSession?.(null);
  };
  const buy = (product) => {
    if (!isBuyer) return;
    setSelected(product);
  };
  const placed = () => {
    setSelected(null);
    setMessage('Order placed successfully. You can track it from My orders.');
    orderResource.reload();
    stockResource.reload();
  };

  return (
    <div className="min-h-screen overflow-hidden bg-cream text-ink">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#0c2418]/90 text-white backdrop-blur-xl">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 py-3 lg:px-8">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold"><span className="grid h-10 w-10 place-items-center rounded-xl bg-mint text-forest"><Leaf size={19} /></span>VeggieLoop</Link>
          <nav className="hidden items-center gap-6 text-sm font-bold text-white/70 md:flex">
            <a href="#marketplace" className="transition hover:text-white">Fertilizers</a>
            <a href="#workflow" className="transition hover:text-white">How it works</a>
            {isBuyer ? <><a href="#orders" className="transition hover:text-white">My orders</a><a href="#recommendations" className="transition hover:text-white">Prediction</a><a href="#buyer-profile" className="transition hover:text-white">My account</a><a href="#buyer-notifications" aria-label="Notifications" className="transition hover:text-white"><Bell size={17} /></a><button onClick={logout} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 hover:bg-white/10"><LogOut size={15} />Logout</button></> : <><Link to="/login" className="hover:text-white">Login</Link><Link to="/register" className="rounded-xl bg-mint px-4 py-2 text-forest hover:bg-white">Register</Link></>}
          </nav>
          <button onClick={() => setOpen(!open)} className="md:hidden">{open ? <X /> : <Menu />}</button>
        </div>
        <AnimatePresence>{open && <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="grid gap-4 overflow-hidden border-t border-white/10 px-5 py-5 text-sm font-bold md:hidden"><a href="#marketplace">Fertilizers</a><a href="#workflow">How it works</a>{isBuyer ? <><a href="#orders">My orders</a><a href="#recommendations">Prediction</a><a href="#buyer-profile">My account</a><a href="#buyer-notifications">Notifications</a><button onClick={logout} className="text-left">Logout</button></> : <><Link to="/login">Login</Link><Link to="/register">Register</Link></>}</motion.div>}</AnimatePresence>
      </header>

      <main>
        <HeroImageCarousel isBuyer={isBuyer} user={user} products={products} activeOrders={activeOrders} />

        <section className="hidden">
          <motion.img initial={{ scale: 1.08 }} animate={{ scale: 1 }} transition={{ duration: 2.2, ease: 'easeOut' }} src="/images/hero-soil-cycle.png" alt="Organic compost nourishing vegetable seedlings" className="absolute inset-0 h-full w-full object-cover opacity-50" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#081d13] via-[#0c2418]/90 to-[#0c2418]/20" />
          <div className="absolute inset-0 hero-grid opacity-25" /><div className="absolute -right-20 top-10 h-[32rem] w-[32rem] rounded-full bg-mint/10 blur-3xl" /><div className="absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-citrus/10 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 lg:grid-cols-[1.1fr_.9fr] lg:px-8">
            <motion.div initial={{ opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65 }}>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-mint/30 bg-mint/10 px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-mint"><Sparkles size={13} />Grown from a better cycle</div>
              <h1 className="max-w-4xl font-display text-5xl font-bold leading-[1.02] sm:text-6xl lg:text-7xl">{isBuyer ? `Welcome back, ${user?.name || 'grower'}.` : 'Feed your soil.'}<span className="block text-mint">Not the landfill.</span></h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-white/65 sm:text-lg">Explore locally produced organic fertilizers created from verified vegetable waste, with transparent stock, pricing, ordering, and delivery.</p>
              <div className="mt-8 flex flex-wrap gap-3"><a href="#marketplace" className="inline-flex items-center gap-2 rounded-xl bg-mint px-5 py-3 text-sm font-extrabold text-forest transition hover:-translate-y-0.5 hover:bg-white">Explore fertilizers <ArrowRight size={17} /></a>{!isBuyer && <Link to="/register" className="rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-extrabold hover:bg-white/10">Create buyer account</Link>}</div>
              {isBuyer && <div className="mt-8 flex flex-wrap gap-3 text-xs font-bold text-white/60"><span className="rounded-full bg-white/5 px-4 py-2">{products.length} fertilizer products</span><span className="rounded-full bg-white/5 px-4 py-2">{activeOrders.length} active orders</span></div>}
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 35, rotate: 2 }} animate={{ opacity: 1, x: 0, rotate: 0 }} transition={{ delay: 0.15, duration: 0.7 }} className="relative">
              <div className="rounded-[2rem] border border-white/10 bg-white/[0.07] p-5 shadow-2xl backdrop-blur-xl">
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-mint/90 to-[#5fbd88] p-6 text-forest"><img src="/images/fertilizer-marketplace.png" alt="Organic fertilizer products in a greenhouse" className="absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-multiply" /><div className="relative"><Sprout size={48} /><p className="mt-16 text-xs font-extrabold uppercase tracking-[0.18em]">Circular organic fertilizer</p><p className="mt-2 font-display text-3xl font-bold">Better soil starts with what we save.</p></div></div>
                <div className="mt-4 grid grid-cols-2 gap-3">{[['Verified source', ShieldCheck], ['Fresh inventory', Sprout], ['COD ordering', ShoppingBag], ['Tracked delivery', Route]].map(([label, Icon]) => <div key={label} className="flex items-center gap-2 rounded-xl bg-black/15 p-3 text-xs font-bold text-white/70"><Icon size={16} className="text-mint" />{label}</div>)}</div>
              </div>
            </motion.div>
          </div>
        </section>

        <section id="marketplace" className="relative mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-28">
          <motion.div animate={{ y: [0, -18, 0], rotate: [0, 4, 0] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} className="pointer-events-none absolute right-10 top-16 hidden h-24 w-24 rounded-[2rem] border border-leaf/10 bg-mint/20 lg:block" />
          <motion.div variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true }} className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-leaf">Live marketplace</p><h2 className="mt-2 max-w-3xl font-display text-3xl font-bold sm:text-4xl">Fertilizer ready for your next growing season.</h2></div></motion.div>
          {message && <div className="mt-6"><Notice tone="success">{message}</Notice></div>}
          {!isBuyer ? <GuestMarketplaceCard /> : stockResource.error ? <div className="mt-8"><Notice tone="warning">{stockResource.error}</Notice></div> : stockResource.loading ? <Panel className="mt-8 p-6">Loading live fertilizer inventory...</Panel> : products.length ? <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }} className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{products.map((product, index) => <ProductCard key={product.id} product={product} index={index} onBuy={buy} />)}</motion.div> : <Panel className="mt-8"><EmptyState icon={Sprout} title="Fresh batches are being prepared" description="Available fertilizer inventory will appear here." /></Panel>}
        </section>

        {isBuyer && <><section id="buyer-reviews" className="border-y border-ink/[0.06] bg-white/70"><div className="mx-auto max-w-7xl px-5 py-20 lg:px-8"><Marketplace embedded /></div></section><section id="orders" className="mx-auto max-w-7xl px-5 py-20 lg:px-8"><OrderTracking buyer /></section><section id="recommendations" className="border-y border-ink/[0.06] bg-white/70"><div className="mx-auto max-w-7xl px-5 py-20 lg:px-8"><Recommendations /></div></section><BuyerNotifications /><section id="buyer-profile" className="border-t border-ink/[0.06] bg-white/70"><div className="mx-auto max-w-7xl px-5 py-20 lg:px-8"><Profile /></div></section></>}

        <WorkflowJourney />
      </main>
      <footer className="bg-[#0c2418] px-5 py-10 text-white"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 sm:flex-row"><p className="font-display font-bold">VeggieLoop</p><p className="text-sm text-white/45">Circular waste. Traceable fertilizer. Healthier growing.</p></div></footer>
      <AnimatePresence>{selected && <OrderDialog product={selected} close={() => setSelected(null)} placed={placed} />}</AnimatePresence>
      <Chatbot />
    </div>
  );
}
