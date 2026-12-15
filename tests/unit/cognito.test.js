const originalEnv = { ...process.env };

jest.mock('aws-jwt-verify', () => ({
  CognitoJwtVerifier: {
    create: jest.fn(),
  },
}));

jest.mock('passport-http-bearer', () => ({
  Strategy: jest.fn(function (verify) {
    this.verify = verify;
  }),
}));

jest.mock('../../src/auth/auth-middleware', () => jest.fn());

describe('AWS Cognito authentication', () => {
  let CognitoJwtVerifier;
  let authorize;
  let verifier;

  beforeEach(() => {
    jest.resetModules();

    process.env = { ...originalEnv };

    process.env.AWS_COGNITO_POOL_ID = 'us-east-2_testpool';
    process.env.AWS_COGNITO_CLIENT_ID = 'test-client-id';

    ({ CognitoJwtVerifier } = require('aws-jwt-verify'));

    authorize = require('../../src/auth/auth-middleware');

    verifier = {
      hydrate: jest.fn().mockResolvedValue(undefined),
      verify: jest.fn(),
    };

    CognitoJwtVerifier.create.mockReturnValue(verifier);
  });

  afterEach(() => {
    process.env = { ...originalEnv };

    jest.resetModules();
  });

  test('requires a Cognito User Pool ID', () => {
    delete process.env.AWS_COGNITO_POOL_ID;

    expect(() => require('../../src/auth/cognito')).toThrow('missing expected env vars');
  });

  test('requires a Cognito Client ID', () => {
    delete process.env.AWS_COGNITO_CLIENT_ID;

    expect(() => require('../../src/auth/cognito')).toThrow('missing expected env vars');
  });

  test('configures the Cognito JWT verifier', () => {
    require('../../src/auth/cognito');

    expect(CognitoJwtVerifier.create).toHaveBeenCalledWith({
      userPoolId: 'us-east-2_testpool',
      clientId: 'test-client-id',
      tokenUse: 'id',
    });
  });

  test('hydrates and caches the Cognito JWKS', async () => {
    require('../../src/auth/cognito');

    await Promise.resolve();

    expect(verifier.hydrate).toHaveBeenCalledTimes(1);
  });

  test('handles JWKS hydration errors', async () => {
    const error = new Error('Unable to hydrate JWKS');

    verifier.hydrate.mockRejectedValueOnce(error);

    const logger = require('../../src/logger');

    const spy = jest.spyOn(logger, 'error');

    try {
      require('../../src/auth/cognito');

      // Wait for the asynchronous hydration error handler.
      await new Promise((resolve) => setImmediate(resolve));

      expect(spy).toHaveBeenCalledWith({ err: error }, 'Unable to cache Cognito JWKS');
    } finally {
      spy.mockRestore();
    }
  });

  test('creates a Bearer authentication strategy', () => {
    const cognito = require('../../src/auth/cognito');

    const strategy = cognito.strategy();

    expect(typeof strategy.verify).toBe('function');
  });

  test('valid tokens authenticate the user by email', async () => {
    const email = 'test-user@fragments-testing.com';

    verifier.verify.mockResolvedValueOnce({
      email,
    });

    const cognito = require('../../src/auth/cognito');

    const strategy = cognito.strategy();
    const done = jest.fn();

    await strategy.verify('valid-token', done);

    expect(verifier.verify).toHaveBeenCalledWith('valid-token');

    expect(done).toHaveBeenCalledWith(null, email);
  });

  test('invalid tokens are rejected', async () => {
    verifier.verify.mockRejectedValueOnce(new Error('Invalid token'));

    const cognito = require('../../src/auth/cognito');

    const strategy = cognito.strategy();
    const done = jest.fn();

    await strategy.verify('invalid-token', done);

    expect(done).toHaveBeenCalledWith(null, false);
  });

  test('expired tokens are rejected', async () => {
    verifier.verify.mockRejectedValueOnce(new Error('Expired token'));

    const cognito = require('../../src/auth/cognito');

    const strategy = cognito.strategy();
    const done = jest.fn();

    await strategy.verify('expired-token', done);

    expect(done).toHaveBeenCalledWith(null, false);
  });

  test('uses Bearer authentication middleware', () => {
    const middleware = jest.fn();

    authorize.mockReturnValueOnce(middleware);

    const cognito = require('../../src/auth/cognito');

    expect(cognito.authenticate()).toBe(middleware);
    expect(authorize).toHaveBeenCalledWith('bearer');
  });
});
