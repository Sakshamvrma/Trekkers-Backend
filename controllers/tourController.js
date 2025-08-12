const multer = require('multer');
const sharp = require('sharp');
const axios = require('axios');
const Tour = require('./../models/tourModel');
const catchAsync = require('./../utils/catchAsync');
const factory = require('./handlerFactory');
const AppError = require('./../utils/appError');
const TourUpvote = require('./../models/tourUpvoteModel');

// Check if user has upvoted a tour
exports.checkUpvoteStatus = catchAsync(async (req, res, next) => {
  const upvote = await TourUpvote.findOne({
    user: req.user.id,
    tour: req.params.id,
  });

  res.status(200).json({
    status: 'success',
    hasUpvoted: !!upvote,
  });
});

// Upvote a tour
exports.upvoteTour = catchAsync(async (req, res, next) => {
  const tourId = req.params.id;
  const userId = req.user.id;

  // Check if tour exists
  const tour = await Tour.findById(tourId);
  if (!tour) {
    return next(new AppError('No tour found with that ID', 404));
  }

  // Check if user already upvoted
  const existingUpvote = await TourUpvote.findOne({
    user: userId,
    tour: tourId,
  });

  if (existingUpvote) {
    return next(new AppError('You have already upvoted this tour', 409));
  }

  // Create upvote and increment tour count
  await TourUpvote.create({ user: userId, tour: tourId });

  const updatedTour = await Tour.findByIdAndUpdate(
    tourId,
    { $inc: { upvotes: 1 } },
    { new: true, runValidators: true },
  );

  res.status(200).json({
    status: 'success',
    data: {
      upvotes: updatedTour.upvotes,
      hasUpvoted: true,
    },
  });
});

// Remove upvote from tour
exports.downvoteTour = catchAsync(async (req, res, next) => {
  const tourId = req.params.id;
  const userId = req.user.id;

  // Find and remove upvote
  const upvote = await TourUpvote.findOneAndDelete({
    user: userId,
    tour: tourId,
  });

  if (!upvote) {
    return next(new AppError('You have not upvoted this tour', 400));
  }

  // Decrement tour upvote count
  const updatedTour = await Tour.findByIdAndUpdate(
    tourId,
    { $inc: { upvotes: -1 } },
    { new: true, runValidators: true },
  );

  // Ensure count doesn't go negative
  if (updatedTour.upvotes < 0) {
    updatedTour.upvotes = 0;
    await updatedTour.save();
  }

  res.status(200).json({
    status: 'success',
    data: {
      upvotes: updatedTour.upvotes,
      hasUpvoted: false,
    },
  });
});

const multerStorage = multer.memoryStorage();

const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image')) {
    cb(null, true);
  } else {
    cb(new AppError('Not an image! Please upload only images.', 400), false);
  }
};

const upload = multer({
  storage: multerStorage,
  fileFilter: multerFilter,
});

exports.uploadTourImages = upload.fields([
  { name: 'imageCover', maxCount: 1 },
  { name: 'images', maxCount: 3 },
]);

// upload.single('image') req.file
// upload.array('images', 5) req.files

exports.resizeTourImages = catchAsync(async (req, res, next) => {
  if (!req.files.imageCover || !req.files.images) return next();

  // 1) Cover image
  req.body.imageCover = `tour-${req.params.id}-${Date.now()}-cover.jpeg`;
  await sharp(req.files.imageCover[0].buffer)
    .resize(2000, 1333)
    .toFormat('jpeg')
    .jpeg({ quality: 90 })
    .toFile(`public/img/tours/${req.body.imageCover}`);

  // 2) Images
  req.body.images = [];

  await Promise.all(
    req.files.images.map(async (file, i) => {
      const filename = `tour-${req.params.id}-${Date.now()}-${i + 1}.jpeg`;

      await sharp(file.buffer)
        .resize(2000, 1333)
        .toFormat('jpeg')
        .jpeg({ quality: 90 })
        .toFile(`public/img/tours/${filename}`);

      req.body.images.push(filename);
    }),
  );

  next();
});

exports.aliasTopTours = (req, res, next) => {
  req.query.limit = '5';
  req.query.sort = '-ratingsAverage,price';
  req.query.fields = 'name,price,ratingsAverage,summary,difficulty';
  next();
};

exports.getAllTours = factory.getAll(Tour);
exports.getTour = factory.getOne(Tour, { path: 'reviews' });

// Get tour by slug (for frontend React app)
exports.getTourBySlug = catchAsync(async (req, res, next) => {
  const tour = await Tour.findOne({ slug: req.params.slug }).populate({
    path: 'reviews',
    fields: 'review rating user',
  });

  if (!tour) {
    return next(new AppError('No tour found with that name', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      data: tour,
    },
  });
});

exports.createTour = factory.createOne(Tour);
exports.updateTour = factory.updateOne(Tour);
exports.deleteTour = factory.deleteOne(Tour);

