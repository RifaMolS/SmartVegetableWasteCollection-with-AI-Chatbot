import GenericPage from '../../shared/GenericPage';
import Overview from '../../shared/Overview';
import AddWasteRequest from './AddWasteRequest';
import Earnings from './Earnings';
import WasteRequests from './WasteRequests';
import QuantityReviews from './QuantityReviews';
import Profile from '../../shared/Profile';
import SupportTickets from '../../shared/SupportTickets';

export default function ProviderModule({ active, setActive }) {
  if (active === 'overview') return <Overview role="PROVIDER" setActive={setActive} />;
  if (active === 'add-waste') return <AddWasteRequest />;
  if (active === 'requests') return <WasteRequests />;
  if (active === 'earnings') return <Earnings />;
  if (active === 'quantity-reviews') return <QuantityReviews />;
  if (active === 'support') return <SupportTickets />;
  if (active === 'profile') return <Profile />;
  return <GenericPage active={active} role="PROVIDER" />;
}
