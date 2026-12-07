const express = require('express');
const { requireRole } = require('../middleware/auth.middleware');
const controller = require('../controllers/community.controller');
const router = express.Router();
const member = requireRole('MEMBER');

router.get('/posts', ...member, controller.listPosts);
router.post('/posts', ...member, controller.createPost);
router.patch('/posts/:postId', ...member, controller.updatePost);
router.delete('/posts/:postId', ...member, controller.deletePost);
router.get('/posts/:postId/comments', ...member, controller.listComments);
router.post('/posts/:postId/comments', ...member, controller.createComment);
router.post('/posts/:postId/like', ...member, controller.toggleLike);
router.post('/posts/:postId/report', ...member, controller.reportPost);
router.post('/comments/:commentId/report', ...member, controller.reportComment);
router.delete('/comments/:commentId', ...member, controller.deleteComment);

module.exports = router;
