/**
 * Road Network Validator
 * Validates graph connectivity and road network integrity
 */

import { Graph } from './Graph';
import { ISpatialAnchor } from '../core/models/SpatialAnchor';
import { IEdge } from '../core/models/Edge';
import { haversineDistance } from '../core/utils/geo';
import { AnchorType } from '../core/types';

/**
 * Validation result for a single check
 */
export interface ValidationIssue {
    type: 'error' | 'warning';
    code: string;
    message: string;
    affectedIds: string[];
}

/**
 * Complete validation report
 */
export interface ValidationReport {
    valid: boolean;
    errors: ValidationIssue[];
    warnings: ValidationIssue[];
    stats: {
        totalAnchors: number;
        totalEdges: number;
        isolatedAnchors: number;
        disconnectedComponents: number;
        suspiciousEdges: number;
    };
}

/**
 * Validation configuration
 */
export interface ValidationConfig {
    maxEdgeDistance?: number;       // Maximum valid edge distance (meters)
    minConnections?: number;        // Minimum connections per anchor
    maxConnections?: number;        // Maximum connections per anchor (suspiciously high)
    allowIsolatedAnchors?: boolean; // Whether isolated anchors are errors
    validateEdgeReciprocation?: boolean; // Check for bidirectional edges
}

const DEFAULT_CONFIG: Required<ValidationConfig> = {
    maxEdgeDistance: 10000,    // 10km max edge
    minConnections: 1,
    maxConnections: 50,
    allowIsolatedAnchors: false,
    validateEdgeReciprocation: true
};

/**
 * Road Network Validator
 */
export class NetworkValidator {
    private config: Required<ValidationConfig>;

