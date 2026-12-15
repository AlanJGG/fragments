const MarkdownIt = require('markdown-it');
const sharp = require('sharp');
const yaml = require('js-yaml');
const { parse } = require('csv-parse/sync');
const { convert } = require('html-to-text');

const markdown = new MarkdownIt();

// Map image MIME types to Sharp output formats.
const imageFormats = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
};

async function convertFragment(fragment, data, targetType) {
  const sourceType = fragment.mimeType;

  // Reject conversions that are not supported by the fragment.
  if (!fragment.formats.includes(targetType)) {
    throw new Error(`Cannot convert ${sourceType} to ${targetType}`);
  }

  // Return the original data without modification.
  if (sourceType === targetType) {
    return data;
  }

  // Convert image fragments using Sharp.
  if (fragment.isImage) {
    return sharp(data, { animated: true }).toFormat(imageFormats[targetType]).toBuffer();
  }

  // Decode text and structured data using the original charset.
  const { parameters } = require('content-type').parse(fragment.type);
  const text = new TextDecoder(parameters.charset || 'utf-8').decode(data);

  switch (sourceType) {
    case 'text/markdown': {
      const html = markdown.render(text);

      if (targetType === 'text/html') {
        return Buffer.from(html);
      }

      if (targetType === 'text/plain') {
        return Buffer.from(convert(html, { wordwrap: false }));
      }

      break;
    }

    case 'text/html': {
      if (targetType === 'text/plain') {
        return Buffer.from(convert(text, { wordwrap: false }));
      }

      break;
    }

    case 'text/csv': {
      if (targetType === 'application/json') {
        const records = parse(text, {
          columns: true,
          skip_empty_lines: true,
          bom: true,
        });

        return Buffer.from(JSON.stringify(records));
      }

      if (targetType === 'text/plain') {
        return Buffer.from(text);
      }

      break;
    }

    case 'application/json': {
      if (targetType === 'application/yaml') {
        const json = JSON.parse(text);

        return Buffer.from(yaml.dump(json));
      }

      if (targetType === 'text/plain') {
        return Buffer.from(text);
      }

      break;
    }

    case 'application/yaml': {
      if (targetType === 'text/plain') {
        return Buffer.from(text);
      }

      break;
    }
  }

  throw new Error(`Cannot convert ${sourceType} to ${targetType}`);
}

module.exports = { convertFragment };
