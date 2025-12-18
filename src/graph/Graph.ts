/**
 * Graph data structure for the landmark navigation network
 * Manages spatial anchors as vertices and weighted edges between them
 */

import { ISpatialAnchor } from '../core/models/SpatialAnchor';
import { IEdge } from '../core/models/Edge';
import { AnchorType } from '../core/types';

/**
 * Adjacency list entry
 */
interface AdjacencyEntry {
    neighborId: string;
    edge: IEdge;
}

/**
 * Graph configuration
 */
export interface GraphConfig {
    allowSelfLoops?: boolean;      // Default: false
    directed?: boolean;            // Default: false (undirected)
    allowDuplicateEdges?: boolean; // Default: false
}

/**
 * Graph class representing the landmark network
 */
export class Graph {
    private vertices: Map<string, ISpatialAnchor>;
    private adjacencyList: Map<string, AdjacencyEntry[]>;
    private edges: Map<string, IEdge>;
    private config: GraphConfig;

    constructor(config: GraphConfig = {}) {
        this.vertices = new Map();
        this.adjacencyList = new Map();
        this.edges = new Map();
        this.config = {
            allowSelfLoops: false,
            directed: false,
            allowDuplicateEdges: false,
            ...config
        };
    }

    /**
     * Adds a spatial anchor (vertex) to the graph
     */
    addAnchor(anchor: ISpatialAnchor): void {
        if (!this.vertices.has(anchor.id)) {
            this.vertices.set(anchor.id, anchor);
            this.adjacencyList.set(anchor.id, []);
        }
    }

    /**
     * Adds multiple anchors to the graph
     */
    addAnchors(anchors: ISpatialAnchor[]): void {
        for (const anchor of anchors) {
            this.addAnchor(anchor);
        }
    }

    /**
     * Removes an anchor and all connected edges
     */
    removeAnchor(anchorId: string): boolean {
        if (!this.vertices.has(anchorId)) {
            return false;
        }

        // Remove all edges connected to this anchor
        const neighbors = this.adjacencyList.get(anchorId) || [];
        for (const { edge } of neighbors) {
            this.removeEdge(edge.id);
        }

        this.vertices.delete(anchorId);
        this.adjacencyList.delete(anchorId);
        return true;
    }

    /**
     * Gets an anchor by ID
     */
    getAnchor(anchorId: string): ISpatialAnchor | undefined {
        return this.vertices.get(anchorId);
    }

    /**
     * Gets all anchors in the graph
     */
    getAllAnchors(): ISpatialAnchor[] {
        return Array.from(this.vertices.values());
    }

    /**
     * Gets anchors filtered by type
     */
    getAnchorsByType(type: AnchorType): ISpatialAnchor[] {
        return this.getAllAnchors().filter(anchor => anchor.type === type);
    }

    /**
     * Adds an edge to the graph
     */
    addEdge(edge: IEdge): void {
        // Validate vertices exist
        if (!this.vertices.has(edge.fromAnchorId)) {
            throw new Error(`Cannot add edge: fromAnchor ${edge.fromAnchorId} does not exist in graph.`);
        }
        if (!this.vertices.has(edge.toAnchorId)) {
            throw new Error(`Cannot add edge: toAnchor ${edge.toAnchorId} does not exist in graph.`);
        }

        // Check self-loop restriction
        if (!this.config.allowSelfLoops && edge.fromAnchorId === edge.toAnchorId) {
            throw new Error('Self-loops are not allowed in this graph.');
        }

        // Check for duplicate edges
        if (!this.config.allowDuplicateEdges && this.hasEdgeBetween(edge.fromAnchorId, edge.toAnchorId)) {
            throw new Error(`Edge already exists between ${edge.fromAnchorId} and ${edge.toAnchorId}.`);
        }

        // Store edge
        this.edges.set(edge.id, edge);

        // Update adjacency list
        const fromList = this.adjacencyList.get(edge.fromAnchorId)!;
        fromList.push({ neighborId: edge.toAnchorId, edge });

        // If undirected, add reverse edge
        if (!this.config.directed) {
            const toList = this.adjacencyList.get(edge.toAnchorId)!;
            toList.push({ neighborId: edge.fromAnchorId, edge });
        }
    }

    /**
     * Removes an edge from the graph
     */
    removeEdge(edgeId: string): boolean {
        const edge = this.edges.get(edgeId);
        if (!edge) {
            return false;
        }

        // Remove from adjacency list
        const fromList = this.adjacencyList.get(edge.fromAnchorId);
        if (fromList) {
            const index = fromList.findIndex(entry => entry.edge.id === edgeId);
            if (index !== -1) {
                fromList.splice(index, 1);
            }
        }

        // If undirected, remove reverse connection
        if (!this.config.directed) {
            const toList = this.adjacencyList.get(edge.toAnchorId);
            if (toList) {
                const index = toList.findIndex(entry => entry.edge.id === edgeId);
                if (index !== -1) {
                    toList.splice(index, 1);
                }
            }
        }

        this.edges.delete(edgeId);
        return true;
    }

