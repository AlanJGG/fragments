// jest.config.js

const path = require('path');
const envFile = path.join(__dirname, 'env.jest');

require('dotenv').config({ path: envFile });

console.log(
  `Using FRAGMENTS_LOG_LEVEL=${process.env.FRAGMENTS_LOG_LEVEL}. Use 'debug' in env.jest for more detail`
);

module.exports = {
  verbose: true,
  testTimeout: 5000,

  // Include all application source files in coverage reports.
  collectCoverageFrom: ['src/**/*.js'],

  // Assignment 3 requires coverage above 85%.
  coverageThreshold: {
    global: {
      statements: 86,
      branches: 86,
      functions: 86,
      lines: 86,
    },
  },
};
