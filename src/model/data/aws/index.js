const s3Client = require('./s3Client');
const ddbDocClient = require('./ddbDocClient');
const logger = require('../../../logger');

const {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');

const {
  PutCommand,
  GetCommand,
  QueryCommand,
  DeleteCommand,
} = require('@aws-sdk/lib-dynamodb');

// Write fragment metadata to DynamoDB.
async function writeFragment(fragment) {
  // Configure the PUT parameters with the table name and fragment item.
  const params = {
    TableName: process.env.AWS_DYNAMODB_TABLE_NAME,
    Item: fragment,
  };

  // Create a PUT command to send to DynamoDB.
  const command = new PutCommand(params);

  try {
    await ddbDocClient.send(command);
  } catch (err) {
    logger.warn({ err, params, fragment }, 'Error writing fragment to DynamoDB');
    throw err;
  }
}

// Read fragment metadata from DynamoDB.
async function readFragment(ownerId, id) {
  // Configure the GET parameters using the composite key.
  const params = {
    TableName: process.env.AWS_DYNAMODB_TABLE_NAME,
    Key: { ownerId, id },
  };

  // Create a GET command to send to DynamoDB.
  const command = new GetCommand(params);

  try {
    const data = await ddbDocClient.send(command);

    // Return the fragment item or undefined if it does not exist.
    return data?.Item;
  } catch (err) {
    logger.warn({ err, params }, 'Error reading fragment from DynamoDB');
    throw err;
  }
}

// Write fragment data to S3.
async function writeFragmentData(ownerId, id, data) {
  const params = {
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: `${ownerId}/${id}`,
    Body: data,
  };

  const command = new PutObjectCommand(params);

  try {
    await s3Client.send(command);
  } catch (err) {
    const { Bucket, Key } = params;
    logger.error({ err, Bucket, Key }, 'Error uploading fragment data to S3');
    throw new Error('unable to upload fragment data', { cause: err });
  }
}

// Convert a readable stream into a Buffer.
const streamToBuffer = (stream) =>
  new Promise((resolve, reject) => {
    const chunks = [];

    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks)));
  });

// Read fragment data from S3.
async function readFragmentData(ownerId, id) {
  const params = {
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: `${ownerId}/${id}`,
  };

  const command = new GetObjectCommand(params);

  try {
    const data = await s3Client.send(command);
    return await streamToBuffer(data.Body);
  } catch (err) {
    const { Bucket, Key } = params;
    logger.error({ err, Bucket, Key }, 'Error streaming fragment data from S3');
    throw new Error('unable to read fragment data', { cause: err });
  }
}

// List fragment IDs or metadata for a user.
async function listFragments(ownerId, expand = false) {
  // Configure the QUERY parameters using the owner's partition key.
  const params = {
    TableName: process.env.AWS_DYNAMODB_TABLE_NAME,
    KeyConditionExpression: 'ownerId = :ownerId',
    ExpressionAttributeValues: {
      ':ownerId': ownerId,
    },
  };

  // Return only fragment IDs when expand is false.
  if (!expand) {
    params.ProjectionExpression = 'id';
  }

  // Create a QUERY command to send to DynamoDB.
  const command = new QueryCommand(params);

  try {
    const data = await ddbDocClient.send(command);
    const items = data?.Items || [];

    // Return either full metadata objects or an array of IDs.
    return expand ? items : items.map((item) => item.id);
  } catch (err) {
    logger.error({ err, params }, 'Error getting fragments from DynamoDB');
    throw err;
  }
}

// Delete fragment data from S3 and metadata from DynamoDB.
async function deleteFragment(ownerId, id) {
  // Configure the S3 DELETE parameters.
  const s3Params = {
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: `${ownerId}/${id}`,
  };

  // Configure the DynamoDB DELETE parameters.
  const ddbParams = {
    TableName: process.env.AWS_DYNAMODB_TABLE_NAME,
    Key: { ownerId, id },
  };

  const s3Command = new DeleteObjectCommand(s3Params);
  const ddbCommand = new DeleteCommand(ddbParams);

  try {
    // Delete the fragment data from S3.
    await s3Client.send(s3Command);

    // Delete the fragment metadata from DynamoDB.
    await ddbDocClient.send(ddbCommand);
  } catch (err) {
    logger.error({ err, ownerId, id }, 'Error deleting fragment');
    throw new Error('unable to delete fragment', { cause: err });
  }
}

module.exports.listFragments = listFragments;
module.exports.writeFragment = writeFragment;
module.exports.readFragment = readFragment;
module.exports.writeFragmentData = writeFragmentData;
module.exports.readFragmentData = readFragmentData;
module.exports.deleteFragment = deleteFragment;