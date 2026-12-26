import axios from 'axios';

export const API_URL =
  import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 240000,
  withCredentials: true,
});

export const auditApi = {
  health: () => api.get('/health'),
  allowAsk: (id) => api.post(`/audits/${id}/ask-consent`, { askConsent: true }),
  createSession: (aiConsent = false) => api.post('/audits', { aiConsent }),
  createDemoSession: () => api.post('/audits/demo'),
  getSession: (id) => api.get(`/audits/${id}`),
  uploadDocuments: (id, formData, onUploadProgress) =>
    api.post(`/audits/${id}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    }),
  setDocumentType: (id, docId, documentType) =>
    api.patch(`/audits/${id}/documents/${docId}`, { documentType }),
  extractData: (id) => api.post(`/audits/${id}/extract`),
  getExtractedData: (id) => api.get(`/audits/${id}/extracted-data`),
  updateExtractedData: (id, payload) => api.put(`/audits/${id}/extracted-data`, payload),
  analyzeAudit: (id) => api.post(`/audits/${id}/analyze`),
  getFindings: (id) => api.get(`/audits/${id}/findings`),
  generateExplanations: (id, language = 'en') => api.post(`/audits/${id}/explanation`, { language }),
  list: () => api.get('/audits'),
  suggestMedicines: (q, mode = 'smart') => api.get('/medicines/suggest', { params: { q, mode } }),
  discoverMedicines: (params) => api.get('/medicines/discover', { params }),
  getMedicineProfile: (params) => api.get('/medicines/profile', { params }),
  getMedicineCoverage: () => api.get('/medicines/coverage'),
  scanMedicinePackage: (formData) =>
    api.post('/medicines/scan', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  requestMedicine: (body) => api.post('/medicines/requests', body),
  listMedicineRequests: () => api.get('/medicines/requests'),
  searchMedicines: (params) => api.get('/medicines/search', { params }),
  identifyMedicine: (q) => api.get('/medicines/identify', { params: { q } }),
  compareMedicine: (params) => api.get('/medicines/compare', { params }),
  addQuote: (body) => api.post('/medicines/quotes', body),
  deleteQuote: (id) => api.delete(`/medicines/quotes/${id}`),
  remove: (id) => api.delete(`/audits/${id}`),
  getEvidence: (id) => api.get(`/audits/${id}/evidence`),
  documentFileUrl: (id, docId) => `${API_URL}/audits/${id}/documents/${docId}/file`,
  ask: (id, question) => api.post(`/audits/${id}/ask`, { question }),
  generateLetter: (id) => api.post(`/audits/${id}/dispute-letter`),
  downloadLetterPdf: (id, letterText) =>
    api.post(`/audits/${id}/dispute-letter`, { downloadPdf: true, letterText }, { responseType: 'blob' }),
  getReportDownloadUrl: (id) => `${API_URL}/audits/${id}/report`,
};

export default api;

export const authApi = {
  me: () => api.get('/auth/me', { timeout: 8000 }),
  login: (b) => api.post('/auth/login', b),
  register: (b) => api.post('/auth/register', b),
  logout: () => api.post('/auth/logout'),
};
