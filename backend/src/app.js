const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const calculoRoutes = require('./routes/calculoRoutes');
const healthRoutes = require('./routes/healthRoutes');
const profissaoRoutes = require('./routes/profissaoRoutes');
const parametroRoutes = require('./routes/parametroRoutes');
const simulacaoRoutes = require('./routes/simulacaoRoutes');
const documentacaoRoutes = require('./routes/documentacaoRoutes');
const notFoundHandler = require('./middlewares/notFoundHandler');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());
app.use(documentacaoRoutes);

app.use('/health', healthRoutes);
app.use('/api/profissoes', profissaoRoutes);
app.use('/api/parametros', parametroRoutes);
app.use('/api/simulacoes', simulacaoRoutes);
app.use('/auth', authRoutes);
app.use('/calculos', calculoRoutes);

app.get('/', (req, res) => {
  res.json({
    status: "Sucesso",
    message: "Backend da Calculadora NAF rodando com Express no Docker!"
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;