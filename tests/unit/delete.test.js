const request = require('supertest');
const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');

const email = 'test-user1@fragments-testing.com';
const password = 'test-password1';

const otherEmail = 'test-user2@fragments-testing';
const otherPassword = 'test-password2';

// Create a fragment for use in the DELETE tests.
async function createFragment(data = 'Fragment to delete', type = 'text/plain') {
  const res = await request(app)
    .post('/v1/fragments')
    .auth(email, password)
    .set('Content-Type', type)
    .send(data);

  expect(res.statusCode).toBe(201);

  return res.body.fragment;
}

describe('DELETE /v1/fragments/:id', () => {
  test('unauthenticated requests are denied', async () => {
    const res = await request(app).delete('/v1/fragments/test-id');

    expect(res.statusCode).toBe(401);
  });

  test('incorrect credentials are denied', async () => {
    const res = await request(app)
      .delete('/v1/fragments/test-id')
      .auth(email, 'incorrect-password');

    expect(res.statusCode).toBe(401);
  });

  test('non-existing fragments return 404', async () => {
    const res = await request(app).delete('/v1/fragments/non-existing-id').auth(email, password);

    expect(res.statusCode).toBe(404);
    expect(res.body.status).toBe('error');
  });

  test('authenticated users can delete their fragments', async () => {
    const fragment = await createFragment();

    const res = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(res.statusCode).toBe(204);
  });

  test('successful DELETE responses contain no body', async () => {
    const fragment = await createFragment();

    const res = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(res.statusCode).toBe(204);
    expect(res.text).toBe('');
  });

  test('deleted fragment data cannot be retrieved', async () => {
    const fragment = await createFragment();

    const deleted = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(deleted.statusCode).toBe(204);

    const res = await request(app).get(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(res.statusCode).toBe(404);
  });

  test('deleted fragment metadata cannot be retrieved', async () => {
    const fragment = await createFragment();

    const deleted = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(deleted.statusCode).toBe(204);

    const res = await request(app)
      .get(`/v1/fragments/${fragment.id}/metadata`)
      .auth(email, password);

    expect(res.statusCode).toBe(404);
  });

  test('deleted fragments are removed from the fragment list', async () => {
    const fragment = await createFragment();

    const before = await request(app).get('/v1/fragments').auth(email, password);

    expect(before.body.fragments).toContain(fragment.id);

    const deleted = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(deleted.statusCode).toBe(204);

    const after = await request(app).get('/v1/fragments').auth(email, password);

    expect(after.statusCode).toBe(200);
    expect(after.body.fragments).not.toContain(fragment.id);
  });

  test('deleted fragments are removed from the expanded fragment list', async () => {
    const fragment = await createFragment();

    const deleted = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(deleted.statusCode).toBe(204);

    const res = await request(app).get('/v1/fragments?expand=1').auth(email, password);

    expect(res.statusCode).toBe(200);

    const ids = res.body.fragments.map((item) => item.id);

    expect(ids).not.toContain(fragment.id);
  });

  test('deleting the same fragment twice returns 404', async () => {
    const fragment = await createFragment();

    const first = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(first.statusCode).toBe(204);

    const second = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(second.statusCode).toBe(404);
  });

  test('users cannot delete fragments belonging to another user', async () => {
    const fragment = await createFragment();

    const res = await request(app)
      .delete(`/v1/fragments/${fragment.id}`)
      .auth(otherEmail, otherPassword);

    expect(res.statusCode).toBe(404);
    expect(res.body.status).toBe('error');
  });

  test('unauthorized deletion does not modify the original fragment', async () => {
    const data = 'Private fragment';
    const fragment = await createFragment(data);

    const deleted = await request(app)
      .delete(`/v1/fragments/${fragment.id}`)
      .auth(otherEmail, otherPassword);

    expect(deleted.statusCode).toBe(404);

    const res = await request(app).get(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(res.statusCode).toBe(200);
    expect(res.text).toBe(data);
  });

  test('authenticated users can delete JSON fragments', async () => {
    const fragment = await createFragment(
      JSON.stringify({ message: 'Delete me' }),
      'application/json'
    );

    const res = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

    expect(res.statusCode).toBe(204);
  });

  test('storage errors return 500', async () => {
    const fragment = await createFragment();

    // Simulate a failure in the storage backend.
    const deleteSpy = jest
      .spyOn(Fragment, 'delete')
      .mockRejectedValueOnce(new Error('Storage error'));

    try {
      const res = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(email, password);

      expect(res.statusCode).toBe(500);
      expect(res.body.status).toBe('error');
      expect(res.body.error.code).toBe(500);
    } finally {
      deleteSpy.mockRestore();
    }
  });
});
