// tests/unit/getById.test.js

const request = require('supertest');
const sharp = require('sharp');
const yaml = require('js-yaml');
const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');

const email = 'test-user1@fragments-testing.com';
const password = 'test-password1';

const otherEmail = 'test-user2@fragments-testing';
const otherPassword = 'test-password2';

// Create a fragment for use in the GET tests.
async function createFragment(data, type = 'text/plain') {
  const res = await request(app)
    .post('/v1/fragments')
    .auth(email, password)
    .set('Content-Type', type)
    .send(data);

  expect(res.statusCode).toBe(201);

  return res.body.fragment;
}

// Retrieve a fragment using the requested Accept header.
function getFragment(id, accept) {
  const req = request(app).get(`/v1/fragments/${id}`).auth(email, password);

  if (accept !== undefined) {
    req.set('Accept', accept);
  }

  return req;
}

// Parse binary responses without modifying their contents.
function binaryParser(res, callback) {
  const chunks = [];

  res.on('data', (chunk) => chunks.push(chunk));

  res.on('end', () => {
    callback(null, Buffer.concat(chunks));
  });

  res.on('error', callback);
}

describe('GET /v1/fragments/:id', () => {
  // Unauthenticated requests should be denied
  test('unauthenticated requests are denied', () =>
    request(app).get('/v1/fragments/123').expect(401));

  // A fragment that does not exist should return 404
  test('non-existing fragments return 404', () =>
    request(app).get('/v1/fragments/123').auth(email, password).expect(404));

  // Authenticated users can retrieve their fragments
  test('authenticated users can retrieve a fragment', async () => {
    const postRes = await request(app)
      .post('/v1/fragments')
      .auth(email, password)
      .set('Content-Type', 'text/plain')
      .send('Hello World');

    expect(postRes.statusCode).toBe(201);

    const id = postRes.body.fragment.id;

    const getRes = await request(app).get(`/v1/fragments/${id}`).auth(email, password);

    expect(getRes.statusCode).toBe(200);
    expect(getRes.text).toBe('Hello World');
    expect(getRes.headers['content-type']).toContain('text/plain');
  });

  // Markdown fragments can be retrieved as Markdown
  test('Markdown fragments can be retrieved as Markdown', async () => {
    const created = await request(app)
      .post('/v1/fragments')
      .auth(email, password)
      .set('Content-Type', 'text/markdown')
      .send('# Hello World');

    expect(created.statusCode).toBe(201);

    const res = await request(app)
      .get(`/v1/fragments/${created.body.fragment.id}`)
      .auth(email, password)
      .set('Accept', 'text/markdown');

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/markdown');
    expect(res.text).toBe('# Hello World');
  });

  // Markdown fragments can be converted to HTML
  test('Markdown fragments can be converted to HTML', async () => {
    const created = await request(app)
      .post('/v1/fragments')
      .auth(email, password)
      .set('Content-Type', 'text/markdown')
      .send('# Hello World');

    expect(created.statusCode).toBe(201);

    const res = await request(app)
      .get(`/v1/fragments/${created.body.fragment.id}`)
      .auth(email, password)
      .set('Accept', 'text/html');

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('<h1>Hello World</h1>');
  });

  // Unsupported conversions return 406
  test('unsupported conversions return 406', async () => {
    const created = await request(app)
      .post('/v1/fragments')
      .auth(email, password)
      .set('Content-Type', 'text/markdown')
      .send('# Hello World');

    expect(created.statusCode).toBe(201);

    await request(app)
      .get(`/v1/fragments/${created.body.fragment.id}`)
      .auth(email, password)
      .set('Accept', 'application/pdf')
      .expect(406);
  });

  describe('Authentication and user isolation', () => {
    test('incorrect credentials are denied', async () => {
      const res = await request(app).get('/v1/fragments/test-id').auth(email, 'incorrect-password');

      expect(res.statusCode).toBe(401);
    });

    test('users cannot retrieve another user fragment', async () => {
      const fragment = await createFragment('Private data');

      const res = await request(app)
        .get(`/v1/fragments/${fragment.id}`)
        .auth(otherEmail, otherPassword);

      expect(res.statusCode).toBe(404);
      expect(res.body.status).toBe('error');
    });

    test('users cannot retrieve converted data from another user', async () => {
      const fragment = await createFragment('# Private Markdown', 'text/markdown');

      const res = await request(app)
        .get(`/v1/fragments/${fragment.id}`)
        .auth(otherEmail, otherPassword)
        .set('Accept', 'text/html');

      expect(res.statusCode).toBe(404);
    });
  });

  describe('Original representations', () => {
    test('returns the original type when Accept is missing', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id);

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/markdown');
      expect(res.text).toBe('# Hello World');
    });

    test('returns the original type when Accept is */*', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id, '*/*');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/markdown');
      expect(res.text).toBe('# Hello World');
    });

    test('preserves the original charset', async () => {
      const fragment = await createFragment('Hola México', 'text/plain; charset=utf-8');

      const res = await getFragment(fragment.id, 'text/plain');

      expect(res.statusCode).toBe(200);

      expect(res.headers['content-type']).toContain('text/plain; charset=utf-8');

      expect(res.text).toBe('Hola México');
    });

    test('returns original JSON data', async () => {
      const data = {
        message: 'Hello World',
      };

      const fragment = await createFragment(JSON.stringify(data), 'application/json');

      const res = await getFragment(fragment.id, 'application/json');

      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual(data);
    });
  });

  describe('Text and structured data conversions', () => {
    test('converts Markdown to plain text', async () => {
      const fragment = await createFragment('Hello **World**', 'text/markdown');

      const res = await getFragment(fragment.id, 'text/plain');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/plain');
      expect(res.text).toBe('Hello World');
    });

    test('converts HTML to plain text', async () => {
      const fragment = await createFragment('<p>Hello <strong>World</strong></p>', 'text/html');

      const res = await getFragment(fragment.id, 'text/plain');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/plain');
      expect(res.text).toBe('Hello World');
    });

    test('converts CSV to JSON', async () => {
      const fragment = await createFragment('name,age\nAlan,22', 'text/csv');

      const res = await getFragment(fragment.id, 'application/json');

      expect(res.statusCode).toBe(200);

      expect(res.headers['content-type']).toContain('application/json');

      expect(res.body).toEqual([{ name: 'Alan', age: '22' }]);
    });

    test('converts CSV to plain text', async () => {
      const data = 'name,age\nAlan,22';

      const fragment = await createFragment(data, 'text/csv');

      const res = await getFragment(fragment.id, 'text/plain');

      expect(res.statusCode).toBe(200);
      expect(res.text).toBe(data);
    });

    test('converts JSON to YAML', async () => {
      const data = {
        name: 'Alan',
        active: true,
      };

      const fragment = await createFragment(JSON.stringify(data), 'application/json');

      const res = await getFragment(fragment.id, 'application/yaml')
        .buffer(true)
        .parse(binaryParser);

      expect(res.statusCode).toBe(200);

      expect(res.headers['content-type']).toContain('application/yaml');

      expect(yaml.load(res.body.toString())).toEqual(data);
    });

    test('converts JSON to plain text', async () => {
      const data = '{"message":"Hello World"}';

      const fragment = await createFragment(data, 'application/json');

      const res = await getFragment(fragment.id, 'text/plain');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/plain');
      expect(res.text).toBe(data);
    });

    test('converts YAML to plain text', async () => {
      const data = 'name: Alan\nactive: true\n';

      const fragment = await createFragment(data, 'application/yaml');

      const res = await getFragment(fragment.id, 'text/plain');

      expect(res.statusCode).toBe(200);
      expect(res.text).toBe(data);
    });
  });

  describe('Content negotiation', () => {
    test('selects the representation with the highest quality value', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id, 'text/plain;q=0.5, text/html;q=0.9');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/html');
    });

    test('falls back to a supported representation', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id, 'application/pdf;q=1.0, text/html;q=0.8');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/html');
    });

    test('discards representations with q=0', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id, 'text/html;q=0, text/plain;q=0.5');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/plain');
    });

    test('returns 406 when all requested formats have q=0', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(
        fragment.id,
        'text/html;q=0, text/markdown;q=0, text/plain;q=0'
      );

      expect(res.statusCode).toBe(406);
      expect(res.body.status).toBe('error');
      expect(res.body.error.code).toBe(406);
    });

    test('prefers a more specific media type with equal quality', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id, 'text/*;q=0.8, text/html;q=0.8');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/html');
    });

    test('uses client order when quality and specificity are equal', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id, 'text/plain;q=0.8, text/html;q=0.8');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/plain');
    });

    test('prefers the original format for a matching wildcard', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id, 'text/*');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/markdown');
    });

    test('returns 406 for an unsupported image conversion', async () => {
      const fragment = await createFragment('Hello World');

      const res = await getFragment(fragment.id, 'image/png');

      expect(res.statusCode).toBe(406);
      expect(res.body.error.code).toBe(406);
    });

    test('includes Vary: Accept for original representations', async () => {
      const fragment = await createFragment('Hello World');

      const res = await getFragment(fragment.id);

      expect(res.statusCode).toBe(200);
      expect(res.headers.vary).toContain('Accept');
    });

    test('includes Vary: Accept for converted representations', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id, 'text/html');

      expect(res.statusCode).toBe(200);
      expect(res.headers.vary).toContain('Accept');
    });

    test('includes Vary: Accept for unsupported conversions', async () => {
      const fragment = await createFragment('Hello World');

      const res = await getFragment(fragment.id, 'image/png');

      expect(res.statusCode).toBe(406);
      expect(res.headers.vary).toContain('Accept');
    });
  });

  describe('Image fragments', () => {
    let pngData;

    // Generate a valid PNG image for endpoint tests.
    beforeAll(async () => {
      pngData = await sharp({
        create: {
          width: 16,
          height: 16,
          channels: 3,
          background: 'red',
        },
      })
        .png()
        .toBuffer();
    });

    test('returns the original PNG image', async () => {
      const fragment = await createFragment(pngData, 'image/png');

      const res = await getFragment(fragment.id, 'image/png').buffer(true).parse(binaryParser);

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe('image/png');
      expect(res.body).toEqual(pngData);
    });

    test.each([
      ['image/jpeg', 'jpeg'],
      ['image/webp', 'webp'],
      ['image/gif', 'gif'],
      ['image/avif', 'heif'],
    ])('converts PNG to %s', async (targetType, format) => {
      const fragment = await createFragment(pngData, 'image/png');

      const res = await getFragment(fragment.id, targetType).buffer(true).parse(binaryParser);

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe(targetType);

      const metadata = await sharp(res.body).metadata();

      if (targetType === 'image/avif') {
        expect(['heif', 'avif']).toContain(metadata.format);
        expect(metadata.compression).toBe('av1');
      } else {
        expect(metadata.format).toBe(format);
      }

      expect(metadata.width).toBe(16);
      expect(metadata.height).toBe(16);

      expect(Number(res.headers['content-length'])).toBe(res.body.length);
    });

    test('prefers the original image for an image wildcard', async () => {
      const fragment = await createFragment(pngData, 'image/png');

      const res = await getFragment(fragment.id, 'image/*').buffer(true).parse(binaryParser);

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe('image/png');
      expect(res.body).toEqual(pngData);
    });

    test('returns 406 when converting an image to text', async () => {
      const fragment = await createFragment(pngData, 'image/png');

      const res = await getFragment(fragment.id, 'text/plain');

      expect(res.statusCode).toBe(406);
    });
  });

  describe('Metadata preservation', () => {
    test('conversions do not modify stored metadata', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const converted = await getFragment(fragment.id, 'text/html');

      expect(converted.statusCode).toBe(200);

      const metadata = await request(app)
        .get(`/v1/fragments/${fragment.id}/metadata`)
        .auth(email, password);

      expect(metadata.statusCode).toBe(200);
      expect(metadata.body.fragment).toEqual(fragment);
    });

    test('conversions do not modify the original stored data', async () => {
      const data = '# Hello World';

      const fragment = await createFragment(data, 'text/markdown');

      const converted = await getFragment(fragment.id, 'text/html');

      expect(converted.statusCode).toBe(200);

      const original = await getFragment(fragment.id, 'text/markdown');

      expect(original.statusCode).toBe(200);
      expect(original.text).toBe(data);
    });

    test('converted Content-Length reflects the converted data', async () => {
      const fragment = await createFragment('# Hello World', 'text/markdown');

      const res = await getFragment(fragment.id, 'text/html');

      expect(res.statusCode).toBe(200);

      expect(Number(res.headers['content-length'])).toBe(Buffer.byteLength(res.text));

      expect(Number(res.headers['content-length'])).not.toBe(fragment.size);
    });
  });

  describe('Error handling', () => {
    test('storage errors return 500', async () => {
      const fragment = await createFragment('Hello World');

      const spy = jest
        .spyOn(Fragment.prototype, 'getData')
        .mockRejectedValueOnce(new Error('Storage error'));

      try {
        const res = await getFragment(fragment.id);

        expect(res.statusCode).toBe(500);
        expect(res.body.status).toBe('error');
        expect(res.body.error.code).toBe(500);
      } finally {
        spy.mockRestore();
      }
    });

    test('conversion errors return 500', async () => {
      const fragment = await createFragment('Invalid image data', 'image/png');

      const res = await getFragment(fragment.id, 'image/jpeg');

      expect(res.statusCode).toBe(500);
      expect(res.body.status).toBe('error');
    });
  });
});
