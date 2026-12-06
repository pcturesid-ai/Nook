// Kode undangan supaya kasir bisa bergabung ke toko ini.
import { api } from './api.js';

export const getCode = () => api.rpc('join_code', {});
export const renewCode = () => api.rpc('renew_join_code', {});
