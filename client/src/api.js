import axios from 'axios';

export const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:1234';

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

let onUnauthorized = null;

export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export const isCredentialCheck = (config = {}) => {
  const url = config.url || '';
  const method = (config.method || 'get').toLowerCase();
  return (url === '/auth' && method === 'post') || url.startsWith('/reset-password');
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 && onUnauthorized && !isCredentialCheck(error.config)) {
      onUnauthorized();
    }
    return Promise.reject(error);
  }
);

export default api;
