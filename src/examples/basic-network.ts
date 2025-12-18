/**
 * Example: Basic Landmark Network Creation
 * Demonstrates core functionality of the Aloong navigation system
 */

import { v4 as uuidv4 } from 'uuid';
import { Landmark, SubLandmark } from '../core/models/SpatialAnchor';
import { LandmarkCategory } from '../core/types';
import { Graph } from '../graph/Graph';
import { EdgeGenerator } from '../graph/EdgeGenerator';
import { haversineDistance } from '../core/utils/geo';
import { FileSystemDataLoader } from '../core/data/DataLoader';

/**
 * Main example function
 */
function runExample() {
    console.log('🗺️  Aloong Navigation System - Example\n');
    console.log('='.repeat(60));

    // Create graph
    console.log('\n📊 Creating navigation graph...');
    const graph = new Graph();

    // Load landmarks from file system
    console.log('  Loading landmarks from data directory...');
    const dataLoader = new FileSystemDataLoader('data');
    const landmarks = dataLoader.loadAllLandmarks();

    if (landmarks.length === 0) {
        console.error('❌ No landmarks found in data directory. Please populate data/Nigeria/Lagos/...');
        process.exit(1);
    }

    // Add landmarks to graph
    landmarks.forEach(landmark => {
        graph.addAnchor(landmark);
        console.log(`  ✓ Added landmark: ${landmark.name}`);
    });

    // Generate edges
    console.log('\n🔗 Generating edges with automatic proximity detection...');
    const edgeGenerator = new EdgeGenerator({
        radiusMeters: 15000, // 15km for this demo to ensure connectivity
        minConnections: 2,
        maxConnections: 10
    });

    const allAnchors = graph.getAllAnchors();
    const edges = edgeGenerator.generateEdges(allAnchors);

    edges.forEach(edge => {
        graph.addEdge(edge);
    });

    console.log(`  ✓ Generated ${edges.length} edges`);

    // Display statistics
    console.log('\n📈 Graph Statistics:');
    const stats = graph.getStats();
    console.log(`  • Total vertices: ${stats.vertexCount}`);
    console.log(`  • Total edges: ${stats.edgeCount}`);
    console.log(`  • Primary landmarks: ${stats.landmarkCount}`);
    console.log(`  • Sub-landmarks: ${stats.subLandmarkCount}`);
    console.log(`  • Average degree: ${stats.averageDegree.toFixed(2)}`);
    console.log(`  • Graph connected: ${graph.isConnected() ? 'Yes ✓' : 'No ✗'}`);

    // Show connectivity for each landmark
    console.log('\n🔍 Landmark Connectivity:');
    landmarks.forEach(landmark => {
        const neighbors = graph.getNeighbors(landmark.id);
        const edges = graph.getAdjacentEdges(landmark.id);

        console.log(`\n  ${landmark.name}`);
        console.log(`    Coordinates: ${landmark.coordinates.latitude.toFixed(4)}, ${landmark.coordinates.longitude.toFixed(4)}`);
        console.log(`    Connections: ${neighbors.length}`);

        neighbors.forEach((neighbor, index) => {
            const edge = edges[index];
            const distanceKm = (edge.weights.distance / 1000).toFixed(2);
            const timeMin = (edge.weights.estimatedTime / 60).toFixed(1);

            console.log(`      ${index + 1}. → ${neighbor.name} (${distanceKm}km, ${edge.direction}, ~${timeMin}min walk)`);
        });
    });

    // Demonstrate distance calculation
    console.log('\n📏 Sample Distance Calculations:');
    const airport = landmarks[0];
    const unilag = landmarks[1];
    const distance = haversineDistance(airport.coordinates, unilag.coordinates);

    console.log(`  ${airport.name} ↔ ${unilag.name}`);
    console.log(`  Distance: ${(distance / 1000).toFixed(2)} km`);
    console.log(`  Walking time: ~${(distance / 1.4 / 60).toFixed(0)} minutes`);
    console.log(`  Cycling time: ~${(distance / 5.5 / 60).toFixed(0)} minutes`);
    console.log(`  Driving time: ~${(distance / 13.9 / 60).toFixed(0)} minutes`);

    // Show connected components
    console.log('\n🌐 Connected Components:');
    const components = graph.getConnectedComponents();
    console.log(`  Number of components: ${components.length}`);

    if (components.length === 1) {
        console.log('  ✓ All landmarks are reachable from each other!');
    } else {
        components.forEach((component, index) => {
            console.log(`  Component ${index + 1}: ${component.length} vertices`);
        });
    }

    console.log('\n' + '='.repeat(60));
    console.log('✅ Example completed successfully!\n');
}

// Run the example
try {
    runExample();
} catch (error) {
    console.error('❌ Error running example:', error);
    process.exit(1);
}
