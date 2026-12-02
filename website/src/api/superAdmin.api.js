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
  payoutFeePolicy: () => api.get('/api/super-admin/payout-fee-policy'),
  updatePayoutFeePolicy: (saasPercent) => api.put('/api/super-admin/payout-fee-policy', { saasPercent }),
  refundReviews: () => api.get('/api/super-admin/refund-reviews'),
  videoReports: (params = {}) => api.get('/api/super-admin/video-reports', params),
  resolveVideoReport: (id, body) => api.post(`/api/super-admin/video-reports/${id}/resolve`, body),
  confirmRefund: (orderId, refundReference) => api.post(`/api/super-admin/refund-reviews/${orderId}/confirm`, refundReference ? { refundReference } : {}),
  markPayoutPaid: (id, body) => api.post(`/api/super-admin/payouts/${id}/mark-paid`, body),
  rejectPayout: (id, body) => api.post(`/api/super-admin/payouts/${id}/reject`, body),
};
