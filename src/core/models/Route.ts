/**
 * Route Model
 * Represents a calculated path from origin to destination
 */

import { ISpatialAnchor } from './SpatialAnchor';
import { IEdge } from './Edge';
import { CardinalDirection, TransportMode, TrafficLevel } from '../types';

/**
 * Single segment in a route
 */
export interface RouteSegment {
    fromAnchor: ISpatialAnchor;
    toAnchor: ISpatialAnchor;
    edge: IEdge;
    direction: CardinalDirection;
    cumulativeDistance: number;      // Total distance from origin (meters)
    cumulativeTime: number;          // Total time from origin (seconds)
    instruction?: string;            // Human-readable instruction
}

/**
 * Route metadata
 */
export interface RouteMetadata {
    transportMode: TransportMode;
    weatherConditions?: string;
    trafficLevel?: TrafficLevel;
    userPreferences?: Record<string, any>;
    computationTime?: number;        // Milliseconds taken to compute route
    anchorsConsidered?: number;      // Number of anchors explored during search
}

/**
 * Route interface
 */
export interface IRoute {
    id: string;
    segments: RouteSegment[];
    origin: ISpatialAnchor;
    destination: ISpatialAnchor;
    totalDistance: number;           // Meters
    estimatedTime: number;           // Seconds
    confidenceScore: number;         // 0-1 probability of optimality
    alternatives?: IRoute[];         // Alternative route options
    createdAt: Date;
    metadata: RouteMetadata;
    explanation?: string;            // Why this route was selected
}

/**
 * Route class
 */
export class Route implements IRoute {
    constructor(
        public id: string,
        public segments: RouteSegment[],
        public origin: ISpatialAnchor,
        public destination: ISpatialAnchor,
        public totalDistance: number,
        public estimatedTime: number,
        public confidenceScore: number,
        public metadata: RouteMetadata,
        public createdAt: Date = new Date(),
        public alternatives?: IRoute[],
        public explanation?: string
    ) {
        this.validate();
    }

    /**
     * Validates route properties
     */
    private validate(): void {
        if (this.segments.length === 0) {
            throw new Error('Route must contain at least one segment.');
        }

        if (this.confidenceScore < 0 || this.confidenceScore > 1) {
            throw new Error(`Invalid confidence score: ${this.confidenceScore}. Must be between 0 and 1.`);
        }

        if (this.totalDistance < 0 || this.estimatedTime < 0) {
            throw new Error('Total distance and estimated time must be non-negative.');
        }

        // Validate segment continuity
        for (let i = 0; i < this.segments.length - 1; i++) {
            const current = this.segments[i];
            const next = this.segments[i + 1];

            if (current.toAnchor.id !== next.fromAnchor.id) {
                throw new Error(`Route segments are not continuous at index ${i}. ` +
                    `Segment ${i} ends at ${current.toAnchor.id}, but segment ${i + 1} starts at ${next.fromAnchor.id}.`);
            }
        }
    }

    /**
     * Gets the number of segments in the route
     */
    get segmentCount(): number {
        return this.segments.length;
    }

    /**
     * Gets the number of waypoints (unique anchors) in the route
     */
    get waypointCount(): number {
        const uniqueAnchors = new Set<string>();
        uniqueAnchors.add(this.origin.id);

        for (const segment of this.segments) {
            uniqueAnchors.add(segment.toAnchor.id);
        }

        return uniqueAnchors.size;
    }

    /**
     * Gets all landmark names along the route
     */
    getLandmarkSequence(): string[] {
        const landmarks: string[] = [this.origin.name];

        for (const segment of this.segments) {
            landmarks.push(segment.toAnchor.name);
        }

        return landmarks;
    }

    /**
     * Generates human-readable turn-by-turn directions
     */
    generateDirections(): string[] {
        const directions: string[] = [];

        for (let i = 0; i < this.segments.length; i++) {
            const segment = this.segments[i];
            const direction = segment.instruction ||
                `Head ${segment.direction} toward ${segment.toAnchor.name}`;
            directions.push(direction);
        }

        return directions;
    }

    /**
     * Calculates the route's reliability (inverse of time variance)
     */
    calculateReliability(): number {
        if (this.segments.length === 0) return 0;

        let totalVariance = 0;
        let validSegments = 0;

        for (const segment of this.segments) {
            if (segment.edge.weights.timeVariance !== undefined) {
                totalVariance += segment.edge.weights.timeVariance;
                validSegments++;
            }
        }

        if (validSegments === 0) return 0.5; // Neutral reliability if no variance data

        const avgVariance = totalVariance / validSegments;
        // Map variance to 0-1 reliability using sigmoid
        const k = 0.01;
        return 1 / (1 + Math.exp(k * (avgVariance - 100)));
    }

    /**
     * Serializes to JSON
     */
    toJSON(): IRoute {
        return {
            id: this.id,
            segments: this.segments,
            origin: this.origin,
            destination: this.destination,
            totalDistance: this.totalDistance,
            estimatedTime: this.estimatedTime,
            confidenceScore: this.confidenceScore,
            alternatives: this.alternatives,
            createdAt: this.createdAt,
            metadata: this.metadata,
            explanation: this.explanation
        };
    }
}
