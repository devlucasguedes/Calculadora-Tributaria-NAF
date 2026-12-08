module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true,
  // CommonJS nativo: não precisa de Babel ou transformação de código.
  transform: {},
};
