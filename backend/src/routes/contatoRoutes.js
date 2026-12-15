const express = require('express');
const controller = require('../controllers/emailController');
const router = express.Router();

router.post('/', controller.enviarContato);

module.exports = router;
