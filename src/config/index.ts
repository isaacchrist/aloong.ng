/**
 * System Configuration
 * Loads environment variables and provides typed configuration access
 */

import dotenv from 'dotenv';
import { TransportMode } from '@core/types';

// Load environment variables
dotenv.config();

/**
 * Configuration interface
 */
export interface Config {
    // Server
    port: number;
    nodeEnv: string;

    // Database
    mongodbUri: string;
    mongodbTestUri: string;

    // Graph Configuration
    defaultRadiusMeters: number;
    minLandmarkConnections: number;
    maxLandmarkConnections: number;

    // Transportation Speeds (m/s)
    speeds: {
        [TransportMode.WALKING]: number;
        [TransportMode.CYCLING]: number;
        [TransportMode.DRIVING]: number;
    };

    // Bayesian Learning
    defaultTimeVariance: number;
    observationVariance: number;
    reliabilitySteepness: number;

    // API
    apiRateLimit: number;
    websocketMaxConnections: number;

    // Logging
    logLevel: string;
}

/**
 * Parses an environment variable as a number
 */
function parseNumber(value: string | undefined, defaultValue: number): number {
    if (!value) return defaultValue;
    const parsed = parseFloat(value);
    return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Gets configuration from environment variables with defaults
 */
export const config: Config = {
    // Server
    port: parseNumber(process.env.PORT, 3000),
    nodeEnv: process.env.NODE_ENV || 'development',

    // Database
    mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/aloong',
    mongodbTestUri: process.env.MONGODB_TEST_URI || 'mongodb://localhost:27017/aloong_test',

    // Graph Configuration
    defaultRadiusMeters: parseNumber(process.env.DEFAULT_RADIUS_METERS, 1500),
    minLandmarkConnections: parseNumber(process.env.MIN_LANDMARK_CONNECTIONS, 3),
    maxLandmarkConnections: parseNumber(process.env.MAX_LANDMARK_CONNECTIONS, 15),

    // Transportation Speeds
    speeds: {
        [TransportMode.WALKING]: parseNumber(process.env.WALKING_SPEED, 1.4),
        [TransportMode.CYCLING]: parseNumber(process.env.CYCLING_SPEED, 5.5),
        [TransportMode.DRIVING]: parseNumber(process.env.DRIVING_SPEED, 13.9)
    },

    // Bayesian Learning
    defaultTimeVariance: parseNumber(process.env.DEFAULT_TIME_VARIANCE, 100),
    observationVariance: parseNumber(process.env.OBSERVATION_VARIANCE, 25),
    reliabilitySteepness: parseNumber(process.env.RELIABILITY_STEEPNESS, 0.01),

    // API
    apiRateLimit: parseNumber(process.env.API_RATE_LIMIT, 100),
    websocketMaxConnections: parseNumber(process.env.WEBSOCKET_MAX_CONNECTIONS, 1000),

    // Logging
    logLevel: process.env.LOG_LEVEL || 'info'
};

export default config;
