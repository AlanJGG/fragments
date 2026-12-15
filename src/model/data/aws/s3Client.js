const { S3Client } = require('@aws-sdk/client-s3');
const logger = require('../../../logger');

// Get AWS credentials from environment variables.
const getCredentials = () => {
  if (
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY
  ) {
    const credentials = {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      sessionToken: process.env.AWS_SESSION_TOKEN,
    };

    logger.debug('Using AWS credentials from environment variables');

    return credentials;
  }
};

// Get an alternative S3 endpoint for local development.
const getS3Endpoint = () => {
  if (process.env.AWS_S3_ENDPOINT_URL) {
    logger.debug(
      { endpoint: process.env.AWS_S3_ENDPOINT_URL },
      'Using alternate S3 endpoint'
    );

    return process.env.AWS_S3_ENDPOINT_URL;
  }
};

// Configure and export the S3 client.
module.exports = new S3Client({
  region: process.env.AWS_REGION,
  credentials: getCredentials(),
  endpoint: getS3Endpoint(),
  forcePathStyle: true,
});