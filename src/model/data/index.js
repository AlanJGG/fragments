const logger = require('../../logger');

const { AWS_REGION } = process.env;

// Use MemoryDB when AWS is not configured.
if (!AWS_REGION) {
  logger.warn(
    'No AWS_REGION environment variable set. Using MemoryDB vs. AWS storage'
  );
}

// Select the storage backend.
module.exports = AWS_REGION ? require('./aws') : require('./memory');