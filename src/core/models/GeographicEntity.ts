/**
 * Geographic Hierarchy Model
 * Represents the State → LGA → District → Ward → Street → Estate structure
 */

import { GeographicType, Coordinates } from '../types';

/**
 * GeoJSON polygon for boundary representation
 */
export interface GeoJSONPolygon {
    type: 'Polygon';
    coordinates: number[][][]; // Array of linear rings
}

/**
 * Geographic Entity in the hierarchy
 */
export interface IGeographicEntity {
    id: string;
    name: string;
    type: GeographicType;
    parentId?: string;
    boundary?: GeoJSONPolygon;
    center: Coordinates;
    metadata?: Record<string, any>;
}

/**
 * Complete geographic hierarchy from state to estate
 */
export interface IGeographicHierarchy {
    state: IGeographicEntity;
    lga?: IGeographicEntity;
    district?: IGeographicEntity;
    ward?: IGeographicEntity;
    street?: IGeographicEntity;
    estate?: IGeographicEntity;
}

/**
 * GeographicEntity class
 */
export class GeographicEntity implements IGeographicEntity {
    constructor(
        public id: string,
        public name: string,
        public type: GeographicType,
        public center: Coordinates,
        public parentId?: string,
        public boundary?: GeoJSONPolygon,
        public metadata: Record<string, any> = {}
    ) {
        if (!name || name.trim().length === 0) {
            throw new Error('Geographic entity name cannot be empty.');
        }
    }

    /**
     * Checks if this entity is a child of the specified parent
     */
    isChildOf(parentId: string): boolean {
        return this.parentId === parentId;
    }

    /**
     * Serializes to JSON
     */
    toJSON(): IGeographicEntity {
        return {
            id: this.id,
            name: this.name,
            type: this.type,
            parentId: this.parentId,
            boundary: this.boundary,
            center: this.center,
            metadata: this.metadata
        };
    }
}
