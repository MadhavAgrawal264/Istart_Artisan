/**
 * ARTISAN ADMIN PORTAL — Reactive State Store Hook
 */

import type { AdminUser } from "../types/index.ts";
import { authService } from "../services/authService.ts";

export interface AdminPortalState {
  admin: AdminUser | null;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
}

type Listener = (state: AdminPortalState) => void;

const listeners = new Set<Listener>();

const state: AdminPortalState = {
  admin: null,
  sidebarCollapsed: false,
  mobileNavOpen: false,
};

export function useAdminState() {
  function getState(): AdminPortalState {
    return { ...state };
  }

  function refreshAuth(): AdminUser | null {
    state.admin = authService.getCurrentAdmin();
    notify();
    return state.admin;
  }

  function setAdmin(admin: AdminUser | null): void {
    state.admin = admin;
    notify();
  }

  function toggleSidebar(): void {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    notify();
  }

  function setMobileNavOpen(open: boolean): void {
    state.mobileNavOpen = open;
    notify();
  }

  function subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function notify(): void {
    const snap = getState();
    listeners.forEach((fn) => fn(snap));
  }

  return {
    getState,
    refreshAuth,
    setAdmin,
    toggleSidebar,
    setMobileNavOpen,
    subscribe,
  };
}
