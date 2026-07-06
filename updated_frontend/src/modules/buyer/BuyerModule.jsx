import GenericPage from '../../shared/GenericPage';
import Overview from '../../shared/Overview';
import Marketplace from './Marketplace';
import MyOrders from './MyOrders';
import Recommendations from './Recommendations';
import Profile from '../../shared/Profile';

export default function BuyerModule({ active, setActive }) {
  if (active === 'overview') return <Overview role="BUYER" setActive={setActive} />;
  if (active === 'marketplace') return <Marketplace />;
  if (active === 'orders') return <MyOrders />;
  if (active === 'recommendations') return <Recommendations />;
  if (active === 'profile') return <Profile />;
  return <GenericPage active={active} role="BUYER" />;
}
