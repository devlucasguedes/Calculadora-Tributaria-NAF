const express = require('express');
const profissaoController = require('../controllers/profissaoController');
const router = express.Router();

router.get('/', profissaoController.listar);

module.exports = router;