    constructor(config: ValidationConfig = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Performs complete validation of a graph
     */
    validate(graph: Graph): ValidationReport {
        const errors: ValidationIssue[] = [];
        const warnings: ValidationIssue[] = [];

        // Get all data
        const anchors = graph.getAllAnchors();
        const edges = graph.getAllEdges();

        // 1. Check for isolated anchors
        const isolatedAnchors = this.findIsolatedAnchors(graph, anchors);
        if (isolatedAnchors.length > 0) {
            const issue: ValidationIssue = {
                type: this.config.allowIsolatedAnchors ? 'warning' : 'error',
                code: 'ISOLATED_ANCHORS',
                message: `Found ${isolatedAnchors.length} isolated anchor(s) with no connections`,
                affectedIds: isolatedAnchors.map(a => a.id)
            };

            if (this.config.allowIsolatedAnchors) {
                warnings.push(issue);
            } else {
                errors.push(issue);
            }
        }

        // 2. Check for disconnected components
        const components = graph.getConnectedComponents();
        if (components.length > 1) {
            warnings.push({
                type: 'warning',
                code: 'DISCONNECTED_COMPONENTS',
                message: `Graph has ${components.length} disconnected components`,
                affectedIds: components.slice(1).flatMap(c => c.map(a => a.id))
            });
        }

        // 3. Check for suspiciously long edges
        const longEdges = this.findSuspiciouslyLongEdges(edges, graph);
        if (longEdges.length > 0) {
            warnings.push({
                type: 'warning',
                code: 'LONG_EDGES',
                message: `Found ${longEdges.length} edge(s) exceeding ${this.config.maxEdgeDistance}m`,
                affectedIds: longEdges.map(e => e.id)
            });
        }

        // 4. Check for over-connected anchors
        const overConnected = this.findOverConnectedAnchors(graph, anchors);
        if (overConnected.length > 0) {
            warnings.push({
                type: 'warning',
                code: 'OVER_CONNECTED',
                message: `Found ${overConnected.length} anchor(s) with more than ${this.config.maxConnections} connections`,
                affectedIds: overConnected.map(a => a.id)
            });
        }

        // 5. Check for under-connected anchors
        const underConnected = this.findUnderConnectedAnchors(graph, anchors);
        if (underConnected.length > 0) {
            warnings.push({
                type: 'warning',
                code: 'UNDER_CONNECTED',
                message: `Found ${underConnected.length} anchor(s) with fewer than ${this.config.minConnections} connections`,
                affectedIds: underConnected.map(a => a.id)
            });
        }

        // 6. Check edge consistency (distance matches coordinates)
        const inconsistentEdges = this.findInconsistentEdges(edges, graph);
        if (inconsistentEdges.length > 0) {
            warnings.push({
                type: 'warning',
                code: 'INCONSISTENT_EDGES',
                message: `Found ${inconsistentEdges.length} edge(s) with distance mismatch > 10%`,
                affectedIds: inconsistentEdges.map(e => e.id)
            });
        }

        // 7. Check for duplicate edges
        const duplicateEdges = this.findDuplicateEdges(edges);
        if (duplicateEdges.length > 0) {
            errors.push({
                type: 'error',
                code: 'DUPLICATE_EDGES',
                message: `Found ${duplicateEdges.length} duplicate edge pair(s)`,
                affectedIds: duplicateEdges
            });
        }

        return {
            valid: errors.length === 0,
            errors,
            warnings,
            stats: {
                totalAnchors: anchors.length,
                totalEdges: edges.length,
                isolatedAnchors: isolatedAnchors.length,
                disconnectedComponents: components.length,
                suspiciousEdges: longEdges.length + inconsistentEdges.length
            }
        };
    }

    private findIsolatedAnchors(graph: Graph, anchors: ISpatialAnchor[]): ISpatialAnchor[] {
        return anchors.filter(anchor => graph.getDegree(anchor.id) === 0);
    }

    private findSuspiciouslyLongEdges(edges: IEdge[], graph: Graph): IEdge[] {
        return edges.filter(edge => edge.weights.distance > this.config.maxEdgeDistance);
    }

    private findOverConnectedAnchors(graph: Graph, anchors: ISpatialAnchor[]): ISpatialAnchor[] {
        return anchors.filter(anchor => graph.getDegree(anchor.id) > this.config.maxConnections);
    }

    private findUnderConnectedAnchors(graph: Graph, anchors: ISpatialAnchor[]): ISpatialAnchor[] {
        return anchors.filter(anchor => {
            const degree = graph.getDegree(anchor.id);
            return degree > 0 && degree < this.config.minConnections;
        });
    }

    private findInconsistentEdges(edges: IEdge[], graph: Graph): IEdge[] {
        return edges.filter(edge => {
            const from = graph.getAnchor(edge.fromAnchorId);
            const to = graph.getAnchor(edge.toAnchorId);

            if (!from || !to) return true;

            const actualDistance = haversineDistance(from.coordinates, to.coordinates);
            const storedDistance = edge.weights.distance;

            // Check if difference is more than 10%
            const difference = Math.abs(actualDistance - storedDistance);
            return difference / storedDistance > 0.1;
        });
    }

    private findDuplicateEdges(edges: IEdge[]): string[] {
        const seen = new Set<string>();
        const duplicates: string[] = [];

        for (const edge of edges) {
            const key = [edge.fromAnchorId, edge.toAnchorId].sort().join('-');
            if (seen.has(key)) {
                duplicates.push(edge.id);
            }
            seen.add(key);
        }

        return duplicates;
    }

    /**
     * Auto-repairs common issues
     */
    autoRepair(graph: Graph): {
        repaired: boolean;
        actions: string[];
    } {
        const actions: string[] = [];

        // Remove isolated anchors
        const anchors = graph.getAllAnchors();
        for (const anchor of anchors) {
            if (graph.getDegree(anchor.id) === 0) {
                graph.removeAnchor(anchor.id);
                actions.push(`Removed isolated anchor: ${anchor.name}`);
            }
        }

        return {
            repaired: actions.length > 0,
            actions
        };
    }
}

/**
 * Convenience function for validation
 */
export function validateNetwork(graph: Graph, config?: ValidationConfig): ValidationReport {
    const validator = new NetworkValidator(config);
    return validator.validate(graph);
}
