import { create } from "zustand";
import apiRequest from "./apiRequest";

export const useNotificationStore = create((set) => ({
  number: 0,
  fetch: async () => {
    try {
      const res = await apiRequest("/users/notification");
      set({ number: res.data });
    } catch {
      // Nobody awaits this — it's fired from Navbar's effect — so a
      // rejection here escaped as an unhandled promise rejection, which is
      // exactly what a signed-out or idle-expired session produces (401)
      // on every page load. The badge simply keeps whatever count it had.
    }
  },
  decrease: () => {
    set((prev) => ({ number: prev.number - 1 }));
  },
  reset: () => {
    set({ number: 0 });
  },
}));
