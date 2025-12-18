/**
 * Data Loader Module
 * Loads landmarks from hierarchical folder structure:
 * State → LGA → District → Ward → Street → Estate → Community
 */

import * as fs from 'fs';
import * as path from 'path';
import { Landmark, SubLandmark, Node } from '../core/models/SpatialAnchor';
import { LandmarkCategory, AnchorType } from '../core/types';
import { GeographicEntity, GeographicType } from '../core/models/GeographicEntity';

/**
 * JSON schema for landmark data files
 */
export interface LandmarkData {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    category: LandmarkCategory;
    prominence?: number;
    radius?: number;
    semanticTags?: string[];
    verified?: boolean;
    address?: string;
    metadata?: Record<string, any>;
}

export interface SubLandmarkData {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    category: LandmarkCategory;
    parentLandmarkId?: string;
    address?: string;
    metadata?: Record<string, any>;
}

export interface NodeData {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    nodeType: 'intersection' | 'corner' | 'entrance' | 'path_junction' | 'feature';
    parentSubLandmarkId?: string;
    address?: string;
    metadata?: Record<string, any>;
}

/**
 * Geographic path structure
 */
export interface GeographicPath {
    state: string;
    lga?: string;
    district?: string;
    ward?: string;
    street?: string;
    estate?: string;
    community?: string;
}

/**
 * Data loader class
 */
export class DataLoader {
    constructor(private dataRoot: string) {
        if (!fs.existsSync(dataRoot)) {
            throw new Error(`Data root directory not found: ${dataRoot}`);
        }
    }

    /**
     * Builds the file path from geographic hierarchy
     */
    private buildPath(geoPath: GeographicPath): string {
        const parts: string[] = [this.dataRoot];

        if (geoPath.state) parts.push(geoPath.state);
        if (geoPath.lga) parts.push(geoPath.lga);
        if (geoPath.district) parts.push(geoPath.district);
        if (geoPath.ward) parts.push(geoPath.ward);
        if (geoPath.street) parts.push(geoPath.street);
        if (geoPath.estate) parts.push(geoPath.estate);
        if (geoPath.community) parts.push(geoPath.community);

        return path.join(...parts);
    }

