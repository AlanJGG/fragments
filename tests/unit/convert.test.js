const sharp = require('sharp');
const yaml = require('js-yaml');
const { Fragment } = require('../../src/model/fragment');
const { convertFragment } = require('../../src/model/convert');

// Supported image MIME types and Sharp formats.
const imageFormats = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
};

const imageTypes = Object.keys(imageFormats);

// Create fragment metadata for conversion tests.
function createFragment(type) {
  return new Fragment({
    ownerId: '1234',
    type,
  });
}

describe('Fragment conversions', () => {
  describe('Original representations', () => {
    test.each([
      'text/plain',
      'text/markdown',
      'text/html',
      'text/csv',
      'application/json',
      'application/yaml',
      ...imageTypes,
    ])('returns original data for %s', async (type) => {
      const fragment = createFragment(type);
      const data = Buffer.from('Original fragment data');

      const result = await convertFragment(fragment, data, type);

      expect(result).toBe(data);
    });
  });

  describe('Markdown conversions', () => {
    test('converts Markdown to HTML', async () => {
      const fragment = createFragment('text/markdown');
      const data = Buffer.from('# Hello World');

      const result = await convertFragment(fragment, data, 'text/html');

      expect(Buffer.isBuffer(result)).toBe(true);
      expect(result.toString()).toContain('<h1>Hello World</h1>');
    });

    test('converts Markdown to plain text', async () => {
      const fragment = createFragment('text/markdown');
      const data = Buffer.from('Hello **World**');

      const result = await convertFragment(fragment, data, 'text/plain');

      expect(result.toString()).toBe('Hello World');
    });
  });

  describe('HTML conversions', () => {
    test('converts HTML to plain text', async () => {
      const fragment = createFragment('text/html');
      const data = Buffer.from('<p>Hello <strong>World</strong></p>');

      const result = await convertFragment(fragment, data, 'text/plain');

      expect(result.toString()).toBe('Hello World');
    });
  });

  describe('CSV conversions', () => {
    test('converts CSV to JSON', async () => {
      const fragment = createFragment('text/csv');
      const data = Buffer.from('name,age\nAlan,22\nJohn,25');

      const result = await convertFragment(fragment, data, 'application/json');

      expect(JSON.parse(result.toString())).toEqual([
        { name: 'Alan', age: '22' },
        { name: 'John', age: '25' },
      ]);
    });

    test('converts CSV to plain text', async () => {
      const fragment = createFragment('text/csv');
      const data = Buffer.from('name,age\nAlan,22');

      const result = await convertFragment(fragment, data, 'text/plain');

      expect(result.toString()).toBe(data.toString());
    });

    test('handles quoted CSV values', async () => {
      const fragment = createFragment('text/csv');
      const data = Buffer.from('name,city\nAlan,"Toronto, Canada"');

      const result = await convertFragment(fragment, data, 'application/json');

      expect(JSON.parse(result.toString())).toEqual([
        {
          name: 'Alan',
          city: 'Toronto, Canada',
        },
      ]);
    });
  });

  describe('JSON conversions', () => {
    test('converts JSON to YAML', async () => {
      const fragment = createFragment('application/json');

      const object = {
        name: 'Alan',
        course: 'Cloud for Programmers',
        active: true,
      };

      const data = Buffer.from(JSON.stringify(object));

      const result = await convertFragment(fragment, data, 'application/yaml');

      expect(yaml.load(result.toString())).toEqual(object);
    });

    test('converts JSON to plain text', async () => {
      const fragment = createFragment('application/json');
      const data = Buffer.from('{"message":"Hello World"}');

      const result = await convertFragment(fragment, data, 'text/plain');

      expect(result.toString()).toBe(data.toString());
    });

    test('rejects invalid JSON when converting to YAML', async () => {
      const fragment = createFragment('application/json');
      const data = Buffer.from('Invalid JSON');

      await expect(convertFragment(fragment, data, 'application/yaml')).rejects.toThrow();
    });
  });

  describe('YAML conversions', () => {
    test('converts YAML to plain text', async () => {
      const fragment = createFragment('application/yaml');
      const data = Buffer.from('name: Alan\nactive: true\n');

      const result = await convertFragment(fragment, data, 'text/plain');

      expect(result.toString()).toBe(data.toString());
    });
  });

  describe('Character encoding', () => {
    test('supports explicit UTF-8 charset', async () => {
      const fragment = createFragment('text/markdown; charset=utf-8');

      const data = Buffer.from('Hola **México**', 'utf8');

      const result = await convertFragment(fragment, data, 'text/plain');

      expect(result.toString()).toBe('Hola México');
    });

    test('supports ISO-8859-1 encoded text', async () => {
      const fragment = createFragment('text/html; charset=iso-8859-1');

      const data = Buffer.from('<p>Café</p>', 'latin1');

      const result = await convertFragment(fragment, data, 'text/plain');

      expect(result.toString('utf8')).toBe('Café');
    });
  });

  describe('Image conversions', () => {
    const images = {};

    // Generate valid images for every supported source format.
    beforeAll(async () => {
      const original = await sharp({
        create: {
          width: 16,
          height: 16,
          channels: 3,
          background: {
            r: 255,
            g: 100,
            b: 50,
          },
        },
      })
        .png()
        .toBuffer();

      for (const type of imageTypes) {
        images[type] = await sharp(original).toFormat(imageFormats[type]).toBuffer();
      }
    });

    // Generate every supported source and target combination.
    const combinations = imageTypes.flatMap((sourceType) =>
      imageTypes.map((targetType) => [sourceType, targetType])
    );

    test.each(combinations)('converts %s to %s', async (sourceType, targetType) => {
      const fragment = createFragment(sourceType);
      const data = images[sourceType];

      const result = await convertFragment(fragment, data, targetType);

      expect(Buffer.isBuffer(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);

      // Verify that the output is a valid image.
      const metadata = await sharp(result).metadata();

      expect(metadata.width).toBe(16);
      expect(metadata.height).toBe(16);

      // Sharp can identify AVIF as HEIF internally.
      if (targetType === 'image/avif') {
        expect(['heif', 'avif']).toContain(metadata.format);
        expect(metadata.compression).toBe('av1');
      } else {
        expect(metadata.format).toBe(imageFormats[targetType]);
      }

      // Returning the original format must preserve its bytes.
      if (sourceType === targetType) {
        expect(result).toEqual(data);
      }
    });

    test('rejects invalid image data', async () => {
      const fragment = createFragment('image/png');
      const data = Buffer.from('Invalid image');

      await expect(convertFragment(fragment, data, 'image/jpeg')).rejects.toThrow();
    });
  });

  describe('Unsupported conversions', () => {
    test.each([
      ['text/plain', 'image/png'],
      ['text/plain', 'application/json'],
      ['application/json', 'text/html'],
      ['application/yaml', 'application/json'],
      ['image/png', 'text/plain'],
      ['text/markdown', 'application/pdf'],
    ])('rejects conversion from %s to %s', async (source, target) => {
      const fragment = createFragment(source);
      const data = Buffer.from('Original data');

      await expect(convertFragment(fragment, data, target)).rejects.toThrow();
    });
  });

  describe('Metadata preservation', () => {
    test('conversion does not modify the original metadata', async () => {
      const fragment = createFragment('text/markdown');
      const data = Buffer.from('# Hello World');

      await fragment.setData(data);

      const originalMetadata = {
        ...fragment,
      };

      await convertFragment(fragment, data, 'text/html');

      expect({ ...fragment }).toEqual(originalMetadata);
      expect(await fragment.getData()).toEqual(data);
    });
  });
});
