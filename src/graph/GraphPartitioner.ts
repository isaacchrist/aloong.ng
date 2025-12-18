/**
 * Graph Partitioner
 * Partitions large graphs into memory-efficient shards based on geographic regions
 */

import { Graph } from './Graph';
import { ISpatialAnchor } from '../core/models/SpatialAnchor';
import { IEdge } from '../core/models/Edge';
import { haversineDistance, getBoundingBox } from '../core/utils/geo';
import { Coordinates } from '../core/types';

/**
 * A geographic partition of the graph
 */
export interface GraphPartition {
    id: string;
    bounds: {
        minLat: number;
        maxLat: number;
        minLon: number;
        maxLon: number;
    };
    graph: Graph;
    borderAnchors: Set<string>;  // Anchors that connect to other partitions
    adjacentPartitions: Set<string>;
}

/**
 * Partitioning configuration
 */
export interface PartitionConfig {
    strategy: 'grid' | 'quadtree' | 'geographic';
    gridSize?: number;           // For grid: number of cells per dimension
    maxAnchorsPerPartition?: number;  // For quadtree
    overlapMeters?: number;      // Overlap between partitions for seamless routing
}

const DEFAULT_CONFIG: Required<PartitionConfig> = {
    strategy: 'grid',
    gridSize: 4,
    maxAnchorsPerPartition: 1000,
    overlapMeters: 500
};

/**
 * Graph Partitioner for memory-efficient processing
 */
export class GraphPartitioner {
    private config: Required<PartitionConfig>;