    /**
     * Loads landmarks from a geographic region
     */
    loadLandmarks(geoPath: GeographicPath): Landmark[] {
        const dirPath = this.buildPath(geoPath);
        const filePath = path.join(dirPath, 'landmarks.json');

        if (!fs.existsSync(filePath)) {
            console.warn(`Landmarks file not found: ${filePath}`);
            return [];
        }

        const data: LandmarkData[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

        return data.map(item => new Landmark(
            item.id,
            item.name,
            { latitude: item.latitude, longitude: item.longitude },
            item.category,
            item.prominence || 5,
            item.radius || 1500,
            item.semanticTags || [],
            item.verified || false,
            item.address,
            item.metadata || {}
        ));
    }

    /**
     * Loads sub-landmarks from a geographic region
     */
    loadSubLandmarks(geoPath: GeographicPath): SubLandmark[] {
        const dirPath = this.buildPath(geoPath);
        const filePath = path.join(dirPath, 'sub-landmarks.json');

        if (!fs.existsSync(filePath)) {
            console.warn(`Sub-landmarks file not found: ${filePath}`);
            return [];
        }

        const data: SubLandmarkData[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

        return data.map(item => new SubLandmark(
            item.id,
            item.name,
            { latitude: item.latitude, longitude: item.longitude },
            item.category,
            item.parentLandmarkId,
            item.address,
            item.metadata || {}
        ));
    }

    /**
     * Loads nodes from a geographic region
     */
    loadNodes(geoPath: GeographicPath): Node[] {
        const dirPath = this.buildPath(geoPath);
        const filePath = path.join(dirPath, 'nodes.json');

        if (!fs.existsSync(filePath)) {
            console.warn(`Nodes file not found: ${filePath}`);
            return [];
        }

        const data: NodeData[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

        return data.map(item => new Node(
            item.id,
            item.name,
            { latitude: item.latitude, longitude: item.longitude },
            item.nodeType,
            item.parentSubLandmarkId,
            item.address,
            item.metadata || {}
        ));
    }

    /**
     * Loads all spatial anchors from a geographic region
     */
    loadAllAnchors(geoPath: GeographicPath): {
        landmarks: Landmark[];
        subLandmarks: SubLandmark[];
        nodes: Node[];
    } {
        return {
            landmarks: this.loadLandmarks(geoPath),
            subLandmarks: this.loadSubLandmarks(geoPath),
            nodes: this.loadNodes(geoPath)
        };
    }

    /**
     * Recursively loads all landmarks from a state and its subdivisions
     */
    loadStateRecursive(stateName: string): {
        landmarks: Landmark[];
        subLandmarks: SubLandmark[];
        nodes: Node[];
    } {
        const statePath = path.join(this.dataRoot, stateName);
        const allLandmarks: Landmark[] = [];
        const allSubLandmarks: SubLandmark[] = [];
        const allNodes: Node[] = [];

        const processDirectory = (currentPath: string, geoPath: Partial<GeographicPath>) => {
            // Try to load data from current directory
            const landmarksFile = path.join(currentPath, 'landmarks.json');
            const subLandmarksFile = path.join(currentPath, 'sub-landmarks.json');
            const nodesFile = path.join(currentPath, 'nodes.json');

            if (fs.existsSync(landmarksFile)) {
                const data: LandmarkData[] = JSON.parse(fs.readFileSync(landmarksFile, 'utf-8'));
                allLandmarks.push(...data.map(item => new Landmark(
                    item.id,
                    item.name,
                    { latitude: item.latitude, longitude: item.longitude },
                    item.category,
                    item.prominence || 5,
                    item.radius || 1500,
                    item.semanticTags || [],
                    item.verified || false,
                    item.address,
                    item.metadata || {}
                )));
            }

            if (fs.existsSync(subLandmarksFile)) {
                const data: SubLandmarkData[] = JSON.parse(fs.readFileSync(subLandmarksFile, 'utf-8'));
                allSubLandmarks.push(...data.map(item => new SubLandmark(
                    item.id,
                    item.name,
                    { latitude: item.latitude, longitude: item.longitude },
                    item.category,
                    item.parentLandmarkId,
                    item.address,
                    item.metadata || {}
                )));
            }

            if (fs.existsSync(nodesFile)) {
                const data: NodeData[] = JSON.parse(fs.readFileSync(nodesFile, 'utf-8'));
                allNodes.push(...data.map(item => new Node(
                    item.id,
                    item.name,
                    { latitude: item.latitude, longitude: item.longitude },
                    item.nodeType,
                    item.parentSubLandmarkId,
                    item.address,
                    item.metadata || {}
                )));
            }

            // Recursively process subdirectories
            if (fs.existsSync(currentPath)) {
                const entries = fs.readdirSync(currentPath, { withFileTypes: true });
                for (const entry of entries) {
                    if (entry.isDirectory()) {
                        processDirectory(path.join(currentPath, entry.name), geoPath);
                    }
                }
            }
        };

        processDirectory(statePath, { state: stateName });

        return {
            landmarks: allLandmarks,
            subLandmarks: allSubLandmarks,
            nodes: allNodes
        };
    }

    /**
     * Lists all available states
     */
    listStates(): string[] {
        return fs.readdirSync(this.dataRoot, { withFileTypes: true })
            .filter(entry => entry.isDirectory())
            .map(entry => entry.name);
    }

    /**
     * Lists all LGAs in a state
     */
    listLGAs(stateName: string): string[] {
        const statePath = path.join(this.dataRoot, stateName);
        if (!fs.existsSync(statePath)) {
            return [];
        }

        return fs.readdirSync(statePath, { withFileTypes: true })
            .filter(entry => entry.isDirectory())
            .map(entry => entry.name);
    }
}

/**
 * Convenience function to create a data loader
 */
export function createDataLoader(dataRoot: string): DataLoader {
    return new DataLoader(dataRoot);
}
