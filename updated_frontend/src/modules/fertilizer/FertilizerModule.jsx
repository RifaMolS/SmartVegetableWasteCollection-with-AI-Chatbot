import GenericPage from '../../shared/GenericPage';
import Overview from '../../shared/Overview';
import BuyerOrders from './BuyerOrders';
import Inventory from './Inventory';
import ProductionBatches from './ProductionBatches';
import ReceivedWaste from './ReceivedWaste';
import Profile from '../../shared/Profile';
import SupportTickets from '../../shared/SupportTickets';

export default function FertilizerModule({ active, setActive }) {
  if (active === 'overview') return <Overview role="FERTILIZER" setActive={setActive} />;
  if (active === 'received-waste') return <ReceivedWaste />;
  if (active === 'production') return <ProductionBatches />;
  if (active === 'inventory') return <Inventory />;
  if (active === 'orders') return <BuyerOrders />;
  if (active === 'support') return <SupportTickets />;
  if (active === 'profile') return <Profile />;
  return <GenericPage active={active} role="FERTILIZER" />;
}
