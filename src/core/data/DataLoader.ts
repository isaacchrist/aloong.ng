import * as fs from 'fs';
import * as path from 'path';
import { ISpatialAnchor, Landmark, SubLandmark, Node } from '../models/SpatialAnchor';
import { Bustop, Junction, RoadNetwork } from '../models/StreetNetwork';
import { LandmarkCategory } from '../types';

export class FileSystemDataLoader {
    private dataRoot: string;

    constructor(dataRoot: string = 'data') {
        this.dataRoot = path.resolve(process.cwd(), dataRoot);
    }

    /**
     * Recursively loads all spatial anchors (Landmarks, Subs, Nodes, Bustops, Junctions)
     */
    public loadAnchors(): ISpatialAnchor[] {
        const anchors: ISpatialAnchor[] = [];
        if (!fs.existsSync(this.dataRoot)) return [];
        this.traverseForAnchors(this.dataRoot, anchors);
        return anchors;
    }

    /**
     * Recursively loads all road networks
     */
    public loadRoadNetworks(): RoadNetwork[] {
        const networks: RoadNetwork[] = [];
        if (!fs.existsSync(this.dataRoot)) return [];
        this.traverseForNetworks(this.dataRoot, networks);
        return networks;
    }

    private traverseForAnchors(currentPath: string, anchors: ISpatialAnchor[]): void {
        const entries = fs.readdirSync(currentPath, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(currentPath, entry.name);

            if (entry.isDirectory()) {
                this.traverseForAnchors(fullPath, anchors);
            } else if (entry.isFile()) {
                if (entry.name === 'landmarks.json' ||
                    entry.name === 'sub_landmarks.json' ||
                    entry.name === 'nodes.json' ||
                    entry.name === 'bustops.json' ||
                    entry.name === 'junctions.json') {

                    try {
                        const content = fs.readFileSync(fullPath, 'utf-8');
                        const data = JSON.parse(content);

                        if (Array.isArray(data)) {
                            const loaded = data.map(item => this.mapToAnchor(item));
                            anchors.push(...loaded.filter((a): a is ISpatialAnchor => a !== null));
                        }
                    } catch (error) {
                        console.error(`Error loading anchors from ${fullPath}:`, error);
                    }
                }
            }
        }
    }

    private traverseForNetworks(currentPath: string, networks: RoadNetwork[]): void {
        const entries = fs.readdirSync(currentPath, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(currentPath, entry.name);

            if (entry.isDirectory()) {
                this.traverseForNetworks(fullPath, networks);
            } else if (entry.isFile() && entry.name === 'road_networks.json') {
                try {
                    const content = fs.readFileSync(fullPath, 'utf-8');
                    const data = JSON.parse(content);

                    if (Array.isArray(data)) {
                        const loaded = data.map(item => new RoadNetwork(
                            item.id,
                            item.name,
                            item.totalDistance,
                            item.landmarksOnRoute,
                            item.metadata
                        ));
                        networks.push(...loaded);
                    }
                } catch (error) {
                    console.error(`Error loading networks from ${fullPath}:`, error);
                }
            }
        }
    }

    private mapToAnchor(data: any): ISpatialAnchor | null {
        if (data.type === 'landmark') {
            return new Landmark(
                data.id,
                data.name,
                data.coordinates,
                data.category as LandmarkCategory,
                data.prominence || 1,
                data.radius || 100,
                data.tags || [],
                data.verified || false
            );
        } else if (data.type === 'sub_landmark') {
            return new SubLandmark(
                data.id,
                data.name,
                data.coordinates,
                data.category as LandmarkCategory,
                data.parentLandmarkId,
                data.address,
                data.metadata
            );
        } else if (data.type === 'node') {
            return new Node(
                data.id,
                data.name,
                data.coordinates,
                data.nodeType,
                data.parentSubLandmarkId,
                data.address,
                data.metadata
            );
        } else if (data.type === 'bustop') {
            return new Bustop(
                data.id,
                data.name,
                data.coordinates,
                data.roadLengthConnected,
                data.relativeLandmarks || [],
                data.address,
                data.metadata
            );
        } else if (data.type === 'junction') {
            return new Junction(
                data.id,
                data.name,
                data.coordinates,
                data.connectedRoadNetworks || [],
                data.address,
                data.metadata
            );
        }
        return null;
    }
}
