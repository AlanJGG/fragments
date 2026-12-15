// Use crypto.randomUUID() to create unique IDs, see:
// https://nodejs.org/api/crypto.html#cryptorandomuuidoptions
const { randomUUID } = require('crypto');

// Use https://www.npmjs.com/package/content-type to create/parse Content-Type headers
const contentType = require('content-type');

// Functions for working with fragment metadata/data using our DB
const {
  readFragment,
  writeFragment,
  readFragmentData,
  writeFragmentData,
  listFragments,
  deleteFragment,
} = require('./data');

// Supported image formats
const IMAGE_FORMATS = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif'];

// Supported fragment types and their available conversions
const SUPPORTED_FORMATS = {
  'text/plain': ['text/plain'],

  'text/markdown': ['text/markdown', 'text/html', 'text/plain'],

  'text/html': ['text/html', 'text/plain'],

  'text/csv': ['text/csv', 'text/plain', 'application/json'],

  'application/json': ['application/json', 'application/yaml', 'text/plain'],

  'application/yaml': ['application/yaml', 'text/plain'],

  'image/png': IMAGE_FORMATS,
  'image/jpeg': IMAGE_FORMATS,
  'image/webp': IMAGE_FORMATS,
  'image/avif': IMAGE_FORMATS,
  'image/gif': IMAGE_FORMATS,
};

class Fragment {
  constructor({ id, ownerId, created, updated, type, size = 0 }) {
    if (!ownerId || !type) {
      throw new Error('ownerId and type are required');
    }

    if (!Fragment.isSupportedType(type)) {
      throw new Error('Unsupported content type');
    }

    if (typeof size !== 'number' || size < 0) {
      throw new Error('Invalid fragment size');
    }

    this.id = id || randomUUID();
    this.ownerId = ownerId;
    this.created = created || new Date().toISOString();
    this.updated = updated || new Date().toISOString();
    this.type = type;
    this.size = size;
  }

  /**
   * Get all fragments (id or full) for the given user
   * @param {string} ownerId user's hashed email
   * @param {boolean} expand whether to expand ids to full fragments
   * @returns Promise<Array<Fragment>>
   */
  static async byUser(ownerId, expand = false) {
    const fragments = await listFragments(ownerId, expand);

    if (expand) {
      // Support both serialized MemoryDB data and DynamoDB objects.
      return fragments.map((fragment) => {
        const metadata = typeof fragment === 'string' ? JSON.parse(fragment) : fragment;

        return new Fragment(metadata);
      });
    }

    return fragments;
  }

  /**
   * Gets a fragment for the user by the given id.
   * @param {string} ownerId user's hashed email
   * @param {string} id fragment's id
   * @returns Promise<Fragment>
   */
  static async byId(ownerId, id) {
    // Re-create a full Fragment instance after getting it from the DB.
    const fragment = await readFragment(ownerId, id);

    if (!fragment) {
      throw new Error('Fragment not found');
    }

    return new Fragment(fragment);
  }

  /**
   * Delete the user's fragment data and metadata for the given id
   * @param {string} ownerId user's hashed email
   * @param {string} id fragment's id
   * @returns Promise<void>
   */
  static delete(ownerId, id) {
    return deleteFragment(ownerId, id);
  }

  /**
   * Saves the current fragment (metadata) to the database
   * @returns Promise<void>
   */
  save() {
    this.updated = new Date().toISOString();
    return writeFragment(this);
  }

  /**
   * Gets the fragment's data from the database
   * @returns Promise<Buffer>
   */
  getData() {
    return readFragmentData(this.ownerId, this.id);
  }

  /**
   * Sets the fragment's data in the database
   * @param {Buffer} data
   * @returns Promise<void>
   */
  async setData(data) {
    // Update the metadata whenever the fragment's data changes.
    if (!Buffer.isBuffer(data)) {
      throw new Error('Data must be a Buffer');
    }

    this.size = data.length;

    await writeFragmentData(this.ownerId, this.id, data);
    await this.save();
  }

  /**
   * Returns the mime type (e.g., without encoding) for the fragment's type:
   * "text/html; charset=utf-8" -> "text/html"
   * @returns {string} fragment's mime type (without encoding)
   */
  get mimeType() {
    const { type } = contentType.parse(this.type);
    return type;
  }

  /**
   * Returns true if this fragment is a text/* mime type
   * @returns {boolean} true if fragment's type is text/*
   */
  get isText() {
    return this.mimeType.startsWith('text/');
  }

  /**
   * Returns true if this fragment is an image/* mime type
   * @returns {boolean} true if fragment's type is image/*
   */
  get isImage() {
    return this.mimeType.startsWith('image/');
  }

  /**
   * Returns the formats into which this fragment type can be converted
   * @returns {Array<string>} list of supported mime types
   */
  get formats() {
    const formats = SUPPORTED_FORMATS[this.mimeType];

    // Prefer the original representation when possible.
    return [this.mimeType, ...formats.filter((type) => type !== this.mimeType)];
  }

  /**
   * Returns true if we know how to work with this content type
   * @param {string} value a Content-Type value
   * @returns {boolean} true if we support this Content-Type (i.e., type/subtype)
   */
  static isSupportedType(value) {
    try {
      const { type } = contentType.parse(value);

      return Object.hasOwn(SUPPORTED_FORMATS, type);
    } catch {
      return false;
    }
  }
}

module.exports.Fragment = Fragment;
