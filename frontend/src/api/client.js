import axios from 'axios';

export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const client = axios.create({ baseURL: `${API_BASE}/api` });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('miq_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('miq_token');
      localStorage.removeItem('miq_user');
      if (!window.location.pathname.startsWith('/asset/')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export default client;
