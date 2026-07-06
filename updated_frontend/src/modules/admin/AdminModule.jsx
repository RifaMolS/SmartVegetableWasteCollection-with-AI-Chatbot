import GenericPage from '../../shared/GenericPage';
import Overview from '../../shared/Overview';
import FertilizerManagers from './FertilizerManagers';
import OrdersDelivery from './OrdersDelivery';
import PickupAssignments from './PickupAssignments';
import ProviderWages from './ProviderWages';
import Reports from './Reports';
import VegetablePricing from './VegetablePricing';
import WorkerApprovals from './WorkerApprovals';
import Users from './Users';
import Discrepancies from './Discrepancies';
import SupportTickets from '../../shared/SupportTickets';
import Leaves from '../../shared/Leaves';

export default function AdminModule({ active, setActive }) {
  if (active === 'overview') return <Overview role="ADMIN" setActive={setActive} />;
  if (active === 'workers') return <WorkerApprovals />;
  if (active === 'leaves') return <Leaves manager />;
  if (active === 'users') return <Users />;
  if (active === 'discrepancies') return <Discrepancies />;
  if (active === 'support') return <SupportTickets manager />;
  if (active === 'fertilizer-managers') return <FertilizerManagers />;
  if (active === 'pricing') return <VegetablePricing />;
  if (active === 'assignments') return <PickupAssignments />;
  if (active === 'orders') return <OrdersDelivery />;
  if (active === 'wages') return <ProviderWages />;
  if (active === 'reports') return <Reports />;
  return <GenericPage active={active} role="ADMIN" />;
}
