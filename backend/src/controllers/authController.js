const authService = require('../services/authService');

const errorStatus = {
  MISSING_FIELDS: 400,
  EMAIL_ALREADY_EXISTS: 400,
  INVALID_CREDENTIALS: 401
};

function handleError(res, error, logMessage, fallbackMessage) {
  if (error instanceof authService.AuthError && errorStatus[error.code]) {
    return res.status(errorStatus[error.code]).json({ error: error.message });
  }

  console.error(logMessage, error);
  return res.status(500).json({ error: fallbackMessage });
}

const authController = {
  register: async (req, res) => {
    try {
      const user = await authService.register(req.body);

      return res.status(201).json({
        message: 'Usuário cadastrado com sucesso!',
        user
      });
    } catch (error) {
      return handleError(res, error, 'Erro no cadastro:', 'Erro interno do servidor ao criar usuário.');
    }
  },

  login: async (req, res) => {
    try {
      const { token, user } = await authService.login(req.body);

      return res.status(200).json({
        message: 'Login realizado com sucesso!',
        token,
        user
      });
    } catch (error) {
      return handleError(res, error, 'Erro no login:', 'Erro interno do servidor ao realizar login.');
    }
  },

  me: async (req, res) => {
    try {
      const user = await authService.getProfile(req.userId);

      return res.status(200).json({ message: 'Você está autenticado!', user });
    } catch (error) {
      return handleError(res, error, 'Erro ao consultar perfil:', 'Erro interno do servidor ao consultar usuário.');
    }
  }
};

module.exports = authController;
