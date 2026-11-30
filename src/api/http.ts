import axios from 'axios';

export const http = axios.create({
  baseURL: `${import.meta.env.BASE_URL}api`,
  withCredentials: true,
  headers: { Accept: 'application/json' },
});

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data: unknown = error.response?.data;
    if (typeof data === 'string' && data) return data;
    if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') return data.message;
    return error.message;
  }
  return error instanceof Error ? error.message : 'Неизвестная ошибка запроса';
}
