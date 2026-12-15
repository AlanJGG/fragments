const contentType = require('content-type');
const { Fragment } = require('../../model/fragment');
const { createSuccessResponse, createErrorResponse } = require('../../response');
const logger = require('../../logger');

/**
 * Update an authenticated user's existing fragment.
 */
module.exports = async (req, res) => {
  const ownerId = req.user;
  const id = req.params.id;
  const type = req.get('Content-Type');

  let fragment;

  // Verify that the fragment exists and belongs to the user.
  try {
    fragment = await Fragment.byId(ownerId, id);
  } catch (err) {
    logger.warn({ err, id }, 'Fragment not found');

    return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
  }

  // Verify that the request contains a supported content type.
  if (!Fragment.isSupportedType(type)) {
    logger.warn({ type }, 'Unsupported fragment type');

    return res.status(415).json(createErrorResponse(415, 'Unsupported Content-Type'));
  }

  // A fragment's media type cannot be changed after creation.
  const requestMimeType = contentType.parse(type).type;

  if (requestMimeType !== fragment.mimeType) {
    logger.warn(
      { id, currentType: fragment.type, requestedType: type },
      'Cannot change fragment type'
    );

    return res.status(400).json(createErrorResponse(400, 'Fragment type cannot be changed'));
  }

  // Verify that the request body contains binary data.
  if (!Buffer.isBuffer(req.body)) {
    return res.status(400).json(createErrorResponse(400, 'Invalid fragment data'));
  }

  // Replace the fragment data and update its metadata.
  try {
    await fragment.setData(req.body);

    logger.info({ id, size: fragment.size }, 'Fragment updated');

    return res.status(200).json(
      createSuccessResponse({
        fragment,
      })
    );
  } catch (err) {
    logger.error({ err, id }, 'Error updating fragment');

    return res.status(500).json(createErrorResponse(500, 'Unable to update fragment'));
  }
};