exports.getTourStats = catchAsync(async (req, res, next) => {
  const stats = await Tour.aggregate([
    {
      $match: { ratingsAverage: { $gte: 4.5 } },
    },
    {
      $group: {
        _id: { $toUpper: '$difficulty' },
        numTours: { $sum: 1 },
        numRatings: { $sum: '$ratingsQuantity' },
        avgRating: { $avg: '$ratingsAverage' },
        avgPrice: { $avg: '$price' },
        minPrice: { $min: '$price' },
        maxPrice: { $max: '$price' },
      },
    },
    {
      $sort: { avgPrice: 1 },
    },
    // {
    //   $match: { _id: { $ne: 'EASY' } }
    // }
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      stats,
    },
  });
});

exports.getMonthlyPlan = catchAsync(async (req, res, next) => {
  const year = req.params.year * 1; // 2021

  const plan = await Tour.aggregate([
    {
      $unwind: '$startDates',
    },
    {
      $match: {
        startDates: {
          $gte: new Date(`${year}-01-01`),
          $lte: new Date(`${year}-12-31`),
        },
      },
    },
    {
      $group: {
        _id: { $month: '$startDates' },
        numTourStarts: { $sum: 1 },
        tours: { $push: '$name' },
      },
    },
    {
      $addFields: { month: '$_id' },
    },
    {
      $project: {
        _id: 0,
      },
    },
    {
      $sort: { numTourStarts: -1 },
    },
    {
      $limit: 12,
    },
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      plan,
    },
  });
});

// /tours-within/:distance/center/:latlng/unit/:unit
// /tours-within/233/center/34.111745,-118.113491/unit/mi
exports.getToursWithin = catchAsync(async (req, res, next) => {
  const { distance, latlng, unit } = req.params;
  const [lat, lng] = latlng.split(',');

  const radius = unit === 'mi' ? distance / 3963.2 : distance / 6378.1;

  if (!lat || !lng) {
    next(
      new AppError(
        'Please provide latitutr and longitude in the format lat,lng.',
        400,
      ),
    );
  }

  const tours = await Tour.find({
    startLocation: { $geoWithin: { $centerSphere: [[lng, lat], radius] } },
  });

  res.status(200).json({
    status: 'success',
    results: tours.length,
    data: {
      data: tours,
    },
  });
});

exports.getDistances = catchAsync(async (req, res, next) => {
  const { latlng, unit } = req.params;
  const [lat, lng] = latlng.split(',');

  const multiplier = unit === 'mi' ? 0.000621371 : 0.001;

  if (!lat || !lng) {
    next(
      new AppError(
        'Please provide latitutr and longitude in the format lat,lng.',
        400,
      ),
    );
  }

  const distances = await Tour.aggregate([
    {
      $geoNear: {
        near: {
          type: 'Point',
          coordinates: [lng * 1, lat * 1],
        },
        distanceField: 'distance',
        distanceMultiplier: multiplier,
      },
    },
    {
      $project: {
        distance: 1,
        name: 1,
      },
    },
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      data: distances,
    },
  });
});
//WEATHER STATUS
exports.getTourWeatherStatus = catchAsync(async (req, res, next) => {
  const tourId = req.params.id;

  const tour = await Tour.findById(tourId);
  if (!tour) {
    return next(new AppError('No tour found with that ID', 404));
  }

  // Assuming `startLocation` in your Tour model has coordinates [lng, lat]
  const [lng, lat] = tour.startLocation.coordinates;

  // Fetch weather from OpenWeatherMap
  const apiKey = process.env.WEATHER_API_KEY;
  const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&units=metric&appid=${apiKey}`;

  const { data: weatherData } = await axios.get(weatherUrl);

  const temp = weatherData.main.temp;
  const wind = weatherData.wind.speed;
  const mainCondition = weatherData.weather[0].main.toLowerCase();
  const description = weatherData.weather[0].description;

  // Simple safety logic based on main weather condition
  let safetyStatus = 'Safe';
  let weatherIcon = '☀️'; // Default sunny

  // Set weather icon and safety based on main condition
  switch (mainCondition) {
    case 'clear':
      weatherIcon = '☀️';
      safetyStatus = 'Safe';
      break;
    case 'clouds':
      weatherIcon = '☁️';
      safetyStatus = 'Safe';
      break;
    case 'rain':
    case 'drizzle':
      weatherIcon = '🌧️';
      safetyStatus = 'Caution';
      break;
    case 'thunderstorm':
      weatherIcon = '⛈️';
      safetyStatus = 'Unsafe';
      break;
    case 'snow':
      weatherIcon = '❄️';
      safetyStatus = 'Caution';
      break;
    case 'mist':
    case 'fog':
    case 'haze':
      weatherIcon = '🌫️';
      safetyStatus = 'Caution';
      break;
    default:
      weatherIcon = '🌤️';
      safetyStatus = 'Safe';
  }

  // Override safety status based on extreme conditions
  if (temp < 0 || temp > 35 || wind > 15) {
    safetyStatus = 'Unsafe';
  } else if (wind > 10 && safetyStatus === 'Safe') {
    safetyStatus = 'Caution';
  }

  res.status(200).json({
    status: 'success',
    data: {
      location: tour.name,
      temperature: `${temp}°C`,
      windSpeed: `${wind} m/s`,
      mainCondition: mainCondition,
      conditions: description,
      weatherIcon: weatherIcon,
      safetyStatus,
    },
  });
});