    constructor(config: PartitionConfig = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Partitions a graph into multiple smaller graphs
     */
    partition(graph: Graph): Map<string, GraphPartition> {
        switch (this.config.strategy) {
            case 'grid':
                return this.gridPartition(graph);
            case 'quadtree':
                return this.quadtreePartition(graph);
            case 'geographic':
                return this.geographicPartition(graph);
            default:
                return this.gridPartition(graph);
        }
    }

    /**
     * Grid-based partitioning
     */
    private gridPartition(graph: Graph): Map<string, GraphPartition> {
        const anchors = graph.getAllAnchors();

        if (anchors.length === 0) {
            return new Map();
        }

        // Find bounding box of all anchors
        let minLat = Infinity, maxLat = -Infinity;
        let minLon = Infinity, maxLon = -Infinity;

        for (const anchor of anchors) {
            const { latitude, longitude } = anchor.coordinates;
            minLat = Math.min(minLat, latitude);
            maxLat = Math.max(maxLat, latitude);
            minLon = Math.min(minLon, longitude);
            maxLon = Math.max(maxLon, longitude);
        }

        // Calculate cell dimensions
        const latStep = (maxLat - minLat) / this.config.gridSize;
        const lonStep = (maxLon - minLon) / this.config.gridSize;

        // Create partition map
        const partitions = new Map<string, GraphPartition>();

        // Initialize empty partitions
        for (let row = 0; row < this.config.gridSize; row++) {
            for (let col = 0; col < this.config.gridSize; col++) {
                const partitionId = `partition-${row}-${col}`;

                partitions.set(partitionId, {
                    id: partitionId,
                    bounds: {
                        minLat: minLat + row * latStep,
                        maxLat: minLat + (row + 1) * latStep,
                        minLon: minLon + col * lonStep,
                        maxLon: minLon + (col + 1) * lonStep
                    },
                    graph: new Graph(),
                    borderAnchors: new Set(),
                    adjacentPartitions: new Set()
                });
            }
        }

        // Assign anchors to partitions
        const anchorPartitions = new Map<string, string>(); // anchor -> partition

        for (const anchor of anchors) {
            const row = Math.min(
                Math.floor((anchor.coordinates.latitude - minLat) / latStep),
                this.config.gridSize - 1
            );
            const col = Math.min(
                Math.floor((anchor.coordinates.longitude - minLon) / lonStep),
                this.config.gridSize - 1
            );

            const partitionId = `partition-${row}-${col}`;
            const partition = partitions.get(partitionId)!;

            partition.graph.addAnchor(anchor);
            anchorPartitions.set(anchor.id, partitionId);
        }

        // Assign edges and identify border anchors
        const edges = graph.getAllEdges();

        for (const edge of edges) {
            const fromPartition = anchorPartitions.get(edge.fromAnchorId);
            const toPartition = anchorPartitions.get(edge.toAnchorId);

            if (!fromPartition || !toPartition) continue;

            if (fromPartition === toPartition) {
                // Internal edge
                const partition = partitions.get(fromPartition)!;
                partition.graph.addEdge(edge);
            } else {
                // Cross-partition edge - mark as border anchors
                const fromPart = partitions.get(fromPartition)!;
                const toPart = partitions.get(toPartition)!;

                fromPart.borderAnchors.add(edge.fromAnchorId);
                toPart.borderAnchors.add(edge.toAnchorId);

                fromPart.adjacentPartitions.add(toPartition);
                toPart.adjacentPartitions.add(fromPartition);

                // Add edge to both partitions for seamless routing
                // First, ensure anchors exist in both partitions
                const fromAnchor = graph.getAnchor(edge.fromAnchorId)!;
                const toAnchor = graph.getAnchor(edge.toAnchorId)!;

                if (!fromPart.graph.getAnchor(toAnchor.id)) {
                    fromPart.graph.addAnchor(toAnchor);
                }
                if (!toPart.graph.getAnchor(fromAnchor.id)) {
                    toPart.graph.addAnchor(fromAnchor);
                }

                try {
                    fromPart.graph.addEdge(edge);
                } catch (e) {
                    // Edge might already exist
                }
                try {
                    toPart.graph.addEdge(edge);
                } catch (e) {
                    // Edge might already exist
                }
            }
        }

        // Remove empty partitions
        for (const [id, partition] of partitions) {
            if (partition.graph.getAllAnchors().length === 0) {
                partitions.delete(id);
            }
        }

        return partitions;
    }

    /**
     * Quadtree-based adaptive partitioning
     */
    private quadtreePartition(graph: Graph): Map<string, GraphPartition> {
        // For simplicity, use grid partitioning with adaptive sizing
        // A full quadtree implementation would recursively split until maxAnchors is met
        return this.gridPartition(graph);
    }

    /**
     * Geographic partitioning based on anchor metadata (LGA, district, etc.)
     */
    private geographicPartition(graph: Graph): Map<string, GraphPartition> {
        // Group by metadata if available, otherwise fall back to grid
        return this.gridPartition(graph);
    }

    /**
     * Gets the partition containing a specific coordinate
     */
    findPartitionForCoordinate(
        coords: Coordinates,
        partitions: Map<string, GraphPartition>
    ): GraphPartition | null {
        for (const partition of partitions.values()) {
            const { bounds } = partition;
            if (coords.latitude >= bounds.minLat &&
                coords.latitude <= bounds.maxLat &&
                coords.longitude >= bounds.minLon &&
                coords.longitude <= bounds.maxLon) {
                return partition;
            }
        }
        return null;
    }

    /**
     * Gets partition and adjacent partitions for routing
     */
    getRoutingPartitions(
        origin: Coordinates,
        destination: Coordinates,
        partitions: Map<string, GraphPartition>
    ): GraphPartition[] {
        const result: GraphPartition[] = [];
        const seen = new Set<string>();

        const originPartition = this.findPartitionForCoordinate(origin, partitions);
        const destPartition = this.findPartitionForCoordinate(destination, partitions);

        if (originPartition && !seen.has(originPartition.id)) {
            result.push(originPartition);
            seen.add(originPartition.id);

            // Add adjacent partitions
            for (const adjId of originPartition.adjacentPartitions) {
                const adjPartition = partitions.get(adjId);
                if (adjPartition && !seen.has(adjId)) {
                    result.push(adjPartition);
                    seen.add(adjId);
                }
            }
        }

        if (destPartition && !seen.has(destPartition.id)) {
            result.push(destPartition);
            seen.add(destPartition.id);

            // Add adjacent partitions
            for (const adjId of destPartition.adjacentPartitions) {
                const adjPartition = partitions.get(adjId);
                if (adjPartition && !seen.has(adjId)) {
                    result.push(adjPartition);
                    seen.add(adjId);
                }
            }
        }

        return result;
    }

    /**
     * Merges multiple partitions into a single graph for routing
     */
    mergePartitions(partitions: GraphPartition[]): Graph {
        const merged = new Graph();
        const addedAnchors = new Set<string>();
        const addedEdges = new Set<string>();

        for (const partition of partitions) {
            // Add anchors
            for (const anchor of partition.graph.getAllAnchors()) {
                if (!addedAnchors.has(anchor.id)) {
                    merged.addAnchor(anchor);
                    addedAnchors.add(anchor.id);
                }
            }

            // Add edges
            for (const edge of partition.graph.getAllEdges()) {
                if (!addedEdges.has(edge.id)) {
                    try {
                        merged.addEdge(edge);
                        addedEdges.add(edge.id);
                    } catch (e) {
                        // Skip if anchor doesn't exist
                    }
                }
            }
        }

        return merged;
    }
}

/**
 * Convenience function for partitioning
 */
export function partitionGraph(
    graph: Graph,
    config?: PartitionConfig
): Map<string, GraphPartition> {
    const partitioner = new GraphPartitioner(config);
    return partitioner.partition(graph);
}
