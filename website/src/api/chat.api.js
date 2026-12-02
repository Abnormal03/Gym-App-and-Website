import { api, clean } from './client';

export const chatApi = {
  threads: () => api.get('/api/chats'),
  messages: (threadId, params) => api.get(`/api/chats/${threadId}/messages`, clean(params)),
  send: (threadId, body) => api.post(`/api/chats/${threadId}/messages`, { body }),
  sendVideo: (threadId, videoUrl, body = '') => api.post(`/api/chats/${threadId}/messages`, { type: 'VIDEO', videoUrl, body }),
  reportVideo: (threadId, messageId, body) => api.post(`/api/chats/${threadId}/messages/${messageId}/report`, body),
  markRead: (threadId) => api.post(`/api/chats/${threadId}/read`),
};
