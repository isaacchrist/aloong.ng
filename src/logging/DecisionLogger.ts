/**
 * Decision Logger
 * Comprehensive logging of routing decisions for transparency and debugging
 */

import { v4 as uuidv4 } from 'uuid';
import { ISpatialAnchor } from '../core/models/SpatialAnchor';
import { IEdge } from '../core/models/Edge';
import { Route } from '../core/models/Route';
import { TransportMode, OptimizationCriteria, CardinalDirection } from '../core/types';

/**
 * Decision types
 */
export enum DecisionType {
    ROUTE_SELECTED = 'route_selected',
    ALTERNATIVE_REJECTED = 'alternative_rejected',
    EDGE_SELECTED = 'edge_selected',
    EDGE_REJECTED = 'edge_rejected',
    REROUTE_TRIGGERED = 'reroute_triggered',
    RESOLUTION_CHANGE = 'resolution_change',
    OPTIMIZATION_TRADEOFF = 'optimization_tradeoff'
}

/**
 * A single decision record
 */
export interface DecisionRecord {
    id: string;
    timestamp: Date;
    type: DecisionType;
    context: {
        origin?: string;
        destination?: string;
        transportMode?: TransportMode;
        optimizeFor?: OptimizationCriteria;
    };
    decision: {
        chosen: string;
        alternatives?: string[];
        reason: string;
        metrics?: Record<string, number>;
    };
    tradeoffs?: {
        criterion: string;
        chosenValue: number;
        alternativeValue: number;
        difference: string;
    }[];
}

/**
 * Route explanation for users
 */
export interface RouteExplanation {
    summary: string;
    whyThisRoute: string[];
    tradeoffs: string[];
    alternativesMentioned: string[];
    confidenceStatement: string;
}

/**
 * Decision Logger
 */
export class DecisionLogger {
    private decisions: DecisionRecord[] = [];
    private maxDecisions: number;

    constructor(maxDecisions: number = 1000) {
        this.maxDecisions = maxDecisions;
    }

    /**
     * Logs a decision
     */
    logDecision(
        type: DecisionType,
        context: DecisionRecord['context'],
        decision: DecisionRecord['decision'],
        tradeoffs?: DecisionRecord['tradeoffs']
    ): string {
        const id = uuidv4();

        const record: DecisionRecord = {
            id,
            timestamp: new Date(),
            type,
            context,
            decision,
            tradeoffs
        };

        this.decisions.push(record);

        // Trim old decisions if exceeding max
        if (this.decisions.length > this.maxDecisions) {
            this.decisions = this.decisions.slice(-this.maxDecisions);
        }

        return id;
    }

    /**
     * Logs route selection decision
     */
    logRouteSelection(
        route: Route,
        alternatives: Route[],
        optimizeFor: OptimizationCriteria,
        transportMode: TransportMode
    ): string {
        const tradeoffs: DecisionRecord['tradeoffs'] = [];

        for (const alt of alternatives) {
            // Distance comparison
            if (route.totalDistance !== alt.totalDistance) {
                tradeoffs.push({
                    criterion: 'distance',
                    chosenValue: route.totalDistance,
                    alternativeValue: alt.totalDistance,
                    difference: `${((route.totalDistance - alt.totalDistance) / alt.totalDistance * 100).toFixed(1)}%`
                });
            }

            // Time comparison
            if (route.estimatedTime !== alt.estimatedTime) {
                tradeoffs.push({
                    criterion: 'time',
                    chosenValue: route.estimatedTime,
                    alternativeValue: alt.estimatedTime,
                    difference: `${((route.estimatedTime - alt.estimatedTime) / alt.estimatedTime * 100).toFixed(1)}%`
                });
            }

            // Confidence comparison
            if (route.confidenceScore !== alt.confidenceScore) {
                tradeoffs.push({
                    criterion: 'confidence',
                    chosenValue: route.confidenceScore,
                    alternativeValue: alt.confidenceScore,
                    difference: `${((route.confidenceScore - alt.confidenceScore) * 100).toFixed(1)} points`
                });
            }
        }

        return this.logDecision(
            DecisionType.ROUTE_SELECTED,
            {
                origin: route.origin.name,
                destination: route.destination.name,
                transportMode,
                optimizeFor
            },
            {
                chosen: route.id,
                alternatives: alternatives.map(a => a.id),
                reason: `Optimized for ${optimizeFor}`,
                metrics: {
                    distance: route.totalDistance,
                    time: route.estimatedTime,
                    confidence: route.confidenceScore
                }
            },
            tradeoffs
        );
    }

