// models/tourUpvoteModel.js
const mongoose = require('mongoose');

const tourUpvoteSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: [true, 'Upvote must belong to a user']
  },
  tour: {
    type: mongoose.Schema.ObjectId,
    ref: 'Tour',
    required: [true, 'Upvote must belong to a tour']
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Compound index to ensure one upvote per user per tour
tourUpvoteSchema.index({ user: 1, tour: 1 }, { unique: true });

const TourUpvote = mongoose.model('TourUpvote', tourUpvoteSchema);
module.exports = TourUpvote;