import { create } from 'zustand';
import { api } from '../lib/api';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => void;
  hydrate: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('rt_token'),
  loading: true,

  login: async (email, password) => {
    const { user, token } = await api.login({ email, password });
    localStorage.setItem('rt_token', token);
    set({ user, token });
  },

  register: async (email, name, password) => {
    const { user, token } = await api.register({ email, name, password });
    localStorage.setItem('rt_token', token);
    set({ user, token });
  },

  logout: () => {
    localStorage.removeItem('rt_token');
    set({ user: null, token: null });
  },

  hydrate: async () => {
    const token = localStorage.getItem('rt_token');
    if (!token) {
      set({ loading: false });
      return;
    }
    try {
      const { user } = await api.me();
      set({ user, token, loading: false });
    } catch {
      localStorage.removeItem('rt_token');
      set({ user: null, token: null, loading: false });
    }
  }
}));