    /**
     * Logs edge selection during pathfinding
     */
    logEdgeSelection(
        selectedEdge: IEdge,
        rejectedEdges: IEdge[],
        reason: string
    ): string {
        return this.logDecision(
            DecisionType.EDGE_SELECTED,
            {},
            {
                chosen: selectedEdge.id,
                alternatives: rejectedEdges.map(e => e.id),
                reason,
                metrics: {
                    distance: selectedEdge.weights.distance,
                    time: selectedEdge.weights.estimatedTime,
                    reliability: selectedEdge.weights.reliability || 0.5
                }
            }
        );
    }

    /**
     * Logs rerouting event
     */
    logReroute(
        originalRoute: Route,
        newRoute: Route,
        trigger: string
    ): string {
        return this.logDecision(
            DecisionType.REROUTE_TRIGGERED,
            {
                origin: originalRoute.origin.name,
                destination: originalRoute.destination.name
            },
            {
                chosen: newRoute.id,
                alternatives: [originalRoute.id],
                reason: trigger,
                metrics: {
                    originalTime: originalRoute.estimatedTime,
                    newTime: newRoute.estimatedTime,
                    timeSaved: originalRoute.estimatedTime - newRoute.estimatedTime
                }
            }
        );
    }

    /**
     * Gets all decisions
     */
    getDecisions(): DecisionRecord[] {
        return [...this.decisions];
    }

    /**
     * Gets decisions for a specific route
     */
    getDecisionsForRoute(routeId: string): DecisionRecord[] {
        return this.decisions.filter(d =>
            d.decision.chosen === routeId || d.decision.alternatives?.includes(routeId)
        );
    }

    /**
     * Generates human-readable explanation for a route
     */
    generateExplanation(route: Route, alternatives: Route[]): RouteExplanation {
        const whyThisRoute: string[] = [];
        const tradeoffs: string[] = [];
        const alternativesMentioned: string[] = [];

        // Why this route
        whyThisRoute.push(`This route takes you through ${route.segments.length} waypoints`);
        whyThisRoute.push(`Total distance: ${(route.totalDistance / 1000).toFixed(1)}km`);
        whyThisRoute.push(`Estimated time: ${Math.round(route.estimatedTime / 60)} minutes`);

        // Compare with alternatives
        for (const alt of alternatives) {
            const timeDiff = Math.round((alt.estimatedTime - route.estimatedTime) / 60);
            const distDiff = ((alt.totalDistance - route.totalDistance) / 1000).toFixed(1);

            if (timeDiff > 0) {
                tradeoffs.push(`Alternative via ${alt.segments[0]?.toAnchor.name || 'another route'} is ${timeDiff} minutes slower`);
            } else if (timeDiff < 0) {
                tradeoffs.push(`Alternative is ${Math.abs(timeDiff)} minutes faster but ${distDiff}km longer`);
            }

            alternativesMentioned.push(alt.id);
        }

        // Confidence statement
        let confidenceStatement: string;
        if (route.confidenceScore >= 0.8) {
            confidenceStatement = 'High confidence: This route has been well-validated with many observations.';
        } else if (route.confidenceScore >= 0.5) {
            confidenceStatement = 'Moderate confidence: Times may vary based on conditions.';
        } else {
            confidenceStatement = 'Low confidence: Limited data available. Actual times may differ significantly.';
        }

        const summary = `Route via ${route.getLandmarkSequence().slice(0, 3).map(l => l.name).join(' → ')}. ` +
            `${(route.totalDistance / 1000).toFixed(1)}km, ~${Math.round(route.estimatedTime / 60)} min.`;

        return {
            summary,
            whyThisRoute,
            tradeoffs,
            alternativesMentioned,
            confidenceStatement
        };
    }

    /**
     * Clears all logged decisions
     */
    clear(): void {
        this.decisions = [];
    }

    /**
     * Exports decisions as JSON
     */
    exportJSON(): string {
        return JSON.stringify(this.decisions, null, 2);
    }
}

/**
 * Global decision logger instance
 */
export const globalDecisionLogger = new DecisionLogger();