    /**
     * Gets an edge by ID
     */
    getEdge(edgeId: string): IEdge | undefined {
        return this.edges.get(edgeId);
    }

    /**
     * Gets the edge between two anchors (if exists)
     */
    getEdgeBetween(fromId: string, toId: string): IEdge | undefined {
        const neighbors = this.adjacencyList.get(fromId) || [];
        const entry = neighbors.find(n => n.neighborId === toId);
        return entry?.edge;
    }

    /**
     * Checks if an edge exists between two anchors
     */
    hasEdgeBetween(fromId: string, toId: string): boolean {
        return this.getEdgeBetween(fromId, toId) !== undefined;
    }

    /**
     * Gets all edges in the graph
     */
    getAllEdges(): IEdge[] {
        return Array.from(this.edges.values());
    }

    /**
     * Gets all neighbors of an anchor
     */
    getNeighbors(anchorId: string): ISpatialAnchor[] {
        const entries = this.adjacencyList.get(anchorId) || [];
        return entries
            .map(entry => this.vertices.get(entry.neighborId))
            .filter((anchor): anchor is ISpatialAnchor => anchor !== undefined);
    }

    /**
     * Gets all edges connected to an anchor
     */
    getAdjacentEdges(anchorId: string): IEdge[] {
        const entries = this.adjacencyList.get(anchorId) || [];
        return entries.map(entry => entry.edge);
    }

    /**
     * Gets the degree (number of connections) of an anchor
     */
    getDegree(anchorId: string): number {
        return (this.adjacencyList.get(anchorId) || []).length;
    }

    /**
     * Gets graph statistics
     */
    getStats(): {
        vertexCount: number;
        edgeCount: number;
        averageDegree: number;
        landmarkCount: number;
        subLandmarkCount: number;
        nodeCount: number;
    } {
        const vertexCount = this.vertices.size;
        const edgeCount = this.edges.size;

        let totalDegree = 0;
        let landmarkCount = 0;
        let subLandmarkCount = 0;
        let nodeCount = 0;

        for (const anchor of this.vertices.values()) {
            totalDegree += this.getDegree(anchor.id);

            switch (anchor.type) {
                case AnchorType.LANDMARK:
                    landmarkCount++;
                    break;
                case AnchorType.SUB_LANDMARK:
                    subLandmarkCount++;
                    break;
                case AnchorType.NODE:
                    nodeCount++;
                    break;
            }
        }

        return {
            vertexCount,
            edgeCount,
            averageDegree: vertexCount > 0 ? totalDegree / vertexCount : 0,
            landmarkCount,
            subLandmarkCount,
            nodeCount
        };
    }

    /**
     * Checks if the graph is connected (all vertices reachable from any vertex)
     */
    isConnected(): boolean {
        if (this.vertices.size === 0) {
            return true;
        }

        // BFS from first vertex
        const visited = new Set<string>();
        const queue: string[] = [this.vertices.keys().next().value as string];

        while (queue.length > 0) {
            const current = queue.shift()!;
            if (visited.has(current)) continue;

            visited.add(current);
            const neighbors = this.getNeighbors(current);

            for (const neighbor of neighbors) {
                if (!visited.has(neighbor.id)) {
                    queue.push(neighbor.id);
                }
            }
        }

        return visited.size === this.vertices.size;
    }

    /**
     * Gets connected components (groups of connected vertices)
     */
    getConnectedComponents(): ISpatialAnchor[][] {
        const visited = new Set<string>();
        const components: ISpatialAnchor[][] = [];

        for (const anchor of this.vertices.values()) {
            if (visited.has(anchor.id)) continue;

            // BFS to find component
            const component: ISpatialAnchor[] = [];
            const queue: string[] = [anchor.id];

            while (queue.length > 0) {
                const current = queue.shift()!;
                if (visited.has(current)) continue;

                visited.add(current);
                const currentAnchor = this.vertices.get(current)!;
                component.push(currentAnchor);

                const neighbors = this.getNeighbors(current);
                for (const neighbor of neighbors) {
                    if (!visited.has(neighbor.id)) {
                        queue.push(neighbor.id);
                    }
                }
            }

            components.push(component);
        }

        return components;
    }

    /**
     * Clears the entire graph
     */
    clear(): void {
        this.vertices.clear();
        this.adjacencyList.clear();
        this.edges.clear();
    }

    /**
     * Creates a subgraph containing only specific anchor types
     */
    createSubgraph(types: AnchorType[]): Graph {
        const subgraph = new Graph(this.config);

        // Add filtered vertices
        for (const anchor of this.vertices.values()) {
            if (types.includes(anchor.type)) {
                subgraph.addAnchor(anchor);
            }
        }

        // Add edges that connect anchors in the subgraph
        for (const edge of this.edges.values()) {
            if (subgraph.vertices.has(edge.fromAnchorId) &&
                subgraph.vertices.has(edge.toAnchorId)) {
                subgraph.addEdge(edge);
            }
        }

        return subgraph;
    }
}
