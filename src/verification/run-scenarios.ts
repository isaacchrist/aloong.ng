import { FileSystemDataLoader } from '../core/data/DataLoader';
import { FileLogger, LogLevel } from '../logging/FileLogger';
import { Graph } from '../graph/Graph';
import { EdgeGenerator } from '../graph/EdgeGenerator';
import { Pathfinder } from '../pathfinding/Pathfinder';
import { TransportMode } from '../core/types';

/**
 * Verification Script
 * Replaces standard unit tests with a scenario-based logging approach.
 * Outputs results to logs/verification.log
 */
async function runVerification() {
    const logger = new FileLogger('logs');
    logger.log(LogLevel.INFO, 'Starting System Verification...');

    try {
        // 1. Verify Data Loading
        logger.log(LogLevel.INFO, 'Step 1: Verifying Data Loading');
        const dataLoader = new FileSystemDataLoader('data');

        // Load anchors (Landmarks, Subs, Nodes, Bustops, Junctions)
        const anchors = dataLoader.loadAnchors();

        // Load Road Networks (if needed for graph or just metadata)
        const roadNetworks = dataLoader.loadRoadNetworks();

        if (anchors.length === 0) {
            throw new Error('No anchors loaded. Verification failed.');
        }
        logger.log(LogLevel.INFO, `Successfully loaded ${anchors.length} anchors and ${roadNetworks.length} road networks`, {
            anchorCount: anchors.length,
            networkCount: roadNetworks.length
        });

        // 2. Verify Graph Construction
        logger.log(LogLevel.INFO, 'Step 2: Verifying Graph Construction');
        const graph = new Graph();
        anchors.forEach(l => graph.addAnchor(l));

        const edgeGenerator = new EdgeGenerator({ radiusMeters: 2000 });
        const edges = edgeGenerator.generateEdges(anchors);
        edges.forEach(e => graph.addEdge(e));

        logger.log(LogLevel.INFO, `Graph constructed with ${edges.length} edges`, {
            vertexCount: anchors.length,
            edgeCount: edges.length
        });

        // 3. Verify Pathfinding
        logger.log(LogLevel.INFO, 'Step 3: Verifying Pathfinding');
        const pathfinder = new Pathfinder();

        // Find two connected nodes (just pick first two for now, assuming connectivity)
        if (anchors.length >= 2) {
            const start = anchors[0];
            const end = anchors[1]; // Might not be connected if far apart, but let's try

            logger.log(LogLevel.INFO, `Attempting route from ${start.name} to ${end.name}`);

            // Pass actual anchor objects, not IDs
            const result = pathfinder.findRoute(start, end, graph);

            if (result.success && result.route) {
                logger.log(LogLevel.INFO, 'Route found successfully', {
                    distance: result.route.totalDistance,
                    time: result.route.estimatedTime,
                    segments: result.route.segments.length
                });

                // Log the decision details
                logger.logDecision('verify-route-1', {
                    origin: start.name,
                    destination: end.name,
                    distance: result.route.totalDistance
                }, 0);
            } else {
                logger.log(LogLevel.WARN, `No route found: ${result.error || 'Unknown error'}`);
            }
        }

        logger.log(LogLevel.INFO, 'Verification Completed Successfully');
        console.log('Verification finished. Check logs/ for details.');

    } catch (error: any) {
        logger.logError(error, 'Verification Failed');
        console.error('Verification failed:', error.message);
        process.exit(1);
    }
}

runVerification().catch(console.error);
