const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const calculoRoutes = require('./routes/calculoRoutes');
const healthRoutes = require('./routes/healthRoutes');
const profissaoRoutes = require('./routes/profissaoRoutes');
const parametroRoutes = require('./routes/parametroRoutes');
const simulacaoRoutes = require('./routes/simulacaoRoutes');
const documentacaoRoutes = require('./routes/documentacaoRoutes');
const contatoRoutes = require('./routes/contatoRoutes');

const app = express();

app.use(cors());
app.use(express.json());
app.use(documentacaoRoutes);

app.use('/health', healthRoutes);
app.use('/api/profissoes', profissaoRoutes);
app.use('/api/parametros', parametroRoutes);
app.use('/api/simulacoes', simulacaoRoutes);
app.use('/api/contato', contatoRoutes);
app.use('/auth', authRoutes);
app.use('/calculos', calculoRoutes);
app.get('/', (req, res) => {
  res.json({
    status: "Sucesso",
    message: "Backend da Calculadora NAF rodando com Express no Docker!"
  });
});

// 404 padronizado e middleware único de erros (500) — sempre por último.
const { rotaNaoEncontrada, tratarErros } = require('./middlewares/errorHandler');
app.use(rotaNaoEncontrada);
app.use(tratarErros);

module.exports = app;
