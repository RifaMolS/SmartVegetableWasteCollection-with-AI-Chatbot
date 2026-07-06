import { useCallback, useState } from 'react';
import { Leaf, MessageSquare, ShoppingBag, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fertilizerReviewsApi, fertilizerStockApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Field, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

export default function Marketplace({ embedded = false }) {
  const loader = useCallback(() => fertilizerStockApi.list(), []);
  const { data: products = [], loading, error, reload } = useApiResource(loader);
  const [selected, setSelected] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [form, setForm] = useState({ rating: '5', comment: '' });
  const [message, setMessage] = useState('');

  const openReviews = async (product) => {
    setSelected(product);
    setMessage('');
    try {
      const response = await fertilizerReviewsApi.list(product.id);
      setReviews(response.data?.results || response.data || []);
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  const submitReview = async (event) => {
    event.preventDefault();
    try {
      await fertilizerReviewsApi.create(selected.id, { fertilizer: selected.id, rating: Number(form.rating), comment: form.comment.trim() });
      setForm({ rating: '5', comment: '' });
      setMessage('Review submitted.');
      await openReviews(selected);
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Buyer reviews" title="Ratings and product experiences" description="Explore live ratings and share your experience after buying fertilizer." action={!embedded && <Link to="/#marketplace" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-forest px-4 py-2 text-sm font-extrabold text-white"><ShoppingBag size={16} />Open storefront</Link>} />
      {(error || message) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || message}</Notice></div>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {loading ? <Panel className="p-5">Loading products...</Panel> : products.length ? products.map((product) => (
          <Panel key={product.id} className="overflow-hidden transition hover:-translate-y-1 hover:shadow-soft">
            <div className="relative h-40 overflow-hidden bg-[#d9eadc]"><img src={product.image || '/images/fertilizer-marketplace.png'} alt={product.name} className="h-full w-full object-cover transition duration-500 hover:scale-105" /><Leaf size={30} className="absolute bottom-3 right-3 text-white drop-shadow" /></div>
            <div className="p-5">
              <div className="flex justify-between gap-3"><div><p className="text-xs font-bold text-leaf">Fertilizer #{product.id}</p><h3 className="mt-1 font-display text-lg font-bold">{product.name}</h3></div><Badge tone={Number(product.quantity_kg) > 0 ? 'success' : 'warning'}>{product.quantity_kg} kg</Badge></div>
              <p className="mt-2 flex items-center gap-1 text-xs font-bold text-slate-500"><Star size={14} className="text-citrus" />{product.rating_average || 'No rating'} ({product.review_count || 0} reviews)</p>
              {product.description && <p className="mt-3 text-sm text-slate-500">{product.description}</p>}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2"><p className="font-display text-2xl font-bold">Rs {product.price_per_kg}<span className="text-xs text-slate-400">/kg</span></p><div className="flex gap-2"><Button variant="secondary" onClick={() => openReviews(product)}><MessageSquare size={15} />Reviews</Button><Link to="/#marketplace" className="inline-flex items-center gap-2 rounded-lg bg-forest px-4 py-2 text-sm font-extrabold text-white"><ShoppingBag size={16} />Buy</Link></div></div>
            </div>
          </Panel>
        )) : <Panel className="md:col-span-2 xl:col-span-3"><EmptyState title="No fertilizer stock" description="Available fertilizer products from Django will appear here." /></Panel>}
      </div>
      {selected && <Panel className="mt-6 p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase text-leaf">Buyer reviews</p><h2 className="font-display text-2xl font-bold">{selected.name}</h2></div><Button variant="secondary" onClick={() => setSelected(null)}>Close</Button></div><form onSubmit={submitReview} className="mt-5 grid gap-3 md:grid-cols-[140px_1fr_auto] md:items-end"><Field label="Rating"><select className={inputClass} value={form.rating} onChange={(event) => setForm({ ...form, rating: event.target.value })}>{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} stars</option>)}</select></Field><Field label="Comment"><input className={inputClass} value={form.comment} onChange={(event) => setForm({ ...form, comment: event.target.value })} /></Field><Button><Star size={15} />Submit review</Button></form><div className="mt-5 grid gap-3">{reviews.length ? reviews.map((review) => <div key={review.id} className="rounded-xl bg-cream p-4"><div className="flex justify-between gap-3"><b>{review.buyer_details?.name || 'Buyer'}</b><Badge tone="success">{review.rating} / 5</Badge></div>{review.comment && <p className="mt-2 text-sm text-slate-500">{review.comment}</p>}</div>) : <EmptyState title="No reviews yet" description="Be the first buyer to review this fertilizer." />}</div></Panel>}
    </>
  );
}
