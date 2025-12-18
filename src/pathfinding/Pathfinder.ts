/**
 * Probabilistic A* Pathfinding Algorithm
 * Finds optimal routes using Bayesian priors and directional heuristics
 */

import { ISpatialAnchor } from '../core/models/SpatialAnchor';
import { IEdge } from '../core/models/Edge';
import { Route, RouteSegment, RouteMetadata } from '../core/models/Route';
import { Graph } from '../graph/Graph';
import { PriorityQueue } from './PriorityQueue';
import { haversineDistance, getCardinalDirection } from '../core/utils/geo';
import { CardinalDirection, TransportMode, OptimizationCriteria } from '../core/types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Pathfinding configuration
 */
export interface PathfindingConfig {
    transportMode: TransportMode;
    optimizeFor: OptimizationCriteria;
    maxAlternatives?: number;
    uncertaintyTolerance?: number;     // Accept routes within this % of optimal
    useDirectionalHeuristic?: boolean; // Enable cardinal direction pruning
    directionalPenaltyFactor?: number; // Penalty for off-direction moves (0-1)
}

const DEFAULT_CONFIG: Required<PathfindingConfig> = {
    transportMode: TransportMode.WALKING,
    optimizeFor: OptimizationCriteria.TIME,
    maxAlternatives: 3,
    uncertaintyTolerance: 0.15,        // 15% tolerance
    useDirectionalHeuristic: true,
    directionalPenaltyFactor: 0.1
};

/**
 * Pathfinding result
 */
export interface PathfindingResult {
    route: Route | null;
    alternatives: Route[];
    success: boolean;
    error?: string;
    stats: {
        nodesExplored: number;
        computationTimeMs: number;
    };
}

/**
 * Calculates direction penalty based on alignment with destination
 */
function calculateDirectionPenalty(
    edgeDirection: CardinalDirection,
    targetDirection: CardinalDirection,
    factor: number
): number {
    const directions = [
        CardinalDirection.N,
        CardinalDirection.NE,
        CardinalDirection.E,
        CardinalDirection.SE,
        CardinalDirection.S,
        CardinalDirection.SW,
        CardinalDirection.W,
        CardinalDirection.NW
    ];

    const edgeIndex = directions.indexOf(edgeDirection);
    const targetIndex = directions.indexOf(targetDirection);

    // Calculate angular difference (0-4, where 4 is opposite direction)
    let diff = Math.abs(edgeIndex - targetIndex);
    if (diff > 4) diff = 8 - diff;

    // Penalty increases with angular difference
    return diff * factor;
}

/**
 * A* Pathfinder with probabilistic scoring
 */
export class Pathfinder {
    private config: Required<PathfindingConfig>;

