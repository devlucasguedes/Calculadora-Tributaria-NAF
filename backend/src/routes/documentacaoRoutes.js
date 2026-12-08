const express = require('express');
const swaggerUi = require('swagger-ui-express');
const documento = require('../docs/openapi');

const router = express.Router();
router.get('/openapi.json', (req, res) => {
  res.set('Cache-Control', 'no-store').json(documento);
});
router.use('/docs', swaggerUi.serve, swaggerUi.setup(null, {
  customSiteTitle: 'API Calculadora Tributária NAF',
  swaggerOptions: {
    url: '/openapi.json',
    validatorUrl: null,
    persistAuthorization: false,
    displayRequestDuration: true,
    docExpansion: 'list',
  },
}));

module.exports = router;
