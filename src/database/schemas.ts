/**
 * MongoDB Schemas for Aloong Navigation System
 * Persists landmarks, edges, observations, and routes
 */

import mongoose, { Schema, Document } from 'mongoose';

// ============================================
// LANDMARK SCHEMA
// ============================================

export interface ILandmarkDoc extends Document {
    anchorId: string;        // Unique application ID
    name: string;
    type: 'landmark' | 'sub_landmark' | 'node';
    category: string;
    coordinates: {
        latitude: number;
        longitude: number;
    };
    prominence?: number;
    radius?: number;
    semanticTags?: string[];
    verified: boolean;
    address?: string;
    parentId?: string;       // Parent landmark/sub-landmark ID
    geographic: {
        state?: string;
        lga?: string;
        district?: string;
        ward?: string;
        street?: string;
        estate?: string;
    };
    metadata?: Record<string, any>;
    createdAt: Date;
    updatedAt: Date;
}

const LandmarkSchema = new Schema<ILandmarkDoc>({
    anchorId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, index: true },
    type: { type: String, enum: ['landmark', 'sub_landmark', 'node'], required: true, index: true },
    category: { type: String, required: true, index: true },
    coordinates: {
        latitude: { type: Number, required: true },
        longitude: { type: Number, required: true }
    },
    prominence: { type: Number, default: 5 },
    radius: { type: Number, default: 1500 },
    semanticTags: [{ type: String }],
    verified: { type: Boolean, default: false },
    address: String,
    parentId: { type: String, index: true },
    geographic: {
        state: { type: String, index: true },
        lga: { type: String, index: true },
        district: String,
        ward: String,
        street: String,
        estate: String
    },
    metadata: Schema.Types.Mixed
}, {
    timestamps: true
});

// Geospatial index for location queries
LandmarkSchema.index({ 'coordinates.latitude': 1, 'coordinates.longitude': 1 });

export const LandmarkModel = mongoose.model<ILandmarkDoc>('Landmark', LandmarkSchema);

// ============================================
// EDGE SCHEMA
// ============================================

export interface IEdgeDoc extends Document {
    edgeId: string;
    fromAnchorId: string;
    toAnchorId: string;
    direction: string;
    weights: {
        distance: number;
        estimatedTime: number;
        timeVariance: number;
        reliability: number;
    };
    traversable: boolean;
    roadType?: string;
    restrictions?: string[];
    observationCount: number;
    createdAt: Date;
    updatedAt: Date;
}

const EdgeSchema = new Schema<IEdgeDoc>({
    edgeId: { type: String, required: true, unique: true, index: true },
    fromAnchorId: { type: String, required: true, index: true },
    toAnchorId: { type: String, required: true, index: true },
    direction: { type: String, required: true },
    weights: {
        distance: { type: Number, required: true },
        estimatedTime: { type: Number, required: true },
        timeVariance: { type: Number, default: 100 },
        reliability: { type: Number, default: 0.5 }
    },
    traversable: { type: Boolean, default: true },
    roadType: String,
    restrictions: [String],
    observationCount: { type: Number, default: 0 }
}, {
    timestamps: true
});

// Compound index for edge lookups
EdgeSchema.index({ fromAnchorId: 1, toAnchorId: 1 });

export const EdgeModel = mongoose.model<IEdgeDoc>('Edge', EdgeSchema);

// ============================================
// OBSERVATION SCHEMA (Training Data)
// ============================================

export interface IObservationDoc extends Document {
    edgeId: string;
    observedTime: number;     // seconds
    transportMode: string;
    timestamp: Date;
    conditions?: {
        weather?: string;
        trafficLevel?: string;
        dayOfWeek?: number;
        hourOfDay?: number;
        isRushHour?: boolean;
    };
    deviceId?: string;        // Anonymized device identifier
    accuracy?: number;        // GPS accuracy
    valid: boolean;           // Whether observation passed validation
    createdAt: Date;
}

const ObservationSchema = new Schema<IObservationDoc>({
    edgeId: { type: String, required: true, index: true },
    observedTime: { type: Number, required: true },
    transportMode: { type: String, required: true, index: true },
    timestamp: { type: Date, required: true, index: true },
    conditions: {
        weather: String,
        trafficLevel: String,
        dayOfWeek: Number,
        hourOfDay: Number,
        isRushHour: Boolean
    },
    deviceId: String,
    accuracy: Number,
    valid: { type: Boolean, default: true }
}, {
    timestamps: true
});

// Time-based indexes for analytics
ObservationSchema.index({ timestamp: -1 });
ObservationSchema.index({ edgeId: 1, timestamp: -1 });

export const ObservationModel = mongoose.model<IObservationDoc>('Observation', ObservationSchema);

// ============================================
// ROUTE HISTORY SCHEMA
// ============================================

export interface IRouteHistoryDoc extends Document {
    routeId: string;
    origin: {
        anchorId: string;
        name: string;
        coordinates: { latitude: number; longitude: number };
    };
    destination: {
        anchorId: string;
        name: string;
        coordinates: { latitude: number; longitude: number };
    };
    waypointIds: string[];
    totalDistance: number;
    estimatedTime: number;
    actualTime?: number;      // If journey was completed
    transportMode: string;
    confidenceScore: number;
    completed: boolean;
    startedAt?: Date;
    completedAt?: Date;
    createdAt: Date;
}

const RouteHistorySchema = new Schema<IRouteHistoryDoc>({
    routeId: { type: String, required: true, unique: true, index: true },
    origin: {
        anchorId: { type: String, required: true },
        name: String,
        coordinates: {
            latitude: Number,
            longitude: Number
        }
    },
    destination: {
        anchorId: { type: String, required: true },
        name: String,
        coordinates: {
            latitude: Number,
            longitude: Number
        }
    },
    waypointIds: [String],
    totalDistance: { type: Number, required: true },
    estimatedTime: { type: Number, required: true },
    actualTime: Number,
    transportMode: { type: String, required: true },
    confidenceScore: { type: Number, default: 0.5 },
    completed: { type: Boolean, default: false },
    startedAt: Date,
    completedAt: Date
}, {
    timestamps: true
});

export const RouteHistoryModel = mongoose.model<IRouteHistoryDoc>('RouteHistory', RouteHistorySchema);
