import GenericPage from '../../shared/GenericPage';
import Overview from '../../shared/Overview';
import AssignedPickups from './AssignedPickups';
import FertilizerDeliveries from './FertilizerDeliveries';
import Profile from '../../shared/Profile';
import Leaves from '../../shared/Leaves';

export default function DriverModule({ active, setActive }) {
  if (active === 'overview') return <Overview role="DRIVER" setActive={setActive} />;
  if (active === 'pickups') return <AssignedPickups />;
  if (active === 'deliveries') return <FertilizerDeliveries />;
  if (active === 'leaves') return <Leaves />;
  if (active === 'profile') return <Profile />;
  return <GenericPage active={active} role="DRIVER" />;
}
