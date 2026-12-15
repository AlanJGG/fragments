const originalEnv = { ...process.env };

jest.mock('../../src/model/data/aws', () => ({
  backend: 'aws',
}));

jest.mock('../../src/model/data/memory', () => ({
  backend: 'memory',
}));

describe('Storage backend selection', () => {
  beforeEach(() => {
    jest.resetModules();

    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };

    jest.resetModules();
  });

  test('uses MemoryDB when AWS_REGION is missing', () => {
    delete process.env.AWS_REGION;

    const data = require('../../src/model/data');

    expect(data.backend).toBe('memory');
  });

  test('uses MemoryDB when AWS_REGION is empty', () => {
    process.env.AWS_REGION = '';

    const data = require('../../src/model/data');

    expect(data.backend).toBe('memory');
  });

  test('uses AWS when AWS_REGION is configured', () => {
    process.env.AWS_REGION = 'us-east-2';

    const data = require('../../src/model/data');

    expect(data.backend).toBe('aws');
  });
});
