import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { profileApi } from '../api/api';
import { isValidPhone, phoneHelp, validateEmail } from '../lib/validation';
import { apiErrorMessage } from './useApiResource';
import { Button, Field, Notice, PageHeader, Panel, inputClass } from './ui';

export default function Profile() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { profileApi.get().then(({ data }) => setForm(data)).catch((e) => setError(apiErrorMessage(e))); }, []);
  const submit = async (event) => {
    event.preventDefault();
    setError(''); setMessage('');
    if (!form.name?.trim() || !validateEmail(form.email) || !isValidPhone(form.phone)) {
      setError(`Enter a name, valid email, and ${phoneHelp.toLowerCase()}`);
      return;
    }
    try {
      const { data } = await profileApi.update({ name: form.name, email: form.email, phone: form.phone, address: form.address });
      setForm(data); setMessage('Profile updated successfully.');
    } catch (e) { setError(apiErrorMessage(e)); }
  };
  const toggleAvailability = async () => {
    setError(''); setMessage('');
    try {
      const { data } = await profileApi.availability(!form.is_available);
      setForm((current) => ({ ...current, ...data }));
      setMessage(`Availability changed to ${data.is_available ? 'available' : 'unavailable'}.`);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    }
  };
  const worker = String(form.role).toLowerCase() === 'worker';
  return <><PageHeader eyebrow="Account" title="My profile" description="View and update your personal contact information." />{message && <div className="mb-4"><Notice tone="success">{message}</Notice></div>}{error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}{worker && <Panel className="mb-5 flex max-w-2xl items-center justify-between gap-4 p-5"><div><p className="font-display font-bold">Work availability</p><p className="text-sm text-slate-500">Admin uses this status when assigning pickups and deliveries.</p></div><Button variant={form.is_available ? 'secondary' : 'primary'} onClick={toggleAvailability}>{form.is_available ? 'Set unavailable' : 'Set available'}</Button></Panel>}<Panel className="max-w-2xl p-6"><form onSubmit={submit} className="grid gap-5 sm:grid-cols-2"><Field label="Full name"><input className={inputClass} value={form.name || ''} onChange={(e) => setForm({...form,name:e.target.value})} /></Field><Field label="Email"><input type="email" className={inputClass} value={form.email || ''} onChange={(e) => setForm({...form,email:e.target.value})} /></Field><Field label="Phone number" hint={phoneHelp}><input maxLength="10" className={inputClass} value={form.phone || ''} onChange={(e) => setForm({...form,phone:e.target.value.replace(/\D/g,'').slice(0,10)})} /></Field><Field label="Role"><input disabled className={inputClass} value={`${form.role || ''}${form.sub_role ? ` / ${form.sub_role}` : ''}`} /></Field><Field className="sm:col-span-2" label="Address"><textarea rows="3" className={inputClass} value={form.address || ''} onChange={(e) => setForm({...form,address:e.target.value})} /></Field><div className="sm:col-span-2"><Button><Save size={16} />Save profile</Button></div></form></Panel></>;
}
