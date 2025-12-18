/**
 * Automatic Edge Generator
 * Creates graph edges based on radius-based proximity and cardinal directions
 */

import { v4 as uuidv4 } from 'uuid';
import { ISpatialAnchor } from '../core/models/SpatialAnchor';
import { Edge, EdgeWeight } from '../core/models/Edge';
import { AnchorType, TransportMode } from '../core/types';
import { haversineDistance, getCardinalDirection } from '../core/utils/geo';
import { QuadTree, buildQuadTree } from '../core/utils/spatial-index';

/**
 * Edge generation configuration
 */
export interface EdgeGenerationConfig {
    radiusMeters?: number;                 // Maximum distance for edge creation (default: 1500)
    minConnections?: number;               // Minimum connections per anchor (default: 3)
    maxConnections?: number;               // Maximum connections per anchor (default: 15)
    crossTierConnections?: boolean;        // Allow landmark-to-node edges (default: false)
    defaultTransportMode?: TransportMode;  // Mode for initial time estimation (default: walking)
    speeds?: {                             // Speed in m/s for each transport mode
        walking?: number;
        cycling?: number;
        driving?: number;
    };
}

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: Required<EdgeGenerationConfig> = {
    radiusMeters: 1500,
    minConnections: 3,
    maxConnections: 15,
    crossTierConnections: false,
    defaultTransportMode: TransportMode.WALKING,
    speeds: {
        walking: 1.4,   // m/s (~5 km/h)
        cycling: 5.5,   // m/s (~20 km/h)
        driving: 13.9   // m/s (~50 km/h)
    }
};

/**
 * Edge generator class
 */
export class EdgeGenerator {
    private config: Required<EdgeGenerationConfig>;

