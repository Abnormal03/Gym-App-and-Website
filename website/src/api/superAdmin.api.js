import { api } from './client';
export const superAdminApi = {
  profile: () => api.get('/api/super-admin/profile'),
  registrations: (params = {}) => api.get('/api/super-admin/registrations', params),
  approve: (id, reason) => api.post(`/api/super-admin/registrations/${id}/approve`, reason ? { reason } : {}),
  reject: (id, reason) => api.post(`/api/super-admin/registrations/${id}/reject`, { reason }),
  trainerApplications: (params = {}) => api.get('/api/super-admin/trainer-applications', params),
  approveTrainer: (id) => api.post(`/api/super-admin/trainer-applications/${id}/approve`, {}),
  rejectTrainer: (id, reason) => api.post(`/api/super-admin/trainer-applications/${id}/reject`, { reason }),
  payouts: (params = {}) => api.get('/api/super-admin/payouts', params),
  markPayoutPaid: (id, body) => api.post(`/api/super-admin/payouts/${id}/mark-paid`, body),
  rejectPayout: (id, body) => api.post(`/api/super-admin/payouts/${id}/reject`, body),
};
