/**
 * Spatial Index using QuadTree
 * Efficient O(log n) proximity queries for spatial anchors
 */

import { Coordinates } from '../types';
import { ISpatialAnchor } from '../models/SpatialAnchor';
import { haversineDistance, getBoundingBox } from './geo';

/**
 * Bounding box for QuadTree node
 */
interface BoundingBox {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
}

/**
 * QuadTree node
 */
class QuadTreeNode {
    public children: QuadTreeNode[] | null = null;
    public anchors: ISpatialAnchor[] = [];

    constructor(
        public bounds: BoundingBox,
        public capacity: number = 4,
        public maxDepth: number = 8,
        public depth: number = 0
    ) { }

    /**
     * Checks if bounds contain a point
     */
    containsPoint(coords: Coordinates): boolean {
        return coords.latitude >= this.bounds.minLat &&
            coords.latitude <= this.bounds.maxLat &&
            coords.longitude >= this.bounds.minLon &&
            coords.longitude <= this.bounds.maxLon;
    }

    /**
     * Checks if bounds intersect with another bounding box
     */
    intersects(other: BoundingBox): boolean {
        return !(other.maxLat < this.bounds.minLat ||
            other.minLat > this.bounds.maxLat ||
            other.maxLon < this.bounds.minLon ||
            other.minLon > this.bounds.maxLon);
    }

    /**
     * Subdivides the node into 4 quadrants
     */
    subdivide(): void {
        const { minLat, maxLat, minLon, maxLon } = this.bounds;
        const midLat = (minLat + maxLat) / 2;
        const midLon = (minLon + maxLon) / 2;

        this.children = [
            // Northwest
            new QuadTreeNode(
                { minLat: midLat, maxLat, minLon, maxLon: midLon },
                this.capacity,
                this.maxDepth,
                this.depth + 1
            ),
            // Northeast
            new QuadTreeNode(
                { minLat: midLat, maxLat, minLon: midLon, maxLon },
                this.capacity,
                this.maxDepth,
                this.depth + 1
            ),
            // Southwest
            new QuadTreeNode(
                { minLat, maxLat: midLat, minLon, maxLon: midLon },
                this.capacity,
                this.maxDepth,
                this.depth + 1
            ),
            // Southeast
            new QuadTreeNode(
                { minLat, maxLat: midLat, minLon: midLon, maxLon },
                this.capacity,
                this.maxDepth,
                this.depth + 1
            )
        ];
    }

    /**
     * Inserts an anchor into the QuadTree
     */
    insert(anchor: ISpatialAnchor): boolean {
        if (!this.containsPoint(anchor.coordinates)) {
            return false;
        }

        // If node has capacity and no children, add anchor
        if (this.anchors.length < this.capacity && this.children === null) {
            this.anchors.push(anchor);
            return true;
        }

        // If at max depth, force add to this node
        if (this.depth >= this.maxDepth) {
            this.anchors.push(anchor);
            return true;
        }

        // Subdivide if not already done
        if (this.children === null) {
            this.subdivide();

            // Redistribute existing anchors to children
            const existingAnchors = [...this.anchors];
            this.anchors = [];

            for (const existing of existingAnchors) {
                this.insertToChildren(existing);
            }
        }

        // Insert new anchor to appropriate child
        return this.insertToChildren(anchor);
    }

    /**
     * Helper to insert anchor to appropriate child node
     */
    private insertToChildren(anchor: ISpatialAnchor): boolean {
        if (!this.children) return false;

        for (const child of this.children) {
            if (child.insert(anchor)) {
                return true;
            }
        }

        // If no child accepts, keep in current node
        this.anchors.push(anchor);
        return true;
    }

    /**
     * Queries all anchors within a bounding box
     */
    query(box: BoundingBox): ISpatialAnchor[] {
        const found: ISpatialAnchor[] = [];

        if (!this.intersects(box)) {
            return found;
        }

        // Add anchors from current node that fall within query box
        for (const anchor of this.anchors) {
            const coords = anchor.coordinates;
            if (coords.latitude >= box.minLat &&
                coords.latitude <= box.maxLat &&
                coords.longitude >= box.minLon &&
                coords.longitude <= box.maxLon) {
                found.push(anchor);
            }
        }

        // Recursively query children
        if (this.children !== null) {
            for (const child of this.children) {
                found.push(...child.query(box));
            }
        }

        return found;
    }
}

