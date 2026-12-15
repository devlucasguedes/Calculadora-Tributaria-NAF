const app = require('./app');
// Nuvens (Render etc.) injetam PORT; localmente vale BACKEND_PORT.
const PORT = process.env.PORT || process.env.BACKEND_PORT || 3000;

app.listen(PORT, () => {
  console.log(`Servidor Express rodando na porta ${PORT}`);
});
