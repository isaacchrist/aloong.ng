/**
 * Multi-Resolution Router
 * Implements hierarchical routing: coarse (landmarks) → refined (sub-landmarks) → precise (nodes)
 */

import { ISpatialAnchor, Landmark, SubLandmark, Node } from '../core/models/SpatialAnchor';
import { Route, RouteSegment } from '../core/models/Route';
import { Graph } from '../graph/Graph';
import { Pathfinder, PathfindingConfig, PathfindingResult } from './Pathfinder';
import { AnchorType, TransportMode } from '../core/types';
import { haversineDistance } from '../core/utils/geo';
import { v4 as uuidv4 } from 'uuid';

/**
 * Resolution level for routing
 */
export enum ResolutionLevel {
    COARSE = 'coarse',       // Landmarks only (fastest, least precise)
    REFINED = 'refined',     // Landmarks + Sub-landmarks
    PRECISE = 'precise'      // All anchors including nodes
}

/**
 * Multi-resolution routing configuration
 */
export interface MultiResolutionConfig extends PathfindingConfig {
    initialResolution?: ResolutionLevel;
    refinementDistance?: number;  // Distance threshold to switch to higher resolution (meters)
    autoRefine?: boolean;         // Automatically refine near origin/destination
}

const DEFAULT_MULTIRESOLUTION_CONFIG: Required<MultiResolutionConfig> = {
    transportMode: TransportMode.WALKING,
    optimizeFor: 'time' as any,
    maxAlternatives: 3,
    uncertaintyTolerance: 0.15,
    useDirectionalHeuristic: true,
    directionalPenaltyFactor: 0.1,
    initialResolution: ResolutionLevel.COARSE,
    refinementDistance: 500,  // Refine within 500m of endpoints
    autoRefine: true
};

/**
 * Multi-Resolution Router
 */
export class MultiResolutionRouter {
    private config: Required<MultiResolutionConfig>;
    private pathfinder: Pathfinder;

    constructor(config: Partial<MultiResolutionConfig> = {}) {
        this.config = { ...DEFAULT_MULTIRESOLUTION_CONFIG, ...config };
        this.pathfinder = new Pathfinder(this.config);
    }

    /**
     * Plans a route using multi-resolution approach
     */
    planRoute(
        origin: ISpatialAnchor,
        destination: ISpatialAnchor,
        fullGraph: Graph
    ): PathfindingResult {
        // Step 1: Coarse routing through landmarks
        const landmarkGraph = this.createResolutionGraph(fullGraph, ResolutionLevel.COARSE);

        // Find nearest landmarks to origin and destination
        const nearestToOrigin = this.findNearestAnchor(origin, landmarkGraph);
        const nearestToDest = this.findNearestAnchor(destination, landmarkGraph);

        if (!nearestToOrigin || !nearestToDest) {
            return {
                route: null,
                alternatives: [],
                success: false,
                error: 'No landmarks found near origin or destination',
                stats: { nodesExplored: 0, computationTimeMs: 0 }
            };
        }

        // Plan coarse route through landmark network
        const coarseResult = this.pathfinder.findRoute(nearestToOrigin, nearestToDest, landmarkGraph);

        if (!coarseResult.success || !coarseResult.route) {
            return coarseResult;
        }

        // If auto-refine is disabled or distance is short, return coarse route
        const totalDistance = coarseResult.route.totalDistance;
        if (!this.config.autoRefine || totalDistance < this.config.refinementDistance * 2) {
            return coarseResult;
        }

        // Step 2: Refine the route using higher resolution near endpoints
        const refinedRoute = this.refineRoute(
            origin,
            destination,
            coarseResult.route,
            fullGraph
        );

        return {
            route: refinedRoute,
            alternatives: [],
            success: true,
            stats: coarseResult.stats
        };
    }

    /**
     * Creates a graph at specific resolution level
     */
    private createResolutionGraph(fullGraph: Graph, level: ResolutionLevel): Graph {
        let allowedTypes: AnchorType[];

        switch (level) {
            case ResolutionLevel.COARSE:
                allowedTypes = [AnchorType.LANDMARK];
                break;
            case ResolutionLevel.REFINED:
                allowedTypes = [AnchorType.LANDMARK, AnchorType.SUB_LANDMARK];
                break;
            case ResolutionLevel.PRECISE:
                allowedTypes = [AnchorType.LANDMARK, AnchorType.SUB_LANDMARK, AnchorType.NODE];
                break;
            default:
                allowedTypes = [AnchorType.LANDMARK];
        }

        return fullGraph.createSubgraph(allowedTypes);
    }

