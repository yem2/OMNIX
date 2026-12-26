'use client';
import { useEffect, useState } from 'react';
import { api } from './api';
import { E } from './endpoints';

/** UI affordance only; every protected admin API still enforces the role server-side. */
export function useAdminAccess(enabled: boolean) {
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let alive = true;
    setIsAdmin(false);
    if (enabled) api(E.adminAccess).then(() => { if (alive) setIsAdmin(true); }).catch(() => { if (alive) setIsAdmin(false); });
    return () => { alive = false; };
  }, [enabled]);
  return isAdmin;
}
