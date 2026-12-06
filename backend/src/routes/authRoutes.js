const express = require('express');
const authController = require('../controllers/authController');
const authMiddleware = require('../middlewares/authMiddleware');

const router = express.Router();

// -- Rotas públicas --
// Cadastro /auth/register
router.post('/register', authController.register);
// Login /auth/login
router.post('/login', authController.login);

// -- Rota protegida --
router.get('/me', authMiddleware, authController.me);

module.exports = router;
