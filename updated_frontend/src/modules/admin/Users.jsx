import { useCallback } from 'react';
import { RefreshCw, Trash2, UsersRound } from 'lucide-react';
import { usersApi } from '../../api/api';
import useApiResource, { apiErrorMessage } from '../../shared/useApiResource';
import { Badge, Button, EmptyState, Notice, PageHeader, Panel } from '../../shared/ui';

export default function Users() {
  const loader = useCallback(() => usersApi.list(), []);
  const { data: users = [], loading, error, reload } = useApiResource(loader);
  const visibleUsers = users.filter((user) => String(user.role).toLowerCase() !== 'admin' && !user.is_staff);
  const remove = async (user) => {
    if (!window.confirm(`Delete ${user.name || user.email}? This cannot be undone.`)) return;
    try { await usersApi.delete(user.id); reload(); } catch (requestError) { window.alert(apiErrorMessage(requestError)); }
  };
  return (
    <>
      <PageHeader eyebrow="Admin control" title="All users" description="View and manage registered non-admin accounts through the Django API." action={<Button variant="secondary" onClick={reload}><RefreshCw size={16} />Refresh</Button>} />
      {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}
      <Panel className="overflow-x-auto">
        {loading ? <p className="p-6">Loading users...</p> : visibleUsers.length ? <table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-cream"><tr><th className="p-4">ID</th><th>User</th><th>Role</th><th>Phone</th><th>Status</th><th>Availability</th><th>Action</th></tr></thead><tbody>{visibleUsers.map((user) => <tr key={user.id} className="border-t border-ink/[0.06]"><td className="p-4">{user.id}</td><td><b>{user.name}</b><p className="text-xs text-slate-400">{user.email}</p></td><td>{user.role}{user.sub_role ? ` / ${user.sub_role}` : ''}</td><td>{user.phone || '-'}</td><td><Badge tone={user.is_active ? 'success' : 'warning'}>{user.is_active ? 'Active' : 'Pending'}</Badge></td><td>{String(user.role).toLowerCase() === 'worker' ? <Badge tone={user.is_available ? 'success' : 'warning'}>{user.is_available ? 'Available' : 'Unavailable'}</Badge> : '-'}</td><td><Button variant="danger" onClick={() => remove(user)}><Trash2 size={15} />Delete</Button></td></tr>)}</tbody></table> : <EmptyState icon={UsersRound} title="No users found" description="Registered non-admin users will appear here." />}
      </Panel>
    </>
  );
}
