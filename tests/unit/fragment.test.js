const { Fragment } = require('../../src/model/fragment');

// Wait for a certain number of ms (default 50). Feel free to change this value
// if it isn't long enough for your test runs. Returns a Promise.
const wait = async (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

// Supported image formats.
const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif'];

// All supported fragment types.
const validTypes = [
  'text/plain',
  'text/markdown',
  'text/html',
  'text/csv',
  'application/json',
  'application/yaml',
  ...imageTypes,
];

describe('Fragment class', () => {
  test('common formats are supported', () => {
    validTypes.forEach((format) => expect(Fragment.isSupportedType(format)).toBe(true));
  });

  describe('Fragment()', () => {
    test('ownerId and type are required', () => {
      expect(() => new Fragment({})).toThrow();
    });

    test('ownerId is required', () => {
      expect(() => new Fragment({ type: 'text/plain', size: 1 })).toThrow();
    });

    test('type is required', () => {
      expect(() => new Fragment({ ownerId: '1234', size: 1 })).toThrow();
    });

    test('type can be a simple media type', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 0,
      });

      expect(fragment.type).toEqual('text/plain');
    });

    test('type can include a charset', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain; charset=utf-8',
        size: 0,
      });

      expect(fragment.type).toEqual('text/plain; charset=utf-8');
    });

    test('size gets set to 0 if missing', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
      });

      expect(fragment.size).toBe(0);
    });

    test('size must be a number', () => {
      expect(
        () =>
          new Fragment({
            ownerId: '1234',
            type: 'text/plain',
            size: '1',
          })
      ).toThrow();
    });

    test('size can be 0', () => {
      expect(
        () =>
          new Fragment({
            ownerId: '1234',
            type: 'text/plain',
            size: 0,
          })
      ).not.toThrow();
    });

    test('size cannot be negative', () => {
      expect(
        () =>
          new Fragment({
            ownerId: '1234',
            type: 'text/plain',
            size: -1,
          })
      ).toThrow();
    });

    test('invalid types throw', () => {
      expect(
        () =>
          new Fragment({
            ownerId: '1234',
            type: 'application/msword',
            size: 1,
          })
      ).toThrow();
    });

    test('valid types can be set', () => {
      validTypes.forEach((format) => {
        const fragment = new Fragment({
          ownerId: '1234',
          type: format,
          size: 1,
        });

        expect(fragment.type).toEqual(format);
      });
    });

    test('fragments have an id', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 1,
      });

      expect(fragment.id).toMatch(
        /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/
      );
    });

    test('fragments use id passed in if present', () => {
      const fragment = new Fragment({
        id: 'id',
        ownerId: '1234',
        type: 'text/plain',
        size: 1,
      });

      expect(fragment.id).toEqual('id');
    });

    test('fragments get a created datetime string', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 1,
      });

      expect(Date.parse(fragment.created)).not.toBeNaN();
    });

    test('fragments get an updated datetime string', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 1,
      });

      expect(Date.parse(fragment.updated)).not.toBeNaN();
    });

    test('fragments preserve existing timestamps', () => {
      const created = '2026-11-01T12:00:00.000Z';
      const updated = '2026-11-02T12:00:00.000Z';

      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        created,
        updated,
      });

      expect(fragment.created).toEqual(created);
      expect(fragment.updated).toEqual(updated);
    });
  });

  describe('isSupportedType()', () => {
    test('common text and JSON types are supported', () => {
      expect(Fragment.isSupportedType('text/plain')).toBe(true);
      expect(Fragment.isSupportedType('text/markdown')).toBe(true);
      expect(Fragment.isSupportedType('text/html')).toBe(true);
      expect(Fragment.isSupportedType('text/csv')).toBe(true);
      expect(Fragment.isSupportedType('application/json')).toBe(true);
    });

    test('types with charset are supported', () => {
      expect(Fragment.isSupportedType('text/plain; charset=utf-8')).toBe(true);

      expect(Fragment.isSupportedType('text/markdown; charset=utf-8')).toBe(true);

      expect(Fragment.isSupportedType('application/json; charset=utf-8')).toBe(true);

      expect(Fragment.isSupportedType('application/yaml; charset=utf-8')).toBe(true);
    });

    test('unsupported types are rejected', () => {
      expect(Fragment.isSupportedType('application/octet-stream')).toBe(false);

      expect(Fragment.isSupportedType('application/msword')).toBe(false);

      expect(Fragment.isSupportedType('image/svg+xml')).toBe(false);
      expect(Fragment.isSupportedType('audio/webm')).toBe(false);
      expect(Fragment.isSupportedType('video/ogg')).toBe(false);
    });

    // Verify every supported fragment type.
    test.each(validTypes)('supports the %s content type', (type) => {
      expect(Fragment.isSupportedType(type)).toBe(true);
    });

    // Verify unsupported and malformed content types.
    test.each([
      'text/xml',
      'application/xml',
      'image/svg+xml',
      'image/bmp',
      'application/pdf',
      'invalid-type',
    ])('rejects the %s content type', (type) => {
      expect(Fragment.isSupportedType(type)).toBe(false);
    });
  });

  describe('mimeType, isText', () => {
    test('mimeType returns the mime type without charset', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain; charset=utf-8',
        size: 0,
      });

      expect(fragment.type).toEqual('text/plain; charset=utf-8');
      expect(fragment.mimeType).toEqual('text/plain');
    });

    test('mimeType returns the mime type if charset is missing', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 0,
      });

      expect(fragment.type).toEqual('text/plain');
      expect(fragment.mimeType).toEqual('text/plain');
    });

    test('isText return expected results', () => {
      // Text fragment
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain; charset=utf-8',
        size: 0,
      });

      expect(fragment.isText).toBe(true);
    });
  });

  describe('isImage', () => {
    // All supported image types must be recognized as images.
    test.each(imageTypes)('returns true for %s', (type) => {
      const fragment = new Fragment({
        ownerId: '1234',
        type,
        size: 0,
      });

      expect(fragment.isImage).toBe(true);
      expect(fragment.isText).toBe(false);
    });

    // Text and structured data fragments are not images.
    test.each([
      'text/plain',
      'text/markdown',
      'text/html',
      'text/csv',
      'application/json',
      'application/yaml',
    ])('returns false for %s', (type) => {
      const fragment = new Fragment({
        ownerId: '1234',
        type,
        size: 0,
      });

      expect(fragment.isImage).toBe(false);
    });
  });

  describe('formats', () => {
    test('formats returns the expected result for plain text', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain; charset=utf-8',
        size: 0,
      });

      expect(fragment.formats).toEqual(['text/plain']);
    });

    test('formats returns Markdown, HTML and plain text for Markdown fragments', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/markdown',
      });

      expect(fragment.formats).toEqual(['text/markdown', 'text/html', 'text/plain']);
    });

    // Verify supported text and structured data conversions.
    test.each([
      ['text/html', ['text/html', 'text/plain']],
      ['text/csv', ['text/csv', 'text/plain', 'application/json']],
      ['application/json', ['application/json', 'application/yaml', 'text/plain']],
      ['application/yaml', ['application/yaml', 'text/plain']],
    ])('returns supported conversions for %s', (type, formats) => {
      const fragment = new Fragment({
        ownerId: '1234',
        type,
      });

      expect(fragment.formats).toEqual(formats);
    });

    // All supported image types can be converted to other image types.
    test.each(imageTypes)('returns all supported image conversions for %s', (type) => {
      const fragment = new Fragment({
        ownerId: '1234',
        type,
      });

      expect(fragment.formats).toHaveLength(5);

      expect(fragment.formats).toEqual(expect.arrayContaining(imageTypes));

      // The original representation must be preferred.
      expect(fragment.formats[0]).toBe(type);
    });

    test('formats ignores charset parameters', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/markdown; charset=utf-8',
      });

      expect(fragment.formats).toEqual(['text/markdown', 'text/html', 'text/plain']);
    });

    test('plain text cannot be converted to an image or JSON', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
      });

      expect(fragment.formats).not.toContain('image/png');
      expect(fragment.formats).not.toContain('application/json');
    });

    test('images cannot be converted to text formats', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'image/png',
      });

      expect(fragment.formats).not.toContain('text/plain');
      expect(fragment.formats).not.toContain('text/html');
    });
  });

  describe('save(), getData(), setData(), byId(), byUser(), delete()', () => {
    test('byUser() returns an empty array if there are no fragments for this user', async () => {
      expect(await Fragment.byUser('1234')).toEqual([]);
    });

    test('a fragment can be created and save() stores a fragment for the user', async () => {
      const data = Buffer.from('hello');

      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 0,
      });

      await fragment.save();
      await fragment.setData(data);

      const fragment2 = await Fragment.byId('1234', fragment.id);

      expect(fragment2).toEqual(fragment);
      expect(await fragment2.getData()).toEqual(data);
    });

    test('save() updates the updated date/time of a fragment', async () => {
      const ownerId = '7777';

      const fragment = new Fragment({
        ownerId,
        type: 'text/plain',
        size: 0,
      });

      const modified1 = fragment.updated;

      await wait();
      await fragment.save();

      const fragment2 = await Fragment.byId(ownerId, fragment.id);

      expect(Date.parse(fragment2.updated)).toBeGreaterThan(Date.parse(modified1));
    });

    test('setData() updates the updated date/time of a fragment', async () => {
      const data = Buffer.from('hello');
      const ownerId = '7777';

      const fragment = new Fragment({
        ownerId,
        type: 'text/plain',
        size: 0,
      });

      await fragment.save();

      const modified1 = fragment.updated;

      await wait();
      await fragment.setData(data);
      await wait();

      const fragment2 = await Fragment.byId(ownerId, fragment.id);

      expect(Date.parse(fragment2.updated)).toBeGreaterThan(Date.parse(modified1));
    });

    test("a fragment is added to the list of a user's fragments", async () => {
      const data = Buffer.from('hello');
      const ownerId = '5555';

      const fragment = new Fragment({
        ownerId,
        type: 'text/plain',
        size: 0,
      });

      await fragment.save();
      await fragment.setData(data);

      expect(await Fragment.byUser(ownerId)).toEqual([fragment.id]);
    });

    test('full fragments are returned when requested for a user', async () => {
      const data = Buffer.from('hello');
      const ownerId = '6666';

      const fragment = new Fragment({
        ownerId,
        type: 'text/plain',
        size: 0,
      });

      await fragment.save();
      await fragment.setData(data);

      expect(await Fragment.byUser(ownerId, true)).toEqual([fragment]);
    });

    test('setData() throws if not give a Buffer', async () => {
      const fragment = new Fragment({
        ownerId: '123',
        type: 'text/plain',
        size: 0,
      });

      await expect(fragment.setData()).rejects.toThrow();
    });

    test('setData() updates the fragment size', async () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 0,
      });

      await fragment.save();
      await fragment.setData(Buffer.from('a'));

      expect(fragment.size).toBe(1);

      await fragment.setData(Buffer.from('aa'));

      const { size } = await Fragment.byId('1234', fragment.id);

      expect(size).toBe(2);
    });

    test('a fragment can be deleted', async () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 0,
      });

      await fragment.save();
      await fragment.setData(Buffer.from('a'));

      await Fragment.delete('1234', fragment.id);

      await expect(Fragment.byId('1234', fragment.id)).rejects.toThrow();
    });

    // Verify that updating a fragment replaces its existing data.
    test('setData() replaces existing fragment data', async () => {
      const fragment = new Fragment({
        ownerId: 'update-user',
        type: 'text/plain',
      });

      await fragment.setData(Buffer.from('Original data'));

      const updatedData = Buffer.from('Updated fragment data');

      await fragment.setData(updatedData);

      const storedFragment = await Fragment.byId(fragment.ownerId, fragment.id);

      expect(await storedFragment.getData()).toEqual(updatedData);
      expect(storedFragment.size).toBe(updatedData.length);
    });

    test('updating a fragment preserves its creation date', async () => {
      const fragment = new Fragment({
        ownerId: 'created-user',
        type: 'text/plain',
      });

      const originalCreated = fragment.created;

      await fragment.setData(Buffer.from('Original data'));
      await wait();
      await fragment.setData(Buffer.from('Updated data'));

      expect(fragment.created).toBe(originalCreated);
    });

    // Verify that binary fragment data is stored without modification.
    test('image fragment data can be stored and retrieved as a Buffer', async () => {
      const fragment = new Fragment({
        ownerId: 'image-user',
        type: 'image/png',
      });

      const data = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

      await fragment.setData(data);

      const storedFragment = await Fragment.byId(fragment.ownerId, fragment.id);

      expect(storedFragment.type).toBe('image/png');
      expect(storedFragment.size).toBe(data.length);
      expect(await storedFragment.getData()).toEqual(data);
    });

    // Verify that users cannot access fragments owned by other users.
    test('byId() rejects access to another user fragment', async () => {
      const fragment = new Fragment({
        ownerId: 'owner-user',
        type: 'text/plain',
      });

      await fragment.setData(Buffer.from('Private fragment'));

      await expect(Fragment.byId('different-user', fragment.id)).rejects.toThrow();
    });

    test('byId() throws when the fragment does not exist', async () => {
      await expect(Fragment.byId('missing-user', 'missing-fragment')).rejects.toThrow();
    });
  });
});
