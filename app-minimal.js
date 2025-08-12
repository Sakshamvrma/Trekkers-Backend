const express = require('express');
const cors = require('cors');

const app = express();

// Basic CORS setup
app.use(cors());
app.use(express.json());

// Test route
app.get('/api/v1/test', (req, res) => {
  res.json({ status: 'success', message: 'Server is working!' });
});

// Simple tour route for testing
app.get('/api/v1/tours', (req, res) => {
  res.json({
    status: 'success',
    data: {
      tours: [
        {
          id: '1',
          name: 'Test Tour',
          duration: 5,
          maxGroupSize: 25,
          difficulty: 'easy',
          price: 397,
        },
      ],
    },
  });
});

// 404 handler
app.all('*', (req, res) => {
  res.status(404).json({
    status: 'fail',
    message: `Can't find ${req.originalUrl} on this server!`,
  });
});

module.exports = app;
