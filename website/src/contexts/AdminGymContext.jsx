import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { adminApi } from '../api/admin.api';

const AdminGymContext = createContext(null);

/**
 * Load gyms from the authenticated admin endpoint so pending gyms remain visible to their owner.
 */
export function AdminGymProvider({ children }) {
  const [state, setState] = useState({ gyms: [], loading: true, error: null });
  const [selectedId, setSelectedId] = useState(null);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const mine = await adminApi.gyms();
      setState({ gyms: mine, loading: false, error: null });
      setSelectedId((cur) => (mine.some((g) => String(g.id) === String(cur)) ? cur : mine[0]?.id ?? null));
    } catch (error) {
      setState((s) => ({ ...s, loading: false, error }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const value = useMemo(
    () => ({
      ...state,
      gym: state.gyms.find((g) => String(g.id) === String(selectedId)) || null,
      selectGym: setSelectedId,
      reload: load,
    }),
    [state, selectedId, load],
  );
  return <AdminGymContext.Provider value={value}>{children}</AdminGymContext.Provider>;
}

export function useAdminGym() {
  const ctx = useContext(AdminGymContext);
  if (!ctx) throw new Error('useAdminGym must be used inside AdminGymProvider');
  return ctx;
}
