const request = require('supertest');
const app = require('../../src/app');

const email = 'test-user1@fragments-testing.com';
const password = 'test-password1';

const otherEmail = 'test-user2@fragments-testing';
const otherPassword = 'test-password2';

// Create a fragment for use in the PUT tests.
async function createFragment(data = 'Original data', type = 'text/plain') {
  const res = await request(app)
    .post('/v1/fragments')
    .auth(email, password)
    .set('Content-Type', type)
    .send(data);

  expect(res.statusCode).toBe(201);

  return res.body.fragment;
}

describe('PUT /v1/fragments/:id', () => {
  test('unauthenticated requests are denied', async () => {
    const res = await request(app)
      .put('/v1/fragments/test-id')
      .set('Content-Type', 'text/plain')
      .send('Updated data');

    expect(res.statusCode).toBe(401);
  });

  test('incorrect credentials are denied', async () => {
    const res = await request(app)
      .put('/v1/fragments/test-id')
      .auth(email, 'incorrect-password')
      .set('Content-Type', 'text/plain')
      .send('Updated data');

    expect(res.statusCode).toBe(401);
  });

  test('non-existing fragments return 404', async () => {
    const res = await request(app)
      .put('/v1/fragments/non-existing-id')
      .auth(email, password)
      .set('Content-Type', 'text/plain')
      .send('Updated data');

    expect(res.statusCode).toBe(404);
    expect(res.body.status).toBe('error');
  });

  test('authenticated users can update a text fragment', async () => {
    const fragment = await createFragment();

    const data = 'This is updated fragment data';

    const res = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(email, password)
      .set('Content-Type', 'text/plain')
      .send(data);

    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.fragment.id).toBe(fragment.id);
    expect(res.body.fragment.type).toBe('text/plain');
    expect(res.body.fragment.size).toBe(Buffer.byteLength(data));
  });

  test('updated fragment data can be retrieved', async () => {
    const fragment = await createFragment();

    const data = 'New fragment content';

    const update = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(email, password)
      .set('Content-Type', 'text/plain')
      .send(data);

    expect(update.statusCode).toBe(200);

    const res = await request(app).get(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(res.statusCode).toBe(200);
    expect(res.text).toBe(data);
  });

  test('updating a fragment preserves its original metadata', async () => {
    const fragment = await createFragment();

    const res = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(email, password)
      .set('Content-Type', 'text/plain')
      .send('Updated content');

    expect(res.statusCode).toBe(200);

    const updated = res.body.fragment;

    expect(updated.id).toBe(fragment.id);
    expect(updated.ownerId).toBe(fragment.ownerId);
    expect(updated.created).toBe(fragment.created);
    expect(updated.type).toBe(fragment.type);
  });

  test('updating a fragment changes its updated timestamp', async () => {
    const fragment = await createFragment();

    await new Promise((resolve) => setTimeout(resolve, 50));

    const res = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(email, password)
      .set('Content-Type', 'text/plain')
      .send('Updated data');

    expect(res.statusCode).toBe(200);

    expect(Date.parse(res.body.fragment.updated)).toBeGreaterThan(Date.parse(fragment.updated));
  });

  test('authenticated users can update a JSON fragment', async () => {
    const fragment = await createFragment(JSON.stringify({ name: 'Original' }), 'application/json');

    const data = JSON.stringify({ name: 'Updated' });

    const res = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(email, password)
      .set('Content-Type', 'application/json')
      .send(data);

    expect(res.statusCode).toBe(200);
    expect(res.body.fragment.type).toBe('application/json');
    expect(res.body.fragment.size).toBe(Buffer.byteLength(data));

    const result = await request(app).get(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ name: 'Updated' });
  });

  test('fragment type cannot be changed', async () => {
    const fragment = await createFragment();

    const res = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(email, password)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ message: 'Updated data' }));

    expect(res.statusCode).toBe(400);
    expect(res.body.status).toBe('error');
  });

  test('unsupported content types are rejected', async () => {
    const fragment = await createFragment();

    const res = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(email, password)
      .set('Content-Type', 'application/xml')
      .send('<message>Updated data</message>');

    expect(res.statusCode).toBe(415);
    expect(res.body.status).toBe('error');
  });

  test('users cannot update fragments belonging to another user', async () => {
    const fragment = await createFragment();

    const res = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(otherEmail, otherPassword)
      .set('Content-Type', 'text/plain')
      .send('Unauthorized update');

    expect(res.statusCode).toBe(404);
    expect(res.body.status).toBe('error');
  });

  test('failed updates do not modify the original fragment data', async () => {
    const fragment = await createFragment('Original content');

    const update = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(email, password)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ message: 'Invalid update' }));

    expect(update.statusCode).toBe(400);

    const res = await request(app).get(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(res.statusCode).toBe(200);
    expect(res.text).toBe('Original content');
  });

  test('fragment metadata reflects the updated size', async () => {
    const fragment = await createFragment('a');

    const data = 'Updated fragment with more content';

    const update = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(email, password)
      .set('Content-Type', 'text/plain')
      .send(data);

    expect(update.statusCode).toBe(200);

    const res = await request(app)
      .get(`/v1/fragments/${fragment.id}/metadata`)
      .auth(email, password);

    expect(res.statusCode).toBe(200);
    expect(res.body.fragment.size).toBe(Buffer.byteLength(data));
  });
});
