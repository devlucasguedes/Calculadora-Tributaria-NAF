const prisma = require('../config/prisma');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

class AuthError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

async function register({ name, email, password }) {
  if (!name || !email || !password) {
    throw new AuthError('MISSING_FIELDS', 'Todos os campos (name, email, password) são obrigatórios.');
  }

  const userExists = await prisma.user.findUnique({ where: { email } });

  if (userExists) {
    throw new AuthError('EMAIL_ALREADY_EXISTS', 'Este e-mail já está cadastrado.');
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  return prisma.user.create({
    data: { name, email, password: hashedPassword },
    select: { id: true, name: true, email: true, createdAt: true }
  });
}

async function login({ email, password }) {
  if (!email || !password) {
    throw new AuthError('MISSING_FIELDS', 'E-mail e senha são obrigatórios.');
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AuthError('INVALID_CREDENTIALS', 'Credenciais inválidas.');
  }

  const token = jwt.sign(
    { id: user.id },
    process.env.JWT_SECRET || 'fallback_secret',
    { expiresIn: '1d' }
  );

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email }
  };
}

async function getProfile(userId) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true }
  });
}

module.exports = { AuthError, register, login, getProfile };
