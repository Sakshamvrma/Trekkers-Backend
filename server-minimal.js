console.log('Starting minimal server...');

const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: './config.env' });
const app = require('./app-minimal');

const DB = process.env.DATABASE.replace(
  '<PASSWORD>',
  process.env.DATABASE_PASSWORD,
);

console.log('Connecting to database...');
mongoose
  .connect(DB)
  .then(() => {
    console.log('✅ DB connection successful!');

    const port = 3000;
    app.listen(port, () => {
      console.log(`✅ Minimal server running on port ${port}...`);
      console.log(`🌐 Test it at: http://localhost:${port}/api/v1/tours`);
    });
  })
  .catch((err) => {
    console.error('❌ Database connection failed:', err.message);
  });
