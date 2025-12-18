import { ISpatialAnchor, SpatialAnchor } from './SpatialAnchor';
import { AnchorType, Coordinates, Metadata } from '../types';

/**
 * Bustop Model
 * Represents a bus stop with information about connected road length relative to landmarks.
 */
export interface IBustop extends ISpatialAnchor {
    type: AnchorType.BUSTOP;
    roadLengthConnected: number; // Length of road connected at this spot
    relativeLandmarks: {
        landmarkId: string;
        distance: number;
        direction: string;
    }[];
}

/**
 * Junction Model
 * Represents a point where multiple road networks meet.
 */
export interface IJunction extends ISpatialAnchor {
    type: AnchorType.JUNCTION;
    connectedRoadNetworks: string[]; // IDs of connecting RoadNetworks
}

/**
 * Road Network Model
 * Represents a road segment covering distances across landmarks.
 */
export interface IRoadNetwork {
    id: string;
    name: string;
    type: 'road_network';
    totalDistance: number;
    landmarksOnRoute: string[]; // IDs of landmarks covered by this road
    metadata?: Metadata;
}

// Implementations

export class Bustop extends SpatialAnchor implements IBustop {
    public readonly type = AnchorType.BUSTOP;

    constructor(
        id: string,
        name: string,
        coordinates: Coordinates,
        public roadLengthConnected: number,
        public relativeLandmarks: { landmarkId: string; distance: number; direction: string }[],
        address?: string,
        metadata: Metadata = {}
    ) {
        super(id, AnchorType.BUSTOP, name, coordinates, address, metadata);
    }
}

export class Junction extends SpatialAnchor implements IJunction {
    public readonly type = AnchorType.JUNCTION;

    constructor(
        id: string,
        name: string,
        coordinates: Coordinates,
        public connectedRoadNetworks: string[],
        address?: string,
        metadata: Metadata = {}
    ) {
        super(id, AnchorType.JUNCTION, name, coordinates, address, metadata);
    }
}

export class RoadNetwork implements IRoadNetwork {
    public readonly type = 'road_network';

    constructor(
        public id: string,
        public name: string,
        public totalDistance: number,
        public landmarksOnRoute: string[],
        public metadata: Metadata = {}
    ) { }
}
