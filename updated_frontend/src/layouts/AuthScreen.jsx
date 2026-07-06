import { useMemo, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Leaf, Loader2, Recycle, ShieldCheck, Sparkles, Sprout } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/api';
import { isValidPhone, phoneHelp, validateEmail, validatePassword } from '../lib/validation';
import { Button, Field, Notice, inputClass } from '../shared/ui';

const roles = [
  ['PROVIDER', 'Waste Provider'],
  ['BUYER', 'Buyer'],
  ['WORKER', 'Worker'],
];

export default function AuthScreen({ mode, onSession }) {
  const register = mode === 'register';
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverMessage, setServerMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    password: '',
    role: 'PROVIDER',
    worker_role: 'DRIVER',
  });

  const title = useMemo(() => register ? 'Create your account' : 'Welcome back', [register]);

  const setValue = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  const validate = () => {
    const next = {};
    if (register && !form.name.trim()) next.name = 'Full name is required.';
    if (!validateEmail(form.email)) next.email = 'Enter a valid email address.';
    if (register && !isValidPhone(form.phone)) next.phone = phoneHelp;
    if (register && !form.location.trim()) next.location = 'Location is required.';
    if (!validatePassword(form.password)) next.password = 'Use at least 8 characters with letters and numbers.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    setServerMessage('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      const registrationPayload = {
        email: form.email,
        password: form.password,
        name: form.name,
        phone: form.phone || null,
        role: form.role.toLowerCase(),
        sub_role: form.role === 'WORKER' ? form.worker_role.toLowerCase() : null,
        address: form.location || null,
      };
      const response = register
        ? await authApi.register(registrationPayload)
        : await authApi.login({ email: form.email, password: form.password });
      if (register) {
        setServerMessage(form.role === 'WORKER'
          ? 'Registration successful. Your worker account is waiting for admin approval.'
          : 'Registration successful. You can now login with your account.');
        setTimeout(() => navigate('/login'), 900);
        return;
      }
      const session = response.data;
      const user = session?.user || session;
      const isWorker = String(user?.role || '').toLowerCase() === 'worker';
      // Django rejects inactive users before issuing a token. Only apply this
      // extra guard when the login response explicitly includes false.
      if (isWorker && user?.is_active === false) {
        localStorage.removeItem('veggieloop_session');
        setServerMessage('Your worker account is waiting for admin approval. You cannot login yet.');
        return;
      }
      localStorage.setItem('veggieloop_session', JSON.stringify(session));
      onSession?.(session);
      navigate(String(user?.role || '').toLowerCase() === 'buyer' ? '/' : '/app');
    } catch (error) {
      const data = error.response?.data;
      const backendMessage = typeof data === 'object' && data
        ? Object.entries(data).map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(' ') : messages}`).join(' ')
        : '';
      const networkMessage = !error.response
        ? `Browser could not reach ${error.config?.baseURL || 'the Django API'}${error.config?.url || ''}. Error: ${error.code || error.message}.`
        : '';
      setServerMessage(data?.detail || data?.message || backendMessage || networkMessage || 'The Django API is not available. Please check the server connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-background relative min-h-screen overflow-hidden bg-[#081b12] p-4 text-ink sm:p-8">
      <div
        className="auth-background-image absolute inset-0"
        style={{ backgroundImage: "linear-gradient(120deg, rgba(5, 24, 15, 0.94), rgba(11, 54, 34, 0.72)), url('/images/carousel-harvest.png')" }}
      />
      <div className="auth-background-grid absolute inset-0" />
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />
      <div className="auth-glow auth-glow-three" />
      <div className="auth-ring auth-ring-one" />
      <div className="auth-ring auth-ring-two" />
      <div className="auth-float auth-float-one"><Leaf size={22} /></div>
      <div className="auth-float auth-float-two"><Sprout size={24} /></div>
      <div className="auth-float auth-float-three"><Recycle size={22} /></div>
      <div className="auth-float auth-float-four"><Sparkles size={20} /></div>

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl overflow-hidden rounded-2xl border border-white/20 bg-white/95 shadow-[0_35px_100px_rgba(0,0,0,.38)] backdrop-blur-xl lg:grid-cols-[.8fr_1.2fr]">
        <aside className="relative hidden overflow-hidden bg-forest p-10 text-white lg:flex lg:flex-col">
          <div className="auth-aside-image absolute inset-0" style={{ backgroundImage: "url('/images/carousel-collection.png')" }} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b2b1c] via-[#164c36]/75 to-[#164c36]/45" />
          <div className="absolute inset-0 hero-grid opacity-20" />
          <div className="auth-pulse-ring absolute -right-28 top-16 h-64 w-64 rounded-full border border-mint/25" />
          <div className="auth-pulse-ring auth-pulse-ring-delay absolute -right-16 top-28 h-40 w-40 rounded-full border border-mint/20" />
          <Link to="/" className="relative flex items-center gap-2 font-display text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-lg bg-mint text-forest"><Leaf size={18} /></span>VeggieLoop</Link>
          <div className="relative mt-auto">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.15em] text-mint backdrop-blur-md"><Sparkles size={13} />Circular by design</div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-mint">One connected system</p>
            <h2 className="mt-3 font-display text-4xl font-bold">Every kilogram has a traceable journey.</h2>
            <div className="mt-8 grid gap-3">
              {['Verified collection quantities', 'Live notifications and delivery tracking', 'Transparent provider wage splitting'].map((text) => <div key={text} className="flex gap-3 text-sm font-semibold text-white/70"><ShieldCheck className="shrink-0 text-mint" size={18} />{text}</div>)}
            </div>
          </div>
        </aside>

        <main className="relative overflow-hidden p-6 sm:p-10 lg:p-14">
          <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-mint/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-44 w-44 rounded-full bg-citrus/10 blur-3xl" />
          <div className="relative">
          <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-forest"><ArrowLeft size={16} /> Back to home</Link>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-leaf">{register ? 'New network member' : 'Secure account access'}</p>
          <h1 className="mt-2 font-display text-3xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-slate-500">{register ? 'Providers and buyers get immediate access. Workers wait for admin approval.' : 'Admin accounts are created through Django superuser.'}</p>

          {serverMessage && <div className="mt-5"><Notice tone={serverMessage.startsWith('Registration successful') ? 'success' : 'warning'}>{serverMessage}</Notice></div>}
          <form onSubmit={submit} className="mt-7 grid gap-5">
            {register && (
              <>
                <div>
                  <span className="mb-2 block text-xs font-extrabold uppercase tracking-[0.1em] text-slate-500">Register as</span>
                  <div className="grid grid-cols-3 gap-2">
                    {roles.map(([value, label]) => <button type="button" key={value} onClick={() => setValue('role', value)} className={`rounded-lg border p-3 text-xs font-extrabold transition ${form.role === value ? 'border-leaf bg-mint/25 text-forest' : 'border-ink/10 text-slate-500 hover:border-leaf/40'}`}>{label}</button>)}
                  </div>
                </div>
                <Field label="Full name" error={errors.name}><input className={inputClass} value={form.name} onChange={(e) => setValue('name', e.target.value)} placeholder="Enter your full name" /></Field>
              </>
            )}
            <Field label="Email address" error={errors.email}><input className={inputClass} type="email" value={form.email} onChange={(e) => setValue('email', e.target.value)} placeholder="name@example.com" /></Field>
            {register && (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Phone number" error={errors.phone} hint={phoneHelp}><input className={inputClass} inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setValue('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9876543210" /></Field>
                <Field label="Location" error={errors.location}><input className={inputClass} value={form.location} onChange={(e) => setValue('location', e.target.value)} placeholder="Area or address" /></Field>
              </div>
            )}
            {register && form.role === 'WORKER' && (
              <div>
                <span className="mb-2 block text-xs font-extrabold uppercase tracking-[0.1em] text-slate-500">Worker sub-role</span>
                <div className="grid grid-cols-2 gap-2">
                  {['DRIVER', 'HELPER'].map((value) => <button type="button" key={value} onClick={() => setValue('worker_role', value)} className={`rounded-lg border p-3 text-xs font-extrabold ${form.worker_role === value ? 'border-leaf bg-mint/25 text-forest' : 'border-ink/10 text-slate-500'}`}>{value}</button>)}
                </div>
              </div>
            )}
            <Field label="Password" error={errors.password}>
              <div className="relative"><input className={`${inputClass} pr-11`} type={showPassword ? 'text' : 'password'} value={form.password} onChange={(e) => setValue('password', e.target.value)} placeholder="Letters and numbers, minimum 8 characters" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-slate-400">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
            </Field>
            <Button disabled={submitting} className="mt-2 w-full">{submitting && <Loader2 size={16} className="animate-spin" />}{register ? 'Create account' : 'Login'}</Button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-500">{register ? 'Already registered?' : 'Need an account?'} <Link className="font-extrabold text-forest" to={register ? '/login' : '/register'}>{register ? 'Login' : 'Register'}</Link></p>
          </div>
        </main>
      </div>
    </div>
  );
}
