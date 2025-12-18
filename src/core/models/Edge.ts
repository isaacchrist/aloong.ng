/**
 * Edge Model
 * Represents connections between spatial anchors in the navigation graph
 */

import { CardinalDirection, RoadType } from '../types';

/**
 * Edge weight containing distance, time, and reliability metrics
 */
export interface EdgeWeight {
    distance: number;              // Meters
    estimatedTime: number;         // Seconds (mean)
    timeVariance?: number;         // Variance for probabilistic estimation
    reliability?: number;          // 0-1 confidence score
    cost?: number;                 // Currency units (optional)
    environmentalImpact?: number;  // CO2 grams (optional)
}

/**
 * Travel restrictions on an edge
 */
export interface EdgeRestrictions {
    oneWay?: boolean;
    vehicleTypes?: string[];       // ['car', 'bicycle', 'pedestrian']
    timeRestrictions?: string;     // e.g., "06:00-22:00"
    maxWeight?: number;            // kg, for vehicle weight limits
    maxHeight?: number;            // meters, for clearance limits
}

/**
 * Edge interface
 */
export interface IEdge {
    id: string;
    fromAnchorId: string;
    toAnchorId: string;
    direction: CardinalDirection;
    weights: EdgeWeight;
    roadType?: RoadType;
    traversable: boolean;
    restrictions?: EdgeRestrictions;
    observationCount: number;
    lastObserved?: Date;
}

/**
 * Edge class
 */
export class Edge implements IEdge {
    constructor(
        public id: string,
        public fromAnchorId: string,
        public toAnchorId: string,
        public direction: CardinalDirection,
        public weights: EdgeWeight,
        public traversable: boolean = true,
        public roadType?: RoadType,
        public restrictions?: EdgeRestrictions,
        public observationCount: number = 0,
        public lastObserved?: Date
    ) {
        this.validate();
    }

    /**
     * Validates edge properties
     */
    private validate(): void {
        if (this.fromAnchorId === this.toAnchorId) {
            throw new Error('Edge cannot connect an anchor to itself (no self-loops allowed).');
        }

        if (this.weights.distance <= 0) {
            throw new Error(`Invalid distance: ${this.weights.distance}. Must be positive.`);
        }

        if (this.weights.estimatedTime < 0) {
            throw new Error(`Invalid estimated time: ${this.weights.estimatedTime}. Cannot be negative.`);
        }

        if (this.weights.reliability !== undefined &&
            (this.weights.reliability < 0 || this.weights.reliability > 1)) {
            throw new Error(`Invalid reliability: ${this.weights.reliability}. Must be between 0 and 1.`);
        }
    }

    /**
     * Updates edge weight based on new observation
     */
    updateWeight(newWeight: Partial<EdgeWeight>): void {
        this.weights = {
            ...this.weights,
            ...newWeight
        };
        this.observationCount++;
        this.lastObserved = new Date();
    }

    /**
     * Checks if edge is traversable by given vehicle type
     */
    isTraversableBy(vehicleType: string): boolean {
        if (!this.traversable) {
            return false;
        }

        if (this.restrictions?.vehicleTypes) {
            return this.restrictions.vehicleTypes.includes(vehicleType);
        }

        return true;
    }

    /**
     * Checks if edge is accessible at given time
     */
    isAccessibleAt(time: Date): boolean {
        if (!this.restrictions?.timeRestrictions) {
            return true;
        }

        // Parse time restrictions (format: "HH:MM-HH:MM")
        const [start, end] = this.restrictions.timeRestrictions.split('-');
        const [startHour, startMin] = start.split(':').map(Number);
        const [endHour, endMin] = end.split(':').map(Number);

        const timeMinutes = time.getHours() * 60 + time.getMinutes();
        const startMinutes = startHour * 60 + startMin;
        const endMinutes = endHour * 60 + endMin;

        return timeMinutes >= startMinutes && timeMinutes <= endMinutes;
    }

    /**
     * Serializes to JSON
     */
    toJSON(): IEdge {
        return {
            id: this.id,
            fromAnchorId: this.fromAnchorId,
            toAnchorId: this.toAnchorId,
            direction: this.direction,
            weights: this.weights,
            roadType: this.roadType,
            traversable: this.traversable,
            restrictions: this.restrictions,
            observationCount: this.observationCount,
            lastObserved: this.lastObserved
        };
    }
}
