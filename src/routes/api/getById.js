const { Fragment } = require('../../model/fragment');
const { convertFragment } = require('../../model/convert');
const { createErrorResponse } = require('../../response');
const logger = require('../../logger');

/**
 * Get a fragment by its ID.
 * Supports content negotiation through the Accept headerr
 */
module.exports = async (req, res) => {
  const ownerId = req.user;
  const id = req.params.id;

  let fragment;

  // The response representation depends on the Accept header.
  res.vary('Accept');

  // Verify that the fragment exists and belongs to the user.
  try {
    fragment = await Fragment.byId(ownerId, id);
  } catch (err) {
    logger.warn({ err, id }, 'Fragment not found');

    return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
  }

  // Select the best supported representation.
  // Fragment.formats lists the original format first.
  const targetType = req.accepts(fragment.formats);

  // Return 406 if none of the requested formats are supported.
  if (!targetType) {
    logger.warn(
      {
        id,
        accept: req.get('Accept'),
        supportedFormats: fragment.formats,
      },
      'Unsupported fragment conversion'
    );

    return res.status(406).json(createErrorResponse(406, 'Not Acceptable'));
  }

  try {
    // Retrieve the original fragment data.
    const data = await fragment.getData();

    logger.debug(
      {
        id,
        sourceType: fragment.mimeType,
        targetType,
      },
      'Getting fragment'
    );

    // Return the original fragment without conversion.
    if (targetType === fragment.mimeType) {
      return res.status(200).set('Content-Type', fragment.type).send(data);
    }

    // Convert the fragment to the requested representation.
    const convertedData = await convertFragment(fragment, data, targetType);

    logger.info(
      {
        id,
        sourceType: fragment.mimeType,
        targetType,
        size: convertedData.length,
      },
      'Fragment converted'
    );

    const responseType = fragment.isImage ? targetType : `${targetType}; charset=utf-8`;

    return res.status(200).set('Content-Type', responseType).send(convertedData);
  } catch (err) {
    logger.error(
      {
        err,
        id,
        sourceType: fragment.mimeType,
        targetType,
      },
      'Error retrieving or converting fragment'
    );

    return res.status(500).json(createErrorResponse(500, 'Unable to retrieve or convert fragment'));
  }
};
