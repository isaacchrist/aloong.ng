/**
 * Express API Routes
 * RESTful API for route planning and landmark management
 */

import express, { Router, Request, Response, NextFunction } from 'express';
import { Graph } from '../graph/Graph';
import { Pathfinder, PathfindingConfig } from '../pathfinding/Pathfinder';
import { MultiResolutionRouter } from '../pathfinding/MultiResolutionRouter';
import { generateAlternativeRoutes } from '../pathfinding/MultiResolutionRouter';
import { globalDecisionLogger } from '../logging/DecisionLogger';
import { BayesianLearner, TravelObservation } from '../learning/BayesianLearner';
import { TransportMode, OptimizationCriteria, Coordinates } from '../core/types';
import { Landmark, SubLandmark, Node } from '../core/models/SpatialAnchor';
import { v4 as uuidv4 } from 'uuid';

/**
 * API dependencies injection
 */
export interface APIDependencies {
    graph: Graph;
    pathfinder: Pathfinder;
    learner: BayesianLearner;
}

/**
 * Creates the main API router
 */
export function createAPIRouter(deps: APIDependencies): Router {
    const router = Router();

    // Health check
    router.get('/health', (req: Request, res: Response) => {
        res.json({
            status: 'healthy',
            timestamp: new Date().toISOString(),
            version: '1.0.0'
        });
    });

    // Route planning
    router.post('/routes/plan', async (req: Request, res: Response) => {
        try {
            const {
                origin,
                destination,
                transportMode = 'walking',
                optimizeFor = 'time',
                includeAlternatives = true,
                maxAlternatives = 3
            } = req.body;

            // Validate input
            if (!origin || !destination) {
                return res.status(400).json({
                    error: 'Missing required fields: origin, destination'
                });
            }

            if (!origin.latitude || !origin.longitude || !destination.latitude || !destination.longitude) {
                return res.status(400).json({
                    error: 'Origin and destination must include latitude and longitude'
                });
            }

            // Find nearest anchors to coordinates
            const originAnchor = findNearestAnchor(deps.graph, origin);
            const destAnchor = findNearestAnchor(deps.graph, destination);

            if (!originAnchor || !destAnchor) {
                return res.status(404).json({
                    error: 'No landmarks found near origin or destination'
                });
            }

            // Configure pathfinding
            const config: Partial<PathfindingConfig> = {
                transportMode: transportMode as TransportMode,
                optimizeFor: optimizeFor as OptimizationCriteria,
                maxAlternatives
            };

            // Find route
            const result = deps.pathfinder.findRoute(originAnchor, destAnchor, deps.graph);

            if (!result.success || !result.route) {
                return res.status(404).json({
                    error: result.error || 'No route found',
                    stats: result.stats
                });
            }

            // Generate alternatives if requested
            let alternatives: any[] = [];
            if (includeAlternatives) {
                const altRoutes = generateAlternativeRoutes(
                    originAnchor, destAnchor, deps.graph, maxAlternatives
                );
                alternatives = altRoutes.slice(1).map(r => r.toJSON());
            }

            // Generate explanation
            const explanation = globalDecisionLogger.generateExplanation(
                result.route,
                result.alternatives
            );

            // Log decision
            globalDecisionLogger.logRouteSelection(
                result.route,
                result.alternatives,
                optimizeFor as OptimizationCriteria,
                transportMode as TransportMode
            );

            res.json({
                route: result.route.toJSON(),
                alternatives,
                explanation,
                stats: result.stats
            });

        } catch (error: any) {
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    });

    // Get landmarks
    router.get('/landmarks', (req: Request, res: Response) => {
        const { lat, lon, radius = 1500, limit = 50 } = req.query;

        let anchors = deps.graph.getAllAnchors();

        // Filter by location if provided
        if (lat && lon) {
            const center: Coordinates = {
                latitude: parseFloat(lat as string),
                longitude: parseFloat(lon as string)
            };
            const radiusM = parseFloat(radius as string);

            anchors = anchors.filter(anchor => {
                const distance = haversineDistance(center, anchor.coordinates);
                return distance <= radiusM;
            });
        }

        // Limit results
        anchors = anchors.slice(0, parseInt(limit as string));

        res.json({
            count: anchors.length,
            landmarks: anchors.map(a => a.toJSON())
        });
    });

    // Get single landmark
    router.get('/landmarks/:id', (req: Request, res: Response) => {
        const anchor = deps.graph.getAnchor(req.params.id);

        if (!anchor) {
            return res.status(404).json({ error: 'Landmark not found' });
        }

        const neighbors = deps.graph.getNeighbors(req.params.id);
        const edges = deps.graph.getAdjacentEdges(req.params.id);

        res.json({
            landmark: anchor.toJSON(),
            connections: neighbors.map((n, i) => ({
                landmark: n.toJSON(),
                edge: {
                    direction: edges[i].direction,
                    distance: edges[i].weights.distance,
                    estimatedTime: edges[i].weights.estimatedTime
                }
            }))
        });
    });

    // Submit observation
    router.post('/observations', async (req: Request, res: Response) => {
        try {
            const {
                edgeId,
                observedTime,
                transportMode,
                conditions
            } = req.body;

            if (!edgeId || !observedTime) {
                return res.status(400).json({
                    error: 'Missing required fields: edgeId, observedTime'
                });
            }

            const edge = deps.graph.getEdge(edgeId);
            if (!edge) {
                return res.status(404).json({ error: 'Edge not found' });
            }

            const observation: TravelObservation = {
                id: uuidv4(),
                edgeId,
                observedTime,
                timestamp: new Date(),
                transportMode: transportMode || 'walking',
                conditions,
                anonymized: true
            };

            deps.learner.applyObservation(edge as any, observation);

            res.json({
                success: true,
                message: 'Observation recorded',
                observationId: observation.id
            });

        } catch (error: any) {
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    });

    // Get graph statistics
    router.get('/stats', (req: Request, res: Response) => {
        const stats = deps.graph.getStats();
        const isConnected = deps.graph.isConnected();

        res.json({
            ...stats,
            isConnected,
            decisionLogCount: globalDecisionLogger.getDecisions().length
        });
    });

    // Get decision log
    router.get('/decisions', (req: Request, res: Response) => {
        const { limit = 100, routeId } = req.query;

        let decisions = routeId
            ? globalDecisionLogger.getDecisionsForRoute(routeId as string)
            : globalDecisionLogger.getDecisions();

        decisions = decisions.slice(-parseInt(limit as string));

        res.json({
            count: decisions.length,
            decisions
        });
    });

    return router;
}

/**
 * Helper function to find nearest anchor
 */
function findNearestAnchor(graph: Graph, coords: Coordinates) {
    const anchors = graph.getAllAnchors();
    if (anchors.length === 0) return null;

    let nearest = anchors[0];
    let minDistance = haversineDistance(coords, nearest.coordinates);

    for (const anchor of anchors) {
        const distance = haversineDistance(coords, anchor.coordinates);
        if (distance < minDistance) {
            minDistance = distance;
            nearest = anchor;
        }
    }

    return nearest;
}

/**
 * Haversine distance (imported locally to avoid circular dependencies)
 */
function haversineDistance(coord1: Coordinates, coord2: Coordinates): number {
    const R = 6371000;
    const φ1 = coord1.latitude * Math.PI / 180;
    const φ2 = coord2.latitude * Math.PI / 180;
    const Δφ = (coord2.latitude - coord1.latitude) * Math.PI / 180;
    const Δλ = (coord2.longitude - coord1.longitude) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) *
        Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
}

/**
 * Error handling middleware
 */
export function errorHandler(
    err: Error,
    req: Request,
    res: Response,
    next: NextFunction
): void {
    console.error('API Error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: err.message
    });
}
