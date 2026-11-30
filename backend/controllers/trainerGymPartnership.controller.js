const service = require('../services/trainerGymPartnership.service');
const { asyncHandler } = require('../utils/responses');

exports.mine = asyncHandler(async (req, res) => res.json({ success: true, partnerships: await service.listMine(req.auth.providerId) }));
exports.request = asyncHandler(async (req, res) => res.status(201).json({ success: true, partnership: await service.requestAccess(req.auth.providerId, req.params.gymId) }));
exports.list = asyncHandler(async (req, res) => res.json({ success: true, partnerships: await service.listForGym(req.auth.adminId, req.params.gymId, req.query.status) }));
exports.approve = asyncHandler(async (req, res) => res.json({ success: true, partnership: await service.decide(req.auth.adminId, req.params.id, 'ACTIVE') }));
exports.reject = asyncHandler(async (req, res) => res.json({ success: true, partnership: await service.decide(req.auth.adminId, req.params.id, 'REJECTED') }));
exports.updateFee = asyncHandler(async (req, res) => res.json({ success: true, gym: await service.setGymFee(req.auth.adminId, req.params.gymId, req.body.independentTrainerSessionFee) }));
exports.proposeFee = asyncHandler(async (req, res) => res.json({ success: true, partnership: await service.proposeFee(req.auth, req.params.id, req.body.proposedSessionFee) }));
exports.acceptFee = asyncHandler(async (req, res) => res.json({ success: true, partnership: await service.acceptFee(req.auth, req.params.id) }));
