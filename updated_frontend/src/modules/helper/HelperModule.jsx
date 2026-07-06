import GenericPage from '../../shared/GenericPage';
import Overview from '../../shared/Overview';
import VerificationHistory from './VerificationHistory';
import WasteVerification from './WasteVerification';
import Profile from '../../shared/Profile';
import Leaves from '../../shared/Leaves';

export default function HelperModule({ active, setActive }) {
  if (active === 'overview') return <Overview role="HELPER" setActive={setActive} />;
  if (active === 'verification') return <WasteVerification />;
  if (active === 'history') return <VerificationHistory />;
  if (active === 'leaves') return <Leaves />;
  if (active === 'profile') return <Profile />;
  return <GenericPage active={active} role="HELPER" />;
}
