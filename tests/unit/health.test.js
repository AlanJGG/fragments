const request = require('supertest');
const { hostname } = require('os');

const app = require('../../src/app');

const { version, author } = require('../../package.json');

describe('/ health check', () => {
  test('should return HTTP 200 response', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
  });

  test('should return Cache-Control: no-cache header', async () => {
    const res = await request(app).get('/');
    expect(res.headers['cache-control']).toEqual('no-cache');
  });

  test('should return status: ok in response', async () => {
    const res = await request(app).get('/');
    expect(res.body.status).toEqual('ok');
  });

  test('should return correct version, githubUrl, and author in response', async () => {
    const res = await request(app).get('/');
    expect(res.body.author).toEqual(author);
    expect(res.body.githubUrl.startsWith('https://github.com/')).toBe(true);
    expect(res.body.version).toEqual(version);
  });

  test('should return the hostname of the running server', async () => {
    const res = await request(app).get('/');

    expect(res.body.hostname).toEqual(hostname());
  });

  test('should return a valid timestamp', async () => {
    const res = await request(app).get('/');

    expect(Date.parse(res.body.timestamp)).not.toBeNaN();
  });
});
