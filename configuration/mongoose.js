const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI;

if (!uri) {
  console.error('MONGODB_URI is not set');
} else {
  mongoose
    .connect(uri, { serverSelectionTimeoutMS: 8000 })
    .then(() => console.log('Connected to Database'))
    .catch((err) => console.error('MongoDB connection error:', err.message));
}

const db = mongoose.connection;

module.exports = db;