/**
 * QuadTree spatial index
 */
export class QuadTree {
    private root: QuadTreeNode;
    private anchorCount: number = 0;

    constructor(bounds: BoundingBox, capacity: number = 4, maxDepth: number = 8) {
        this.root = new QuadTreeNode(bounds, capacity, maxDepth);
    }

    /**
     * Inserts an anchor into the QuadTree
     */
    insert(anchor: ISpatialAnchor): boolean {
        const success = this.root.insert(anchor);
        if (success) {
            this.anchorCount++;
        }
        return success;
    }

    /**
     * Queries anchors within a circular radius of a center point
     */
    queryRadius(center: Coordinates, radiusMeters: number): ISpatialAnchor[] {
        // Get bounding box for radius
        const box = getBoundingBox(center, radiusMeters);

        // Query QuadTree for candidates
        const candidates = this.root.query(box);

        // Filter by actual distance (since bounding box is square, not circular)
        return candidates.filter(anchor =>
            haversineDistance(center, anchor.coordinates) <= radiusMeters
        );
    }

    /**
     * Queries anchors within a rectangular bounding box
     */
    queryRectangle(box: BoundingBox): ISpatialAnchor[] {
        return this.root.query(box);
    }

    /**
     * Finds the k-nearest neighbors to a point
     */
    queryKNearest(center: Coordinates, k: number): ISpatialAnchor[] {
        // Start with a small radius and expand until we have k neighbors
        let radiusMeters = 500; // Start with 500m
        let found: ISpatialAnchor[] = [];

        while (found.length < k && radiusMeters < 50000) { // Max 50km
            found = this.queryRadius(center, radiusMeters);
            radiusMeters *= 2; // Double radius each iteration
        }

        // Sort by distance and take k closest
        const sorted = found
            .map(anchor => ({
                anchor,
                distance: haversineDistance(center, anchor.coordinates)
            }))
            .sort((a, b) => a.distance - b.distance)
            .slice(0, k);

        return sorted.map(item => item.anchor);
    }

    /**
     * Gets the total number of anchors in the tree
     */
    get size(): number {
        return this.anchorCount;
    }

    /**
     * Clears the QuadTree
     */
    clear(): void {
        this.root = new QuadTreeNode(
            this.root.bounds,
            this.root.capacity,
            this.root.maxDepth
        );
        this.anchorCount = 0;
    }
}

/**
 * Builds a QuadTree from an array of spatial anchors
 * Automatically determines bounding box from anchor coordinates
 */
export function buildQuadTree(
    anchors: ISpatialAnchor[],
    capacity: number = 4,
    maxDepth: number = 8
): QuadTree {
    if (anchors.length === 0) {
        // Default to world bounds if no anchors
        const bounds = {
            minLat: -90,
            maxLat: 90,
            minLon: -180,
            maxLon: 180
        };
        return new QuadTree(bounds, capacity, maxDepth);
    }

    // Calculate bounding box from anchors
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;

    for (const anchor of anchors) {
        const { latitude, longitude } = anchor.coordinates;
        minLat = Math.min(minLat, latitude);
        maxLat = Math.max(maxLat, latitude);
        minLon = Math.min(minLon, longitude);
        maxLon = Math.max(maxLon, longitude);
    }

    // Add 10% padding to bounds
    const latPadding = (maxLat - minLat) * 0.1;
    const lonPadding = (maxLon - minLon) * 0.1;

    const bounds = {
        minLat: minLat - latPadding,
        maxLat: maxLat + latPadding,
        minLon: minLon - lonPadding,
        maxLon: maxLon + lonPadding
    };

    const tree = new QuadTree(bounds, capacity, maxDepth);

    for (const anchor of anchors) {
        tree.insert(anchor);
    }

    return tree;
}
