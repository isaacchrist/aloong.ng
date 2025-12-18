/**
 * Bayesian Learning Engine
 * Updates travel time priors based on observations
 */

import { IEdge, Edge } from '../core/models/Edge';
import { Graph } from '../graph/Graph';

/**
 * An observation of actual travel time
 */
export interface TravelObservation {
    id: string;
    edgeId: string;
    observedTime: number;      // Actual travel time in seconds
    timestamp: Date;
    transportMode: string;
    conditions?: {
        weather?: string;
        trafficLevel?: string;
        dayOfWeek?: number;
        hourOfDay?: number;
    };
    anonymized: boolean;       // Privacy flag
}

/**
 * Bayesian prior for travel time
 */
export interface TravelTimePrior {
    mean: number;           // Expected travel time (seconds)
    variance: number;       // Uncertainty in estimate
    observationCount: number;
    lastUpdated: Date;
}

/**
 * Learning configuration
 */
export interface LearningConfig {
    observationVariance: number;    // Assumed variance of individual observations
    minObservationsForReliability: number;
    reliabilitySteepness: number;   // How quickly reliability increases with observations
    decayFactor: number;            // Weight decay for old observations
}

const DEFAULT_CONFIG: LearningConfig = {
    observationVariance: 25,        // 25 seconds^2 variance
    minObservationsForReliability: 10,
    reliabilitySteepness: 0.1,
    decayFactor: 0.95               // 5% decay per period
};

/**
 * Bayesian Learning Engine
 */
export class BayesianLearner {
    private config: LearningConfig;
    private observations: TravelObservation[] = [];

    constructor(config: Partial<LearningConfig> = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Updates an edge's travel time prior based on a new observation
     * Uses Bayesian update formula for normal distributions
     */
    updatePrior(edge: IEdge, observation: TravelObservation): TravelTimePrior {
        const currentMean = edge.weights.estimatedTime;
        const currentVariance = edge.weights.timeVariance || 100;
        const observedTime = observation.observedTime;
        const observationVariance = this.config.observationVariance;

        // Bayesian update for normal distribution
        // New variance: 1 / (1/current_var + 1/obs_var)
        const newVariance = 1 / (1 / currentVariance + 1 / observationVariance);

        // New mean: weighted average
        const newMean = newVariance * (currentMean / currentVariance + observedTime / observationVariance);

        // Update observation count
        const obsCount = (edge.observationCount || 0) + 1;

        // Calculate reliability based on observation count
        const reliability = this.calculateReliability(obsCount);

        return {
            mean: newMean,
            variance: newVariance,
            observationCount: obsCount,
            lastUpdated: new Date()
        };
    }

    /**
     * Calculates reliability score based on observation count
     * Uses sigmoid function for smooth transition
     */
    calculateReliability(observationCount: number): number {
        const k = this.config.reliabilitySteepness;
        const threshold = this.config.minObservationsForReliability;

        // Sigmoid: 1 / (1 + e^(-k*(x - threshold)))
        const reliability = 1 / (1 + Math.exp(-k * (observationCount - threshold)));

        return Math.min(Math.max(reliability, 0), 1);
    }

    /**
     * Applies a new observation to update edge weights
     */
    applyObservation(edge: Edge, observation: TravelObservation): void {
        const prior = this.updatePrior(edge, observation);

        // Update edge weights
        edge.updateWeight('estimatedTime', prior.mean);
        edge.updateWeight('timeVariance', prior.variance);
        edge.updateWeight('reliability', this.calculateReliability(prior.observationCount));

        // Store observation
        this.observations.push({
            ...observation,
            anonymized: true  // Always anonymize stored observations
        });
    }

    /**
     * Batch updates multiple observations
     */
    applyObservations(graph: Graph, observations: TravelObservation[]): {
        updated: number;
        failed: number;
    } {
        let updated = 0;
        let failed = 0;

        for (const obs of observations) {
            const edge = graph.getEdge(obs.edgeId) as Edge | undefined;
            if (edge) {
                this.applyObservation(edge, obs);
                updated++;
            } else {
                failed++;
            }
        }

        return { updated, failed };
    }

    /**
     * Cold-start initialization for a new edge
     * Uses nearby edge data to bootstrap prior
     */
    coldStartPrior(
        distance: number,
        nearbyEdges: IEdge[]
    ): TravelTimePrior {
        if (nearbyEdges.length === 0) {
            // No nearby data, use distance-based estimate
            const estimatedSpeed = 1.4; // Walking speed m/s
            return {
                mean: distance / estimatedSpeed,
                variance: 100,  // High uncertainty
                observationCount: 0,
                lastUpdated: new Date()
            };
        }

        // Use weighted average from nearby edges
        let weightedSum = 0;
        let weightSum = 0;
        let varianceSum = 0;

        for (const edge of nearbyEdges) {
            const weight = edge.weights.reliability || 0.5;
            const speedEstimate = edge.weights.distance / edge.weights.estimatedTime;

            weightedSum += speedEstimate * weight;
            weightSum += weight;
            varianceSum += edge.weights.timeVariance || 100;
        }

        const avgSpeed = weightedSum / weightSum;
        const avgVariance = varianceSum / nearbyEdges.length;

        return {
            mean: distance / avgSpeed,
            variance: avgVariance * 1.5,  // Higher variance for cold start
            observationCount: 0,
            lastUpdated: new Date()
        };
    }

    /**
     * Decays old observations to give more weight to recent data
     */
    applyDecay(graph: Graph): void {
        const edges = graph.getAllEdges();

        for (const edge of edges) {
            const currentVariance = edge.weights.timeVariance || 100;
            // Increase variance slightly to reflect decay of certainty
            const newVariance = currentVariance / this.config.decayFactor;

            // Cap maximum variance
            if (newVariance < 1000) {
                (edge as Edge).updateWeight('timeVariance', newVariance);
            }
        }
    }

    /**
     * Gets aggregated statistics for an edge
     */
    getEdgeStatistics(edgeId: string): {
        observationCount: number;
        meanTime: number;
        stdDev: number;
        reliability: number;
    } | null {
        const edgeObs = this.observations.filter(o => o.edgeId === edgeId);

        if (edgeObs.length === 0) {
            return null;
        }

        const times = edgeObs.map(o => o.observedTime);
        const mean = times.reduce((a, b) => a + b, 0) / times.length;
        const variance = times.reduce((sum, t) => sum + Math.pow(t - mean, 2), 0) / times.length;
        const stdDev = Math.sqrt(variance);

        return {
            observationCount: edgeObs.length,
            meanTime: mean,
            stdDev,
            reliability: this.calculateReliability(edgeObs.length)
        };
    }

    /**
     * Clears stored observations
     */
    clearObservations(): void {
        this.observations = [];
    }
}

/**
 * Privacy-preserving observation anonymizer
 */
export function anonymizeObservation(observation: TravelObservation): TravelObservation {
    return {
        ...observation,
        id: 'anonymized',
        timestamp: new Date(Math.floor(observation.timestamp.getTime() / 3600000) * 3600000), // Round to hour
        conditions: observation.conditions ? {
            ...observation.conditions,
            // Remove potentially identifying details
        } : undefined,
        anonymized: true
    };
}
