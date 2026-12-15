const { Fragment } = require('../../model/fragment');
const {
  createSuccessResponse,
  createErrorResponse,
} = require('../../response');
const logger = require('../../logger');

// Delete a fragment by its ID.
module.exports = async (req, res) => {
  const ownerId = req.user;
  const id = req.params.id;

  // Verify that the fragment exists and belongs to the user.
  try {
    await Fragment.byId(ownerId, id);
  } catch (err) {
    logger.warn({ err, id }, 'Fragment not found');

    return res
      .status(404)
      .json(createErrorResponse(404, 'Fragment not found'));
  }

  // Delete the fragment's data and metadata.
  try {
    await Fragment.delete(ownerId, id);

    logger.info({ id }, 'Fragment deleted');

    return res.status(200).json(createSuccessResponse());
  } catch (err) {
    logger.error({ err, id }, 'Error deleting fragment');

    return res
      .status(500)
      .json(createErrorResponse(500, 'Unable to delete fragment'));
  }
};