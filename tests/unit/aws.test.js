const { Readable } = require('stream');

const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');

const { PutCommand, GetCommand, QueryCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');

// Mock AWS clients to prevent real AWS requests.
jest.mock('../../src/model/data/aws/s3Client', () => ({
  send: jest.fn(),
}));

jest.mock('../../src/model/data/aws/ddbDocClient', () => ({
  send: jest.fn(),
}));

const s3Client = require('../../src/model/data/aws/s3Client');
const ddbDocClient = require('../../src/model/data/aws/ddbDocClient');

const {
  writeFragment,
  readFragment,
  writeFragmentData,
  readFragmentData,
  listFragments,
  deleteFragment,
} = require('../../src/model/data/aws');

const originalEnv = { ...process.env };

const ownerId = 'test-owner';
const id = 'test-fragment';

const fragment = {
  id,
  ownerId,
  type: 'text/plain',
  size: 5,
  created: '2026-12-01T12:00:00.000Z',
  updated: '2026-12-01T12:00:00.000Z',
};

describe('AWS storage backend', () => {
  beforeEach(() => {
    jest.resetAllMocks();

    process.env.AWS_S3_BUCKET_NAME = 'test-bucket';
    process.env.AWS_DYNAMODB_TABLE_NAME = 'test-table';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('writeFragment()', () => {
    test('writes fragment metadata to DynamoDB', async () => {
      ddbDocClient.send.mockResolvedValueOnce({});

      await writeFragment(fragment);

      expect(ddbDocClient.send).toHaveBeenCalledTimes(1);

      const command = ddbDocClient.send.mock.calls[0][0];

      expect(command).toBeInstanceOf(PutCommand);

      expect(command.input).toEqual({
        TableName: 'test-table',
        Item: fragment,
      });
    });

    test('rejects DynamoDB write errors', async () => {
      const error = new Error('DynamoDB write failed');

      ddbDocClient.send.mockRejectedValueOnce(error);

      await expect(writeFragment(fragment)).rejects.toThrow(error);
    });
  });

  describe('readFragment()', () => {
    test('reads fragment metadata from DynamoDB', async () => {
      ddbDocClient.send.mockResolvedValueOnce({
        Item: fragment,
      });

      const result = await readFragment(ownerId, id);

      expect(result).toEqual(fragment);

      const command = ddbDocClient.send.mock.calls[0][0];

      expect(command).toBeInstanceOf(GetCommand);

      expect(command.input).toEqual({
        TableName: 'test-table',
        Key: { ownerId, id },
      });
    });

    test('returns undefined for a missing fragment', async () => {
      ddbDocClient.send.mockResolvedValueOnce({});

      expect(await readFragment(ownerId, id)).toBeUndefined();
    });

    test('handles an undefined DynamoDB response', async () => {
      ddbDocClient.send.mockResolvedValueOnce(undefined);

      expect(await readFragment(ownerId, id)).toBeUndefined();
    });

    test('rejects DynamoDB read errors', async () => {
      ddbDocClient.send.mockRejectedValueOnce(new Error('DynamoDB read failed'));

      await expect(readFragment(ownerId, id)).rejects.toThrow('DynamoDB read failed');
    });
  });

  describe('writeFragmentData()', () => {
    test('writes fragment data to S3', async () => {
      const data = Buffer.from('hello');

      s3Client.send.mockResolvedValueOnce({});

      await writeFragmentData(ownerId, id, data);

      const command = s3Client.send.mock.calls[0][0];

      expect(command).toBeInstanceOf(PutObjectCommand);

      expect(command.input).toEqual({
        Bucket: 'test-bucket',
        Key: `${ownerId}/${id}`,
        Body: data,
      });
    });

    test('rejects S3 upload errors', async () => {
      s3Client.send.mockRejectedValueOnce(new Error('S3 upload failed'));

      await expect(writeFragmentData(ownerId, id, Buffer.from('hello'))).rejects.toThrow(
        'unable to upload fragment data'
      );
    });
  });

  describe('readFragmentData()', () => {
    test('reads fragment data from S3 as a Buffer', async () => {
      const data = Buffer.from('hello');

      s3Client.send.mockResolvedValueOnce({
        Body: Readable.from([data]),
      });

      const result = await readFragmentData(ownerId, id);

      expect(Buffer.isBuffer(result)).toBe(true);
      expect(result).toEqual(data);

      const command = s3Client.send.mock.calls[0][0];

      expect(command).toBeInstanceOf(GetObjectCommand);

      expect(command.input).toEqual({
        Bucket: 'test-bucket',
        Key: `${ownerId}/${id}`,
      });
    });

    test('combines multiple stream chunks', async () => {
      s3Client.send.mockResolvedValueOnce({
        Body: Readable.from([Buffer.from('Hello '), Buffer.from('World')]),
      });

      const result = await readFragmentData(ownerId, id);

      expect(result.toString()).toBe('Hello World');
    });

    test('handles an empty stream', async () => {
      s3Client.send.mockResolvedValueOnce({
        Body: Readable.from([]),
      });

      const result = await readFragmentData(ownerId, id);

      expect(result).toEqual(Buffer.alloc(0));
    });

    test('preserves binary fragment data', async () => {
      const data = Buffer.from([0, 1, 127, 128, 255]);

      s3Client.send.mockResolvedValueOnce({
        Body: Readable.from([data]),
      });

      expect(await readFragmentData(ownerId, id)).toEqual(data);
    });

    test('rejects S3 download errors', async () => {
      s3Client.send.mockRejectedValueOnce(new Error('S3 download failed'));

      await expect(readFragmentData(ownerId, id)).rejects.toThrow('unable to read fragment data');
    });

    test('rejects stream errors', async () => {
      const stream = new Readable({
        read() {
          this.destroy(new Error('Stream failed'));
        },
      });

      s3Client.send.mockResolvedValueOnce({
        Body: stream,
      });

      await expect(readFragmentData(ownerId, id)).rejects.toThrow('unable to read fragment data');
    });
  });

  describe('listFragments()', () => {
    test('returns fragment IDs by default', async () => {
      ddbDocClient.send.mockResolvedValueOnce({
        Items: [{ id: 'fragment-1' }, { id: 'fragment-2' }],
      });

      const result = await listFragments(ownerId);

      expect(result).toEqual(['fragment-1', 'fragment-2']);

      const command = ddbDocClient.send.mock.calls[0][0];

      expect(command).toBeInstanceOf(QueryCommand);

      expect(command.input).toEqual({
        TableName: 'test-table',
        KeyConditionExpression: 'ownerId = :ownerId',
        ExpressionAttributeValues: {
          ':ownerId': ownerId,
        },
        ProjectionExpression: 'id',
      });
    });

    test('returns complete fragment metadata when expanded', async () => {
      ddbDocClient.send.mockResolvedValueOnce({
        Items: [fragment],
      });

      const result = await listFragments(ownerId, true);

      expect(result).toEqual([fragment]);

      const command = ddbDocClient.send.mock.calls[0][0];

      expect(command.input).not.toHaveProperty('ProjectionExpression');

      expect(command.input.ExpressionAttributeValues).toEqual({
        ':ownerId': ownerId,
      });
    });

    test('returns an empty array for users without fragments', async () => {
      ddbDocClient.send.mockResolvedValueOnce({
        Items: [],
      });

      expect(await listFragments(ownerId)).toEqual([]);
    });

    test('handles missing Items in the DynamoDB response', async () => {
      ddbDocClient.send.mockResolvedValueOnce({});

      expect(await listFragments(ownerId)).toEqual([]);
    });

    test('handles an undefined DynamoDB response', async () => {
      ddbDocClient.send.mockResolvedValueOnce(undefined);

      expect(await listFragments(ownerId, true)).toEqual([]);
    });

    test('rejects DynamoDB query errors', async () => {
      ddbDocClient.send.mockRejectedValueOnce(new Error('DynamoDB query failed'));

      await expect(listFragments(ownerId)).rejects.toThrow('DynamoDB query failed');
    });
  });

  describe('deleteFragment()', () => {
    test('deletes S3 data and DynamoDB metadata', async () => {
      s3Client.send.mockResolvedValueOnce({});
      ddbDocClient.send.mockResolvedValueOnce({});

      await deleteFragment(ownerId, id);

      expect(s3Client.send).toHaveBeenCalledTimes(1);
      expect(ddbDocClient.send).toHaveBeenCalledTimes(1);

      const s3Command = s3Client.send.mock.calls[0][0];
      const ddbCommand = ddbDocClient.send.mock.calls[0][0];

      expect(s3Command).toBeInstanceOf(DeleteObjectCommand);
      expect(ddbCommand).toBeInstanceOf(DeleteCommand);

      expect(s3Command.input).toEqual({
        Bucket: 'test-bucket',
        Key: `${ownerId}/${id}`,
      });

      expect(ddbCommand.input).toEqual({
        TableName: 'test-table',
        Key: { ownerId, id },
      });

      // S3 data must be deleted before DynamoDB metadata.
      expect(s3Client.send.mock.invocationCallOrder[0]).toBeLessThan(
        ddbDocClient.send.mock.invocationCallOrder[0]
      );
    });

    test('does not delete metadata if S3 deletion fails', async () => {
      s3Client.send.mockRejectedValueOnce(new Error('S3 deletion failed'));

      await expect(deleteFragment(ownerId, id)).rejects.toThrow('unable to delete fragment');

      expect(ddbDocClient.send).not.toHaveBeenCalled();
    });

    test('rejects DynamoDB deletion errors', async () => {
      s3Client.send.mockResolvedValueOnce({});

      ddbDocClient.send.mockRejectedValueOnce(new Error('DynamoDB deletion failed'));

      await expect(deleteFragment(ownerId, id)).rejects.toThrow('unable to delete fragment');
    });
  });
});
