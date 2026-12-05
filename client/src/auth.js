import api from './api';
import { flushAllKeystrokes } from './hooks/useKeystrokeCapture';

export const clearCodeDrafts = () => {
  try {
    Object.keys(window.localStorage)
      .filter((key) => key.startsWith('sbc:code:'))
      .forEach((key) => window.localStorage.removeItem(key));
  } catch {
  }
};

export const logout = async () => {
  await flushAllKeystrokes();
  const response = await api.delete('/auth');
  clearCodeDrafts();
  return response.data.logout === true;
};
