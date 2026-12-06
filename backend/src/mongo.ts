import mongoose from 'mongoose';
import { config } from './config.js';

let connected = false;
let retryTimeout: ReturnType<typeof setTimeout> | null = null;

mongoose.connection.on('connected', () => {
  connected = true;
  console.log('🍃 MongoDB connected successfully');
});

mongoose.connection.on('disconnected', () => {
  connected = false;
  console.warn('⚠️  MongoDB disconnected! Attempting auto-reconnect in 5 seconds...');
  if (!retryTimeout) {
    retryTimeout = setTimeout(() => {
      retryTimeout = null;
      connectMongo(1, 1).catch(() => {});
    }, 5000);
  }
});

mongoose.connection.on('error', (err) => {
  connected = false;
  console.error('❌ MongoDB event error:', err.message);
});

export async function connectMongo(maxRetries = 5, retryDelaySeconds = 3): Promise<boolean> {
  const uri = config.mongoUri;
  if (!uri) {
    console.warn('⚠️  MONGODB_URI is not defined in .env — running with SQLite only.');
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    connected = true;
    return true;
  }

  const options = {
    serverSelectionTimeoutMS: 20000,
    socketTimeoutMS: 45000,
    maxPoolSize: 10,
    minPoolSize: 0,
    family: 4,
    retryWrites: true,
  };

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 1) {
        console.log(`🔄 Retrying MongoDB connection (${attempt}/${maxRetries})...`);
      }
      const conn = await mongoose.connect(uri, options);
      connected = true;
      console.log(`✅ MongoDB Connected: ${conn.connection.host} (DB: ${conn.connection.name})`);
      return true;
    } catch (err) {
      connected = false;
      console.error(`❌ MongoDB Connection Error (${attempt}/${maxRetries}):`, (err as Error).message);
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelaySeconds * 1000));
      }
    }
  }

  console.error('🚫 Could not connect to MongoDB after retries. Check Atlas IP whitelist (0.0.0.0/0) or DNS.');
  return false;
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1 || connected;
}
