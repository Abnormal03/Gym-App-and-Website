import api from './api';
import { CommunityComment, CommunityPost } from '../types/community.types';

type Envelope<T> = { data: T; error: unknown };
const body = <T,>(value: unknown): T => ((value as Envelope<T>)?.data ?? value) as T;

export const communityService = {
  async posts(cursor?: string) {
    return body<{ posts: CommunityPost[]; nextCursor: string | null }>(await api.get('/community/posts', { params: { cursor, limit: 15 } }));
  },
  async createPost(text: string, imageUrls: string[]) {
    return body<{ post: CommunityPost }>(await api.post('/community/posts', { text, imageUrls }));
  },
  async updatePost(postId: number, text: string, imageUrls: string[]) {
    return body<{ post: CommunityPost }>(await api.patch(`/community/posts/${postId}`, { text, imageUrls }));
  },
  async comments(postId: number, cursor?: string) {
    return body<{ comments: CommunityComment[]; nextCursor: string | null }>(await api.get(`/community/posts/${postId}/comments`, { params: { cursor, limit: 30 } }));
  },
  async createComment(postId: number, text: string) {
    return body<{ comment: CommunityComment }>(await api.post(`/community/posts/${postId}/comments`, { text }));
  },
  async like(postId: number) {
    return body<{ liked: boolean; likeCount: number }>(await api.post(`/community/posts/${postId}/like`));
  },
  async reportPost(postId: number, reason: string) {
    return body<{ report: unknown }>(await api.post(`/community/posts/${postId}/report`, { reason }));
  },
  async reportComment(commentId: number, reason: string) {
    return body<{ report: unknown }>(await api.post(`/community/comments/${commentId}/report`, { reason }));
  },
  async deletePost(postId: number) { return body(await api.delete(`/community/posts/${postId}`)); },
  async deleteComment(commentId: number) { return body(await api.delete(`/community/comments/${commentId}`)); },
};
