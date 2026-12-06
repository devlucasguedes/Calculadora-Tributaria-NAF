const express = require('express');
const { consultarAno } = require('../controllers/parametroController');
const router = express.Router();
router.get('/', consultarAno);
module.exports = router;
