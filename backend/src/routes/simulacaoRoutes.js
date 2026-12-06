const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const controller = require('../controllers/simulacaoController');
const router = express.Router();

router.use(authMiddleware);
router.get('/', controller.listar);
router.get('/:id', controller.consultar);
router.delete('/:id', controller.excluir);

module.exports = router;
