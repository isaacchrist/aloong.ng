/**
 * Aloong Navigation Server
 * Main application entry point
 */

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';

import { createAPIRouter, errorHandler } from './api/routes';
import { WebSocketHandler } from './api/websocket';
import { Graph } from './graph/Graph';
import { Pathfinder } from './pathfinding/Pathfinder';
import { BayesianLearner } from './learning/BayesianLearner';
import { DataLoader } from './data/DataLoader';
import { generateEdges } from './graph/EdgeGenerator';
import { validateNetwork } from './graph/NetworkValidator';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3000;
const DATA_ROOT = process.env.DATA_ROOT || './data';

/**
 * Initializes the navigation graph from data files
 */
async function initializeGraph(): Promise<Graph> {
    console.log('📂 Loading data from:', DATA_ROOT);

    const graph = new Graph();

    try {
        const loader = new DataLoader(DATA_ROOT);

        // List available states
        const states = loader.listStates();
        console.log(`  Found ${states.length} state(s): ${states.join(', ')}`);

        // Load all data recursively
        for (const state of states) {
            console.log(`  Loading ${state}...`);
            const { landmarks, subLandmarks, nodes } = loader.loadStateRecursive(state);

            landmarks.forEach(lm => graph.addAnchor(lm));
            subLandmarks.forEach(sl => graph.addAnchor(sl));
            nodes.forEach(n => graph.addAnchor(n));

            console.log(`    Loaded: ${landmarks.length} landmarks, ${subLandmarks.length} sub-landmarks, ${nodes.length} nodes`);
        }

        // Generate edges if we have anchors
        const anchors = graph.getAllAnchors();
        if (anchors.length > 0) {
            console.log('🔗 Generating edges...');
            const edges = generateEdges(anchors, {
                radiusMeters: 5000,  // 5km for connectivity
                minConnections: 2,
                maxConnections: 15
            });

            edges.forEach(edge => {
                try {
                    graph.addEdge(edge);
                } catch (e) {
                    // Skip duplicate edges
                }
            });

            console.log(`  Generated ${edges.length} edges`);
        }

        // Validate the graph
        console.log('✓ Validating network...');
        const validation = validateNetwork(graph);

        if (validation.valid) {
            console.log('  Network is valid ✓');
        } else {
            console.log(`  Warnings: ${validation.warnings.length}, Errors: ${validation.errors.length}`);
            validation.errors.forEach(e => console.log(`    ⚠ ${e.code}: ${e.message}`));
        }

    } catch (error: any) {
        console.log('  No data files found or error loading:', error.message);
        console.log('  Starting with empty graph. Add data to ./data/ directory.');
    }

    return graph;
}

/**
 * Main server startup
 */
async function main() {
    console.log('\n🗺️  Aloong Navigation System\n');
    console.log('='.repeat(50));

    // Initialize components
    const graph = await initializeGraph();
    const pathfinder = new Pathfinder();
    const learner = new BayesianLearner();

    const stats = graph.getStats();
    console.log(`\n📊 Graph initialized:`);
    console.log(`   Vertices: ${stats.vertexCount}`);
    console.log(`   Edges: ${stats.edgeCount}`);
    console.log(`   Connected: ${graph.isConnected() ? 'Yes' : 'No'}`);

    // Create Express app
    const app = express();
    const httpServer = createServer(app);

    // Configure middleware
    app.use(cors());
    app.use(express.json());

    // Mount API routes
    const apiRouter = createAPIRouter({
        graph,
        pathfinder,
        learner
    });
    app.use('/api/v1', apiRouter);

    // Error handler
    app.use(errorHandler);

    // Setup WebSocket
    const io = new Server(httpServer, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST']
        }
    });

    const wsHandler = new WebSocketHandler(io, graph, pathfinder);

    // Start server
    httpServer.listen(PORT, () => {
        console.log(`\n🚀 Server running on http://localhost:${PORT}`);
        console.log(`   REST API: http://localhost:${PORT}/api/v1`);
        console.log(`   WebSocket: ws://localhost:${PORT}`);
        console.log('\n' + '='.repeat(50));
        console.log('\n📡 Ready for connections!\n');
    });
}

// Run
main().catch(console.error);
