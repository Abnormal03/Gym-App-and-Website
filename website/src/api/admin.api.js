import { api, clean } from './client';

export const adminApi = {
dashboard: async (gymId) =>
(await api.get('/api/admin/dashboard', gymId ? { gymId } : undefined)).data,

website: async () => api.get('/api/admin/website'),
updateWebsite: async (body) => (await api.patch('/api/admin/website', body)).website,
publishWebsite: async (gymId, websitePublished) =>
  (await api.patch(`/api/admin/website/gyms/${gymId}`, { websitePublished })).gym,

profile: async () =>
(await api.get('/api/admin/profile')).admin,

updateProfile: async (body) =>
(await api.patch('/api/admin/profile', body)).admin,

// Load gyms belonging to the authenticated admin.
gyms: async () => {
const result = await api.get('/api/admin/gyms');

if (Array.isArray(result)) {
  return result;
}

return result?.gyms || [];

},
trainerPartnerships: async (gymId, status) => (await api.get(`/api/admin/gyms/${gymId}/trainer-partnerships`, clean({ status }))).partnerships || [],
setIndependentTrainerFee: (gymId, independentTrainerSessionFee) => api.patch(`/api/admin/gyms/${gymId}/trainer-fee`, { independentTrainerSessionFee }),
decideTrainerPartnership: (id, approved) => api.post(`/api/admin/trainer-partnerships/${id}/${approved ? 'approve' : 'reject'}`),
proposeTrainerPartnershipFee: (id, proposedSessionFee) => api.post(`/api/admin/trainer-partnerships/${id}/fee-proposal`, { proposedSessionFee }),
acceptTrainerPartnershipFee: (id) => api.post(`/api/admin/trainer-partnerships/${id}/accept-fee`),
// Load members, optionally filtered by the selected gym ID.
users: async (gymId) => {
const params = gymId ? { gymId } : undefined;

const result = await api.get('/api/admin/users', params);

if (Array.isArray(result)) {
  return result;
}

return result?.users || [];

},

deleteUser: (id) =>
api.delete(`/api/admin/users/${id}`),

// Staff
staffList: (params) =>
api.get('/api/admin/staff', clean(params)),

staffCreate: (body) =>
api.post('/api/admin/staff', body),

staffUpdate: (id, body) =>
api.patch(`/api/admin/staff/${id}`, body),

staffResetPassword: (id) =>
api.post(`/api/admin/staff/${id}/reset-password`),

// Payout requests
payouts: (status, gymId) =>
api.get('/api/admin/payouts', clean({ status, gymId })),
gymLedger: (gymId) => api.get('/api/admin/gym-ledger', { gymId }),
requestGymPayout: (gymId) => api.post('/api/admin/payouts/request', { gymId }),

markPaid: (id, body) =>
api.post(`/api/admin/payouts/${id}/mark-paid`, body),

reject: (id, body) =>
api.post(`/api/admin/payouts/${id}/reject`, body),
};
