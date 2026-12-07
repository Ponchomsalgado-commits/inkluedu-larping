import apiClient from './apiClient';

// Mutator de Orval: reutiliza el apiClient (interceptor + refresh compartido).
export const apiRequest = (config) => apiClient(config).then((res) => res.data);

export default apiRequest;
