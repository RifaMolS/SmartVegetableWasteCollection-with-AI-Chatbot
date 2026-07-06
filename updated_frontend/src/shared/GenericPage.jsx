import { roleNavigation, ROLE_LABELS } from '../data/appData';
import { EmptyState, PageHeader, Panel } from './ui';

export default function GenericPage({ active, role }) {
  const labels = Object.fromEntries(roleNavigation[role].map(([id, label]) => [id, label]));
  return <><PageHeader eyebrow={ROLE_LABELS[role]} title={labels[active] || 'Workspace'} description="This page is not available for the selected role." /><Panel><EmptyState title="Page unavailable" description="Choose an available workflow from the navigation." /></Panel></>;
}
