const originalEnv = { ...process.env };

describe('AWS client configuration', () => {
  beforeEach(() => {
    jest.resetModules();

    process.env = { ...originalEnv };
    process.env.AWS_REGION = 'us-east-1';

    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    delete process.env.AWS_SESSION_TOKEN;
    delete process.env.AWS_S3_ENDPOINT_URL;
    delete process.env.AWS_DYNAMODB_ENDPOINT_URL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.resetModules();
  });

  describe('S3 client', () => {
    test('uses explicitly configured credentials and endpoint', async () => {
      process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
      process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';
      process.env.AWS_SESSION_TOKEN = 'test-session-token';

      process.env.AWS_S3_ENDPOINT_URL = 'http://localhost:4566';

      const client = require('../../src/model/data/aws/s3Client');

      expect(await client.config.region()).toBe('us-east-1');

      expect(await client.config.credentials()).toMatchObject({
        accessKeyId: 'test-access-key',
        secretAccessKey: 'test-secret-key',
        sessionToken: 'test-session-token',
      });

      const endpoint = await client.config.endpoint();

      expect(endpoint.hostname).toBe('localhost');
      expect(endpoint.port).toBe(4566);
      expect(client.config.forcePathStyle).toBe(true);
    });

    test('supports credentials without a session token', async () => {
      process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
      process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';

      const client = require('../../src/model/data/aws/s3Client');

      expect(await client.config.credentials()).toMatchObject({
        accessKeyId: 'test-access-key',
        secretAccessKey: 'test-secret-key',
      });
    });

    test('supports default AWS configuration', async () => {
      const client = require('../../src/model/data/aws/s3Client');

      expect(await client.config.region()).toBe('us-east-1');
      expect(typeof client.config.credentials).toBe('function');
      expect(client.config.forcePathStyle).toBe(true);
    });

    test('supports incomplete environment credentials', async () => {
      process.env.AWS_ACCESS_KEY_ID = 'test-access-key';

      const client = require('../../src/model/data/aws/s3Client');

      expect(await client.config.region()).toBe('us-east-1');
      expect(typeof client.config.credentials).toBe('function');
    });
  });

  describe('DynamoDB document client', () => {
    test('uses explicitly configured credentials and endpoint', async () => {
      process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
      process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';
      process.env.AWS_SESSION_TOKEN = 'test-session-token';

      process.env.AWS_DYNAMODB_ENDPOINT_URL = 'http://localhost:8000';

      const client = require('../../src/model/data/aws/ddbDocClient');

      expect(await client.config.region()).toBe('us-east-1');

      expect(await client.config.credentials()).toMatchObject({
        accessKeyId: 'test-access-key',
        secretAccessKey: 'test-secret-key',
        sessionToken: 'test-session-token',
      });

      const endpoint = await client.config.endpoint();

      expect(endpoint.hostname).toBe('localhost');
      expect(endpoint.port).toBe(8000);
    });

    test('supports credentials without a session token', async () => {
      process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
      process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';

      const client = require('../../src/model/data/aws/ddbDocClient');

      expect(await client.config.credentials()).toMatchObject({
        accessKeyId: 'test-access-key',
        secretAccessKey: 'test-secret-key',
      });
    });

    test('supports default AWS configuration', async () => {
      const client = require('../../src/model/data/aws/ddbDocClient');

      expect(await client.config.region()).toBe('us-east-1');
      expect(typeof client.config.credentials).toBe('function');
    });

    test('supports incomplete environment credentials', async () => {
      process.env.AWS_ACCESS_KEY_ID = 'test-access-key';

      const client = require('../../src/model/data/aws/ddbDocClient');

      expect(await client.config.region()).toBe('us-east-1');
      expect(typeof client.config.credentials).toBe('function');
    });

    test('configures JavaScript object marshalling', () => {
      const client = require('../../src/model/data/aws/ddbDocClient');

      expect(client.config.translateConfig).toMatchObject({
        marshallOptions: {
          convertEmptyValues: false,
          removeUndefinedValues: false,
          convertClassInstanceToMap: true,
        },
        unmarshallOptions: {
          wrapNumbers: false,
        },
      });
    });
  });
});
