/**
 * Core type definitions for the Aloong Navigation System
 * Defines spatial coordinates, anchor types, and cardinal directions
 */

/**
 * WGS84 Geographic Coordinates
 */
export interface Coordinates {
    latitude: number;  // Decimal degrees, -90 to 90
    longitude: number; // Decimal degrees, -180 to 180
}

/**
 * Spatial anchor classification hierarchy
 */
export enum AnchorType {
    LANDMARK = 'landmark',
    SUB_LANDMARK = 'sub_landmark',
    NODE = 'node',
    BUSTOP = 'bustop',
    JUNCTION = 'junction'
}

/**
 * Landmark categorization for semantic meaning
 */
export enum LandmarkCategory {
    INFRASTRUCTURE = 'infrastructure',    // Airports, train stations, bus terminals
    BUILDING = 'building',                // Offices, apartments, generic structures
    CULTURAL = 'cultural',                // Museums, theaters, monuments
    NATURAL = 'natural',                  // Parks, rivers, lakes, hills
    COMMERCIAL = 'commercial',            // Markets, malls, shops
    RESIDENTIAL = 'residential',          // Housing estates, apartment complexes
    SERVICE = 'service'                   // Hospitals, schools, police, fire stations
}

/**
 * Cardinal and intercardinal directions (8-point compass)
 */
export enum CardinalDirection {
    N = 'north',
    NE = 'northeast',
    E = 'east',
    SE = 'southeast',
    S = 'south',
    SW = 'southwest',
    W = 'west',
    NW = 'northwest'
}

/**
 * Transportation modes affecting route calculation
 */
export enum TransportMode {
    WALKING = 'walking',
    CYCLING = 'cycling',
    DRIVING = 'driving',
    AUTONOMOUS = 'autonomous'
}

/**
 * Route optimization criteria
 */
export enum OptimizationCriteria {
    DISTANCE = 'distance',      // Minimize total distance
    TIME = 'time',              // Minimize estimated travel time
    RELIABILITY = 'reliability' // Maximize route reliability (minimize variance)
}

/**
 * Road type classification
 */
export enum RoadType {
    HIGHWAY = 'highway',
    ARTERIAL = 'arterial',
    LOCAL = 'local',
    PATH = 'path',
    PEDESTRIAN = 'pedestrian'
}

/**
 * Geographic entity types in hierarchical structure
 */
export enum GeographicType {
    STATE = 'state',
    LGA = 'lga',           // Local Government Area
    DISTRICT = 'district',
    WARD = 'ward',
    COMMUNITY = 'community',
    ESTATE = 'estate',
    STREET = 'street'
}

/**
 * Utility type for extensible metadata
 */
export type Metadata = Record<string, any>;

/**
 * Traffic level classification
 */
export enum TrafficLevel {
    LOW = 'low',
    MEDIUM = 'medium',
    HIGH = 'high'
}
