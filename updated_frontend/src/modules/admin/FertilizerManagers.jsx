import { useCallback, useState } from 'react';
import { Factory, Trash2 } from 'lucide-react';
import { fertilizerManagersApi, usersApi } from '../../api/api';
import { isValidPhone, phoneHelp, validateEmail, validatePassword } from '../../lib/validation';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Button, Field, Notice, PageHeader, Panel, inputClass } from '../../shared/ui';

export default function FertilizerManagers() {
  const loader = useCallback(() => usersApi.list(), []);
  const { data = [], error, reload } = useApiResource(loader);
  const managers = data.filter((user) => String(user.role).toLowerCase() === 'fertilizer_manager');
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '', password: '' });
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});

  const create = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Manager name is required.';
    if (!validateEmail(form.email)) nextErrors.email = 'Enter a valid email address.';
    if (!isValidPhone(form.phone)) nextErrors.phone = phoneHelp;
    if (!form.address.trim()) nextErrors.address = 'Address is required.';
    if (!validatePassword(form.password)) nextErrors.password = 'Use at least 8 characters containing both letters and numbers.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    try {
      await fertilizerManagersApi.create(form);
      setMessage('Manager account created. The manager can now login.');
      setForm({ name: '', email: '', phone: '', address: '', password: '' });
      setErrors({});
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  const remove = async (manager) => {
    if (!window.confirm(`Delete ${manager.name}?`)) return;
    try {
      await usersApi.delete(manager.id);
      reload();
    } catch (requestError) {
      setMessage(apiErrorMessage(requestError));
    }
  };

  return (
    <>
      <PageHeader eyebrow="Admin control" title="Fertilizer managers" description="Admin creates manager login accounts; managers cannot self-register." />
      {(error || message) && <div className="mb-4"><Notice tone={error ? 'warning' : 'info'}>{error || message}</Notice></div>}
      <Panel className="mb-5 max-w-3xl p-6">
        <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
          {['name', 'email', 'phone', 'address', 'password'].map((key) => (
            <Field key={key} error={errors[key]} className={key === 'address' ? 'sm:col-span-2' : ''} label={key.replaceAll('_', ' ')}>
              <input type={key === 'password' ? 'password' : key === 'email' ? 'email' : 'text'} maxLength={key === 'phone' ? 10 : undefined} className={inputClass} value={form[key]} onChange={(event) => { setForm({ ...form, [key]: key === 'phone' ? event.target.value.replace(/\D/g, '').slice(0, 10) : event.target.value }); setErrors({ ...errors, [key]: '' }); }} />
            </Field>
          ))}
          <div className="sm:col-span-2"><Button><Factory size={16} />Create manager account</Button></div>
        </form>
      </Panel>
      <div className="grid gap-3">
        {managers.map((manager) => (
          <Panel key={manager.id} className="flex justify-between gap-4 p-4">
            <div><b>{manager.name}</b><p className="text-xs text-slate-400">{manager.email} · {manager.phone} · {manager.is_active ? 'Active' : 'Inactive'}</p></div>
            <Button variant="danger" onClick={() => remove(manager)}><Trash2 size={15} />Delete</Button>
          </Panel>
        ))}
      </div>
    </>
  );
}
