/**
 * Base Spatial Anchor model
 * Represents any location in the landmark hierarchy (Landmark, SubLandmark, or Node)
 */

import {
    AnchorType,
    LandmarkCategory,
    Coordinates,
    Metadata
} from '../types';

/**
 * Base interface for all spatial anchors
 */
export interface ISpatialAnchor {
    id: string;
    type: AnchorType;
    name: string;
    coordinates: Coordinates;
    address?: string;
    metadata: Metadata;
    createdAt: Date;
    updatedAt: Date;
}

/**
 * Primary Landmark (Tier 1)
 * Major infrastructure, prominent buildings, cultural sites
 */
export interface ILandmark extends ISpatialAnchor {
    type: AnchorType.LANDMARK;
    category: LandmarkCategory;
    prominence: number;        // 1-10 scale indicating importance
    radius: number;            // Radius of influence in meters (typically 1000-2000)
    semanticTags: string[];    // Additional descriptive tags
    verified: boolean;         // Whether landmark has been verified/curated
}

/**
 * Sub-Landmark (Tier 2)
 * Intermediate waypoints for resolution enhancement
 */
export interface ISubLandmark extends ISpatialAnchor {
    type: AnchorType.SUB_LANDMARK;
    parentLandmarkId?: string; // Reference to nearest primary landmark
    category: LandmarkCategory;
}

/**
 * Node (Tier 3)
 * Fine-grained waypoints for high-precision navigation
 */
export interface INode extends ISpatialAnchor {
    type: AnchorType.NODE;
    parentSubLandmarkId?: string;
    nodeType: 'intersection' | 'corner' | 'entrance' | 'path_junction' | 'feature';
}

/**
 * Base SpatialAnchor class
 */
export class SpatialAnchor implements ISpatialAnchor {
    constructor(
        public id: string,
        public type: AnchorType,
        public name: string,
        public coordinates: Coordinates,
        public address: string | undefined,
        public metadata: Metadata,
        public createdAt: Date = new Date(),
        public updatedAt: Date = new Date()
    ) {
        this.validate();
    }

    /**
     * Validates coordinate bounds
     */
    protected validate(): void {
        const { latitude, longitude } = this.coordinates;

        if (latitude < -90 || latitude > 90) {
            throw new Error(`Invalid latitude: ${latitude}. Must be between -90 and 90.`);
        }

        if (longitude < -180 || longitude > 180) {
            throw new Error(`Invalid longitude: ${longitude}. Must be between -180 and 180.`);
        }

        if (!this.name || this.name.trim().length === 0) {
            throw new Error('Spatial anchor name cannot be empty.');
        }
    }

    /**
     * Updates the anchor's timestamp
     */
    touch(): void {
        this.updatedAt = new Date();
    }

    /**
     * Serializes to JSON
     */
    toJSON(): ISpatialAnchor {
        return {
            id: this.id,
            type: this.type,
            name: this.name,
            coordinates: this.coordinates,
            address: this.address,
            metadata: this.metadata,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt
        };
    }
}

/**
 * Landmark class (Tier 1)
 */
export class Landmark extends SpatialAnchor implements ILandmark {
    public readonly type = AnchorType.LANDMARK;

    constructor(
        id: string,
        name: string,
        coordinates: Coordinates,
        public category: LandmarkCategory,
        public prominence: number = 5,
        public radius: number = 1500,
        public semanticTags: string[] = [],
        public verified: boolean = false,
        address?: string,
        metadata: Metadata = {}
    ) {
        super(id, AnchorType.LANDMARK, name, coordinates, address, metadata);

        if (prominence < 1 || prominence > 10) {
            throw new Error(`Invalid prominence: ${prominence}. Must be between 1 and 10.`);
        }

        if (radius < 100 || radius > 5000) {
            throw new Error(`Invalid radius: ${radius}. Must be between 100 and 5000 meters.`);
        }
    }

    toJSON(): ILandmark {
        return {
            ...super.toJSON(),
            type: AnchorType.LANDMARK,
            category: this.category,
            prominence: this.prominence,
            radius: this.radius,
            semanticTags: this.semanticTags,
            verified: this.verified
        };
    }
}

/**
 * SubLandmark class (Tier 2)
 */
export class SubLandmark extends SpatialAnchor implements ISubLandmark {
    public readonly type = AnchorType.SUB_LANDMARK;

    constructor(
        id: string,
        name: string,
        coordinates: Coordinates,
        public category: LandmarkCategory,
        public parentLandmarkId?: string,
        address?: string,
        metadata: Metadata = {}
    ) {
        super(id, AnchorType.SUB_LANDMARK, name, coordinates, address, metadata);
    }

    toJSON(): ISubLandmark {
        return {
            ...super.toJSON(),
            type: AnchorType.SUB_LANDMARK,
            parentLandmarkId: this.parentLandmarkId,
            category: this.category
        };
    }
}

/**
 * Node class (Tier 3)
 */
export class Node extends SpatialAnchor implements INode {
    public readonly type = AnchorType.NODE;

    constructor(
        id: string,
        name: string,
        coordinates: Coordinates,
        public nodeType: 'intersection' | 'corner' | 'entrance' | 'path_junction' | 'feature',
        public parentSubLandmarkId?: string,
        address?: string,
        metadata: Metadata = {}
    ) {
        super(id, AnchorType.NODE, name, coordinates, address, metadata);
    }

    toJSON(): INode {
        return {
            ...super.toJSON(),
            type: AnchorType.NODE,
            nodeType: this.nodeType,
            parentSubLandmarkId: this.parentSubLandmarkId
        };
    }
}
