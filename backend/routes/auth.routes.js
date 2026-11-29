const express = require('express');
const { register, login, adminLogin, superAdminLogin, providerLogin, staffLogin, changePassword, me, registerTrainer } = require('../controllers/auth.controller.js');
const { authenticateAllowingPasswordChange } = require('../middleware/gym.middleware.js');

const router = express.Router();

router.post('/register', register);
router.post('/trainer/register', registerTrainer);
router.post('/login', login);
router.post('/admin/login', adminLogin);
router.post('/super-admin/login', superAdminLogin);


//version 2
router.post('/provider/login', providerLogin);
router.post('/staff/login', staffLogin);
router.post('/change-password', authenticateAllowingPasswordChange, changePassword);
router.get('/me', authenticateAllowingPasswordChange, me);

module.exports = router;