    constructor(config: EdgeGenerationConfig = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Generates all edges for a set of spatial anchors
     */
    generateEdges(anchors: ISpatialAnchor[]): Edge[] {
        if (anchors.length === 0) {
            return [];
        }

        const edges: Edge[] = [];
        const edgeSet = new Set<string>(); // Track edge pairs to avoid duplicates

        // Build spatial index for efficient proximity queries
        const spatialIndex = buildQuadTree(anchors);

        for (const anchor of anchors) {
            const candidateEdges = this.generateEdgesForAnchor(anchor, spatialIndex);

            // Filter duplicates (since graph is undirected, A-B and B-A are the same)
            for (const edge of candidateEdges) {
                const edgeKey = this.getEdgeKey(edge.fromAnchorId, edge.toAnchorId);

                if (!edgeSet.has(edgeKey)) {
                    edgeSet.add(edgeKey);
                    edges.push(edge);
                }
            }
        }

        return edges;
    }

    /**
     * Generates edges for a single anchor
     */
    private generateEdgesForAnchor(
        anchor: ISpatialAnchor,
        spatialIndex: QuadTree
    ): Edge[] {
        // Find all anchors within radius
        const neighbors = spatialIndex.queryRadius(anchor.coordinates, this.config.radiusMeters);

        // Filter out self and apply tier restrictions
        const validNeighbors = neighbors.filter(neighbor => {
            if (neighbor.id === anchor.id) return false;

            // Check cross-tier connection rules
            if (!this.config.crossTierConnections) {
                return this.areSameTierOrAdjacent(anchor.type, neighbor.type);
            }

            return true;
        });

        // Sort by distance
        const neighborsWithDistance = validNeighbors.map(neighbor => ({
            neighbor,
            distance: haversineDistance(anchor.coordinates, neighbor.coordinates)
        }))
            .sort((a, b) => a.distance - b.distance);

        // Limit to max connections (keep closest neighbors)
        const limitedNeighbors = neighborsWithDistance.slice(0, this.config.maxConnections);

        // Create edges
        const edges: Edge[] = [];

        for (const { neighbor, distance } of limitedNeighbors) {
            const edge = this.createEdge(anchor, neighbor, distance);
            edges.push(edge);
        }

        return edges;
    }

    /**
     * Creates an edge between two anchors
     */
    private createEdge(
        from: ISpatialAnchor,
        to: ISpatialAnchor,
        distance: number
    ): Edge {
        const direction = getCardinalDirection(from.coordinates, to.coordinates);

        const estimatedTime = this.estimateTravelTime(
            distance,
            this.config.defaultTransportMode
        );

        const weights: EdgeWeight = {
            distance,
            estimatedTime,
            timeVariance: 100,  // High initial uncertainty
            reliability: 0.5    // Neutral prior
        };

        return new Edge(
            uuidv4(),
            from.id,
            to.id,
            direction,
            weights,
            true, // traversable by default
            undefined, // road type unknown initially
            undefined, // no restrictions initially
            0 // no observations yet
        );
    }

    /**
     * Estimates travel time based on distance and transport mode
     */
    private estimateTravelTime(distanceMeters: number, mode: TransportMode): number {
        const speed = this.config.speeds[mode as keyof typeof this.config.speeds] || this.config.speeds.walking!;
        return distanceMeters / speed; // Returns seconds
    }

    /**
     * Checks if two anchor types should be connected
     * Landmarks connect to landmarks and sub-landmarks
     * Sub-landmarks connect to sub-landmarks and nodes
     * Nodes connect to nodes
     */
    private areSameTierOrAdjacent(type1: AnchorType, type2: AnchorType): boolean {
        // Same tier is always allowed
        if (type1 === type2) return true;

        // Adjacent tiers
        if (type1 === AnchorType.LANDMARK && type2 === AnchorType.SUB_LANDMARK) return true;
        if (type1 === AnchorType.SUB_LANDMARK && type2 === AnchorType.LANDMARK) return true;
        if (type1 === AnchorType.SUB_LANDMARK && type2 === AnchorType.NODE) return true;
        if (type1 === AnchorType.NODE && type2 === AnchorType.SUB_LANDMARK) return true;

        return false;
    }

    /**
     * Creates a unique key for an edge pair (order-independent)
     */
    private getEdgeKey(id1: string, id2: string): string {
        return id1 < id2 ? `${id1}-${id2}` : `${id2}-${id1}`;
    }

    /**
     * Ensures minimum connectivity by adding edges to isolated anchors
     */
    ensureMinimumConnectivity(
        anchors: ISpatialAnchor[],
        existingEdges: Edge[]
    ): Edge[] {
        // Count connections per anchor
        const connectionCount = new Map<string, number>();

        for (const anchor of anchors) {
            connectionCount.set(anchor.id, 0);
        }

        for (const edge of existingEdges) {
            connectionCount.set(
                edge.fromAnchorId,
                (connectionCount.get(edge.fromAnchorId) || 0) + 1
            );
            connectionCount.set(
                edge.toAnchorId,
                (connectionCount.get(edge.toAnchorId) || 0) + 1
            );
        }

        // Find under-connected anchors
        const underConnected: ISpatialAnchor[] = [];

        for (const anchor of anchors) {
            const count = connectionCount.get(anchor.id) || 0;
            if (count < this.config.minConnections) {
                underConnected.push(anchor);
            }
        }

        // Add edges to under-connected anchors
        const newEdges: Edge[] = [];
        const spatialIndex = buildQuadTree(anchors);

        for (const anchor of underConnected) {
            const needed = this.config.minConnections - (connectionCount.get(anchor.id) || 0);

            // Find nearest neighbors not already connected
            const allNeighbors = spatialIndex.queryKNearest(anchor.coordinates, needed * 2);
            const alreadyConnected = new Set(
                existingEdges
                    .filter(e => e.fromAnchorId === anchor.id || e.toAnchorId === anchor.id)
                    .map(e => e.fromAnchorId === anchor.id ? e.toAnchorId : e.fromAnchorId)
            );

            const unconnectedNeighbors = allNeighbors
                .filter(n => n.id !== anchor.id && !alreadyConnected.has(n.id))
                .slice(0, needed);

            for (const neighbor of unconnectedNeighbors) {
                const distance = haversineDistance(anchor.coordinates, neighbor.coordinates);
                const edge = this.createEdge(anchor, neighbor, distance);
                newEdges.push(edge);
            }
        }

        return newEdges;
    }
}

/**
 * Convenience function to generate edges with default configuration
 */
export function generateEdges(
    anchors: ISpatialAnchor[],
    config?: EdgeGenerationConfig
): Edge[] {
    const generator = new EdgeGenerator(config);
    return generator.generateEdges(anchors);
}
