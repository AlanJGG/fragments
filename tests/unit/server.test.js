const originalEnv = { ...process.env };

jest.mock('../../src/app', () => ({
  listen: jest.fn(),
}));

jest.mock('stoppable', () => jest.fn((server) => server));

describe('Fragments HTTP server', () => {
  let app;
  let stoppable;
  let mockServer;

  beforeEach(() => {
    jest.resetModules();

    process.env = { ...originalEnv };

    delete process.env.PORT;

    app = require('../../src/app');
    stoppable = require('stoppable');

    mockServer = {
      close: jest.fn(),
    };

    app.listen.mockImplementation((port, callback) => {
      callback();

      return mockServer;
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };

    jest.resetModules();
  });

  test('starts on port 8080 by default', () => {
    require('../../src/server');

    expect(app.listen).toHaveBeenCalledWith(8080, expect.any(Function));
  });

  test('uses the configured PORT environment variable', () => {
    process.env.PORT = '3000';

    require('../../src/server');

    expect(app.listen).toHaveBeenCalledWith(3000, expect.any(Function));
  });

  test('supports port 80 for AWS ECS', () => {
    process.env.PORT = '80';

    require('../../src/server');

    expect(app.listen).toHaveBeenCalledWith(80, expect.any(Function));
  });

  test('wraps the server with stoppable', () => {
    require('../../src/server');

    expect(stoppable).toHaveBeenCalledWith(mockServer);
  });

  test('exports the HTTP server instance', () => {
    const server = require('../../src/server');

    expect(server).toBe(mockServer);
  });
});
