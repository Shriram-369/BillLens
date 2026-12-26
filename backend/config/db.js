const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.includes('YOUR_MONGODB_ATLAS')) {
    console.error(
      '[CONFIG ERROR] MONGODB_URI is missing or still contains placeholder text. Set it in backend/.env.',
    );
    return false;
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    console.log(`[DB] MongoDB connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.error('[DB ERROR] MongoDB connection failed. Check the database address and credentials.');
    return false;
  }
};

module.exports = connectDB;
