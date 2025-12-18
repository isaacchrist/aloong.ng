/**
 * Geospatial Utility Functions
 * Haversine distance, bearing calculation, cardinal direction mapping
 */

import { Coordinates, CardinalDirection } from '../types';

/**
 * Earth's radius in meters
 */
const EARTH_RADIUS_METERS = 6371000;

/**
 * Converts degrees to radians
 */
function toRadians(degrees: number): number {
    return degrees * Math.PI / 180;
}

/**
 * Converts radians to degrees
 */
function toDegrees(radians: number): number {
    return radians * 180 / Math.PI;
}

/**
 * Calculates the Haversine distance between two coordinates
 * Returns distance in meters
 * 
 * @param coord1 - First coordinate
 * @param coord2 - Second coordinate
 * @returns Distance in meters
 */
export function haversineDistance(coord1: Coordinates, coord2: Coordinates): number {
    const φ1 = toRadians(coord1.latitude);
    const φ2 = toRadians(coord2.latitude);
    const Δφ = toRadians(coord2.latitude - coord1.latitude);
    const Δλ = toRadians(coord2.longitude - coord1.longitude);

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) *
        Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return EARTH_RADIUS_METERS * c;
}

/**
 * Calculates the initial bearing (forward azimuth) from coord1 to coord2
 * Returns bearing in degrees (0-360), where 0 is North, 90 is East, etc.
 * 
 * @param from - Starting coordinate
 * @param to - Ending coordinate
 * @returns Bearing in degrees (0-360)
 */
export function getBearing(from: Coordinates, to: Coordinates): number {
    const φ1 = toRadians(from.latitude);
    const φ2 = toRadians(to.latitude);
    const Δλ = toRadians(to.longitude - from.longitude);

    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1) * Math.sin(φ2) -
        Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

    let bearing = toDegrees(Math.atan2(y, x));

    // Normalize to 0-360
    bearing = (bearing + 360) % 360;

    return bearing;
}

/**
 * Maps a bearing (0-360 degrees) to a cardinal direction
 * 
 * @param bearing - Bearing in degrees (0-360)
 * @returns Cardinal direction
 */
export function bearingToCardinalDirection(bearing: number): CardinalDirection {
    // Normalize bearing to 0-360
    bearing = ((bearing % 360) + 360) % 360;

    // 8-sector classification
    // N: 337.5-22.5, NE: 22.5-67.5, E: 67.5-112.5, etc.
    if (bearing >= 337.5 || bearing < 22.5) return CardinalDirection.N;
    if (bearing >= 22.5 && bearing < 67.5) return CardinalDirection.NE;
    if (bearing >= 67.5 && bearing < 112.5) return CardinalDirection.E;
    if (bearing >= 112.5 && bearing < 157.5) return CardinalDirection.SE;
    if (bearing >= 157.5 && bearing < 202.5) return CardinalDirection.S;
    if (bearing >= 202.5 && bearing < 247.5) return CardinalDirection.SW;
    if (bearing >= 247.5 && bearing < 292.5) return CardinalDirection.W;
    return CardinalDirection.NW;
}

/**
 * Gets the cardinal direction from one coordinate to another
 * 
 * @param from - Starting coordinate
 * @param to - Ending coordinate
 * @returns Cardinal direction
 */
export function getCardinalDirection(from: Coordinates, to: Coordinates): CardinalDirection {
    const bearing = getBearing(from, to);
    return bearingToCardinalDirection(bearing);
}

/**
 * Validates if coordinates are within valid bounds
 * Latitude: -90 to 90, Longitude: -180 to 180
 * 
 * @param coords - Coordinates to validate
 * @returns true if valid, false otherwise
 */
export function isValidCoordinate(coords: Coordinates): boolean {
    return coords.latitude >= -90 &&
        coords.latitude <= 90 &&
        coords.longitude >= -180 &&
        coords.longitude <= 180;
}

/**
 * Calculates the midpoint between two coordinates
 * 
 * @param coord1 - First coordinate
 * @param coord2 - Second coordinate
 * @returns Midpoint coordinate
 */
export function getMidpoint(coord1: Coordinates, coord2: Coordinates): Coordinates {
    const φ1 = toRadians(coord1.latitude);
    const φ2 = toRadians(coord2.latitude);
    const λ1 = toRadians(coord1.longitude);
    const Δλ = toRadians(coord2.longitude - coord1.longitude);

    const Bx = Math.cos(φ2) * Math.cos(Δλ);
    const By = Math.cos(φ2) * Math.sin(Δλ);

    const φ3 = Math.atan2(
        Math.sin(φ1) + Math.sin(φ2),
        Math.sqrt((Math.cos(φ1) + Bx) * (Math.cos(φ1) + Bx) + By * By)
    );

    const λ3 = λ1 + Math.atan2(By, Math.cos(φ1) + Bx);

    return {
        latitude: toDegrees(φ3),
        longitude: toDegrees(λ3)
    };
}

/**
 * Calculates a destination point given a start point, bearing, and distance
 * 
 * @param start - Starting coordinate
 * @param bearing - Bearing in degrees
 * @param distance - Distance in meters
 * @returns Destination coordinate
 */
export function getDestinationPoint(
    start: Coordinates,
    bearing: number,
    distance: number
): Coordinates {
    const φ1 = toRadians(start.latitude);
    const λ1 = toRadians(start.longitude);
    const θ = toRadians(bearing);
    const δ = distance / EARTH_RADIUS_METERS;

    const φ2 = Math.asin(
        Math.sin(φ1) * Math.cos(δ) +
        Math.cos(φ1) * Math.sin(δ) * Math.cos(θ)
    );

    const λ2 = λ1 + Math.atan2(
        Math.sin(θ) * Math.sin(δ) * Math.cos(φ1),
        Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2)
    );

    return {
        latitude: toDegrees(φ2),
        longitude: toDegrees(λ2)
    };
}

/**
 * Checks if a point is within a circular radius of a center point
 * 
 * @param center - Center coordinate
 * @param point - Point to check
 * @param radiusMeters - Radius in meters
 * @returns true if point is within radius
 */
export function isWithinRadius(
    center: Coordinates,
    point: Coordinates,
    radiusMeters: number
): boolean {
    const distance = haversineDistance(center, point);
    return distance <= radiusMeters;
}

/**
 * Calculates a bounding box around a center point with given radius
 * Returns {minLat, maxLat, minLon, maxLon}
 * 
 * @param center - Center coordinate
 * @param radiusMeters - Radius in meters
 * @returns Bounding box coordinates
 */
export function getBoundingBox(
    center: Coordinates,
    radiusMeters: number
): { minLat: number; maxLat: number; minLon: number; maxLon: number } {
    // Calculate points at cardinal directions
    const north = getDestinationPoint(center, 0, radiusMeters);
    const south = getDestinationPoint(center, 180, radiusMeters);
    const east = getDestinationPoint(center, 90, radiusMeters);
    const west = getDestinationPoint(center, 270, radiusMeters);

    return {
        minLat: south.latitude,
        maxLat: north.latitude,
        minLon: west.longitude,
        maxLon: east.longitude
    };
}
