export type CommunityAuthor = { id: number; name: string; photoUrl?: string | null };
export type CommunityPost = {
  id: number; author: CommunityAuthor; text: string; images: { url: string }[];
  likeCount: number; commentCount: number; likedByMe: boolean; createdAt: string; isMine?: boolean;
};
export type CommunityComment = {
  id: number; text: string; author: CommunityAuthor; createdAt: string; isMine: boolean;
};
