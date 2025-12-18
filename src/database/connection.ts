/**
 * MongoDB Database Connection
 * Configures and manages MongoDB connection
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/aloong';

export interface DatabaseConfig {
    uri: string;
    options?: mongoose.ConnectOptions;
}

/**
 * Connects to MongoDB
 */
export async function connectDatabase(config?: DatabaseConfig): Promise<typeof mongoose> {
    const uri = config?.uri || MONGODB_URI;

    const options: mongoose.ConnectOptions = {
        ...config?.options
    };

    try {
        console.log('🔌 Connecting to MongoDB...');
        const connection = await mongoose.connect(uri, options);
        console.log('✅ MongoDB connected successfully');
        console.log(`   Database: ${connection.connection.db?.databaseName}`);
        return connection;
    } catch (error) {
        console.error('❌ MongoDB connection failed:', error);
        throw error;
    }
}

/**
 * Disconnects from MongoDB
 */
export async function disconnectDatabase(): Promise<void> {
    await mongoose.disconnect();
    console.log('🔌 MongoDB disconnected');
}

/**
 * Gets database connection status
 */
export function getDatabaseStatus(): {
    connected: boolean;
    state: string;
} {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    return {
        connected: mongoose.connection.readyState === 1,
        state: states[mongoose.connection.readyState] || 'unknown'
    };
}

export default mongoose;