    /**
     * Finds the nearest anchor in a graph
     */
    private findNearestAnchor(target: ISpatialAnchor, graph: Graph): ISpatialAnchor | null {
        const anchors = graph.getAllAnchors();
        if (anchors.length === 0) return null;

        let nearest: ISpatialAnchor | null = null;
        let minDistance = Infinity;

        for (const anchor of anchors) {
            const distance = haversineDistance(target.coordinates, anchor.coordinates);
            if (distance < minDistance) {
                minDistance = distance;
                nearest = anchor;
            }
        }

        return nearest;
    }

    /**
     * Refines a coarse route with higher resolution near endpoints
     */
    private refineRoute(
        origin: ISpatialAnchor,
        destination: ISpatialAnchor,
        coarseRoute: Route,
        fullGraph: Graph
    ): Route {
        const segments = coarseRoute.segments;

        if (segments.length === 0) {
            return coarseRoute;
        }

        // For now, return the coarse route
        // Full implementation would:
        // 1. Create refined subgraph near origin
        // 2. Route from origin to first landmark
        // 3. Keep coarse middle section
        // 4. Create refined subgraph near destination
        // 5. Route from last landmark to destination
        // 6. Stitch together all sections

        return coarseRoute;
    }
}

/**
 * Alternative Route Generator
 * Generates K alternative routes that are meaningfully different
 */
export class AlternativeRouteGenerator {
    private pathfinder: Pathfinder;
    private maxAlternatives: number;
    private diversityThreshold: number;  // Minimum % of route that must be different

    constructor(maxAlternatives: number = 3, diversityThreshold: number = 0.2) {
        this.pathfinder = new Pathfinder();
        this.maxAlternatives = maxAlternatives;
        this.diversityThreshold = diversityThreshold;
    }

    /**
     * Generates alternative routes using penalty-based approach
     */
    generateAlternatives(
        origin: ISpatialAnchor,
        destination: ISpatialAnchor,
        graph: Graph,
        config?: Partial<PathfindingConfig>
    ): Route[] {
        const alternatives: Route[] = [];
        const usedEdges = new Set<string>();
        const pathfinder = new Pathfinder(config);

        // Find primary route
        const primaryResult = pathfinder.findRoute(origin, destination, graph);

        if (!primaryResult.success || !primaryResult.route) {
            return [];
        }

        alternatives.push(primaryResult.route);

        // Mark edges in primary route
        for (const segment of primaryResult.route.segments) {
            usedEdges.add(segment.edge.id);
        }

        // Generate K-1 more alternatives using edge penalties
        for (let i = 1; i < this.maxAlternatives; i++) {
            // Create modified graph with penalties on used edges
            // For simplicity, we find different routes by removing some used edges

            const modifiedGraph = this.createPenalizedGraph(graph, usedEdges);

            const altResult = pathfinder.findRoute(origin, destination, modifiedGraph);

            if (altResult.success && altResult.route) {
                // Check diversity
                const diversity = this.calculateDiversity(altResult.route, alternatives);

                if (diversity >= this.diversityThreshold) {
                    alternatives.push(altResult.route);

                    // Add new edges to used set
                    for (const segment of altResult.route.segments) {
                        usedEdges.add(segment.edge.id);
                    }
                }
            }
        }

        return alternatives;
    }

    /**
     * Creates a graph with increased weights on used edges
     */
    private createPenalizedGraph(graph: Graph, usedEdges: Set<string>): Graph {
        // For now, return original graph
        // Full implementation would clone graph and increase weights on usedEdges
        return graph;
    }

    /**
     * Calculates how different a route is from existing alternatives
     */
    private calculateDiversity(route: Route, existingRoutes: Route[]): number {
        if (existingRoutes.length === 0) return 1.0;

        const routeEdges = new Set(route.segments.map(s => s.edge.id));

        let minDiversity = 1.0;

        for (const existing of existingRoutes) {
            const existingEdges = new Set(existing.segments.map(s => s.edge.id));

            // Calculate Jaccard distance
            const intersection = [...routeEdges].filter(e => existingEdges.has(e)).length;
            const union = new Set([...routeEdges, ...existingEdges]).size;

            const similarity = union > 0 ? intersection / union : 0;
            const diversity = 1 - similarity;

            minDiversity = Math.min(minDiversity, diversity);
        }

        return minDiversity;
    }
}

// Export convenience functions
export function planMultiResolutionRoute(
    origin: ISpatialAnchor,
    destination: ISpatialAnchor,
    graph: Graph,
    config?: Partial<MultiResolutionConfig>
): PathfindingResult {
    const router = new MultiResolutionRouter(config);
    return router.planRoute(origin, destination, graph);
}

export function generateAlternativeRoutes(
    origin: ISpatialAnchor,
    destination: ISpatialAnchor,
    graph: Graph,
    maxAlternatives?: number
): Route[] {
    const generator = new AlternativeRouteGenerator(maxAlternatives);
    return generator.generateAlternatives(origin, destination, graph);
}
