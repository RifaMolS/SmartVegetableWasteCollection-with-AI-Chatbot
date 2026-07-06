import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import DashboardLayout from '../layouts/DashboardLayout';
import AdminModule from '../modules/admin/AdminModule';
import DriverModule from '../modules/driver/DriverModule';
import FertilizerModule from '../modules/fertilizer/FertilizerModule';
import HelperModule from '../modules/helper/HelperModule';
import ProviderModule from '../modules/provider/ProviderModule';

const modules = {
  ADMIN: AdminModule,
  PROVIDER: ProviderModule,
  DRIVER: DriverModule,
  HELPER: HelperModule,
  FERTILIZER: FertilizerModule,
};

const sessionRole = (session) => {
  const user = session?.user || session;
  const role = String(user?.role || '').toUpperCase();
  const subRole = String(user?.sub_role || '').toUpperCase();
  if (role === 'WORKER' && ['DRIVER', 'HELPER'].includes(subRole)) return subRole;
  if (role === 'FERTILIZER_MANAGER') return 'FERTILIZER';
  return ['ADMIN', 'PROVIDER', 'FERTILIZER'].includes(role) ? role : null;
};

export default function DashboardRouter({ session, onSession }) {
  const [role] = useState(() => sessionRole(session));
  const [active, setActive] = useState('overview');
  const ActiveModule = modules[role];
  if (!ActiveModule) return null;

  return (
    <DashboardLayout role={role} active={active} setActive={setActive} session={session} onSession={onSession}>
      <AnimatePresence mode="wait">
        <motion.div key={`${role}-${active}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.2 }}>
          <ActiveModule active={active} setActive={setActive} />
        </motion.div>
      </AnimatePresence>
    </DashboardLayout>
  );
}