    constructor(config: Partial<PathfindingConfig> = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Finds optimal route between origin and destination
     */
    findRoute(
        origin: ISpatialAnchor,
        destination: ISpatialAnchor,
        graph: Graph
    ): PathfindingResult {
        const startTime = Date.now();
        let nodesExplored = 0;

        // Validate inputs
        if (!graph.getAnchor(origin.id)) {
            return {
                route: null,
                alternatives: [],
                success: false,
                error: `Origin ${origin.id} not found in graph`,
                stats: { nodesExplored: 0, computationTimeMs: Date.now() - startTime }
            };
        }

        if (!graph.getAnchor(destination.id)) {
            return {
                route: null,
                alternatives: [],
                success: false,
                error: `Destination ${destination.id} not found in graph`,
                stats: { nodesExplored: 0, computationTimeMs: Date.now() - startTime }
            };
        }

        // A* data structures
        const openSet = new PriorityQueue<string>();
        const closedSet = new Set<string>();
        const cameFrom = new Map<string, string>();
        const gScore = new Map<string, number>();  // Cost from start
        const fScore = new Map<string, number>();  // Estimated total cost
        const edgeUsed = new Map<string, IEdge>(); // Edge used to reach each node

        // Initialize start
        const hStart = this.heuristic(origin, destination);
        gScore.set(origin.id, 0);
        fScore.set(origin.id, hStart);
        openSet.enqueue(origin.id, hStart);

        // Target direction for directional heuristic
        const targetDirection = getCardinalDirection(origin.coordinates, destination.coordinates);

        // A* main loop
        while (!openSet.isEmpty()) {
            const currentId = openSet.dequeue()!;
            nodesExplored++;

            // Goal reached!
            if (currentId === destination.id) {
                const route = this.reconstructRoute(
                    cameFrom,
                    edgeUsed,
                    destination,
                    graph,
                    gScore.get(destination.id) || 0
                );

                return {
                    route,
                    alternatives: [], // TODO: Find alternatives
                    success: true,
                    stats: {
                        nodesExplored,
                        computationTimeMs: Date.now() - startTime
                    }
                };
            }

            closedSet.add(currentId);
            const current = graph.getAnchor(currentId)!;
            // Unused variable removed

            const neighbors = graph.getNeighbors(currentId);

            for (const neighbor of neighbors) {
                if (closedSet.has(neighbor.id)) continue;

                const edge = graph.getEdgeBetween(currentId, neighbor.id)!;

                // Skip non-traversable edges
                if (!edge.traversable) continue;

                // Calculate edge cost based on optimization criteria
                let edgeCost = this.calculateEdgeCost(edge);

                // Apply directional penalty if enabled
                if (this.config.useDirectionalHeuristic) {
                    const penalty = calculateDirectionPenalty(
                        edge.direction,
                        targetDirection,
                        this.config.directionalPenaltyFactor
                    );
                    edgeCost *= (1 + penalty);
                }

                const tentativeGScore = (gScore.get(currentId) || Infinity) + edgeCost;

                if (tentativeGScore < (gScore.get(neighbor.id) || Infinity)) {
                    // This path is better
                    cameFrom.set(neighbor.id, currentId);
                    edgeUsed.set(neighbor.id, edge);
                    gScore.set(neighbor.id, tentativeGScore);

                    const h = this.heuristic(neighbor, destination);
                    const f = tentativeGScore + h;
                    fScore.set(neighbor.id, f);

                    if (!openSet.contains(neighbor.id)) {
                        openSet.enqueue(neighbor.id, f);
                    } else {
                        openSet.updatePriority(neighbor.id, f);
                    }
                }
            }
        }

        // No path found
        return {
            route: null,
            alternatives: [],
            success: false,
            error: 'No path exists between origin and destination',
            stats: {
                nodesExplored,
                computationTimeMs: Date.now() - startTime
            }
        };
    }

    /**
     * Calculates edge cost based on optimization criteria
     */
    private calculateEdgeCost(edge: IEdge): number {
        switch (this.config.optimizeFor) {
            case OptimizationCriteria.DISTANCE:
                return edge.weights.distance;

            case OptimizationCriteria.TIME:
                return edge.weights.estimatedTime;

            case OptimizationCriteria.RELIABILITY:
                // Lower reliability = higher cost
                const reliability = edge.weights.reliability || 0.5;
                return edge.weights.estimatedTime * (2 - reliability);

            default:
                return edge.weights.estimatedTime;
        }
    }

    /**
     * Heuristic function for A* (estimated cost to goal)
     */
    private heuristic(current: ISpatialAnchor, goal: ISpatialAnchor): number {
        const distance = haversineDistance(current.coordinates, goal.coordinates);

        // Convert to time estimate based on transport mode
        const speeds: Record<TransportMode, number> = {
            [TransportMode.WALKING]: 1.4,
            [TransportMode.CYCLING]: 5.5,
            [TransportMode.DRIVING]: 13.9,
            [TransportMode.AUTONOMOUS]: 13.9
        };

        const speed = speeds[this.config.transportMode];

        switch (this.config.optimizeFor) {
            case OptimizationCriteria.DISTANCE:
                return distance;
            case OptimizationCriteria.TIME:
            case OptimizationCriteria.RELIABILITY:
                return distance / speed;
            default:
                return distance / speed;
        }
    }

    /**
     * Reconstructs the route from A* results
     */
    private reconstructRoute(
        cameFrom: Map<string, string>,
        edgeUsed: Map<string, IEdge>,
        destination: ISpatialAnchor,
        graph: Graph,
        totalCost: number
    ): Route {
        const segments: RouteSegment[] = [];
        let currentId = destination.id;

        // Walk backwards through the path
        while (cameFrom.has(currentId)) {
            const previousId = cameFrom.get(currentId)!;
            const edge = edgeUsed.get(currentId)!;

            const fromAnchor = graph.getAnchor(previousId)!;
            const toAnchor = graph.getAnchor(currentId)!;

            segments.unshift({
                fromAnchor,
                toAnchor,
                edge,
                direction: edge.direction,
                cumulativeDistance: 0, // Will calculate below
                cumulativeTime: 0,     // Will calculate below
                instruction: `Head ${edge.direction} toward ${toAnchor.name}`
            });

            currentId = previousId;
        }

        // Calculate cumulative values
        let cumulativeDistance = 0;
        let cumulativeTime = 0;

        for (const segment of segments) {
            cumulativeDistance += segment.edge.weights.distance;
            cumulativeTime += segment.edge.weights.estimatedTime;
            segment.cumulativeDistance = cumulativeDistance;
            segment.cumulativeTime = cumulativeTime;
        }

        // Calculate confidence score based on edge reliabilities
        let totalReliability = 0;
        let edgeCount = 0;

        for (const segment of segments) {
            if (segment.edge.weights.reliability !== undefined) {
                totalReliability += segment.edge.weights.reliability;
                edgeCount++;
            }
        }

        const confidenceScore = edgeCount > 0 ? totalReliability / edgeCount : 0.5;

        const origin = graph.getAnchor(segments[0]?.fromAnchor.id || destination.id)!;

        const metadata: RouteMetadata = {
            transportMode: this.config.transportMode,
            computationTime: 0 // Would be set by caller
        };

        return new Route(
            uuidv4(),
            segments,
            origin,
            destination,
            cumulativeDistance,
            cumulativeTime,
            confidenceScore,
            metadata
        );
    }
}

/**
 * Convenience function for quick pathfinding
 */
export function findRoute(
    origin: ISpatialAnchor,
    destination: ISpatialAnchor,
    graph: Graph,
    config?: Partial<PathfindingConfig>
): PathfindingResult {
    const pathfinder = new Pathfinder(config);
    return pathfinder.findRoute(origin, destination, graph);
}
