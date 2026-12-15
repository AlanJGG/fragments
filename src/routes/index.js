// src/routes/index.js

const express = require('express');
const { hostname } = require('os');

// version and author from package.json
const { version, author } = require('../../package.json');

const { authenticate } = require('../auth');
const { createSuccessResponse } = require('../response');

// Create a router that we can use to mount our API
const router = express.Router();

/**
 * Expose all of our API routes on /v1/*
 */
router.use('/v1', authenticate(), require('./api'));

/**
 * Define a simple health check route.
 */
router.get('/', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');

  res.status(200).json(
    createSuccessResponse({
      description: 'fragments service running',
      author,
      githubUrl: 'https://github.com/AlanJGG/fragments',
      version,
      hostname: hostname(),
      timestamp: new Date().toISOString(),
    })
  );
});

module.exports = router;
