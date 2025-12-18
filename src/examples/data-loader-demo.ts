/**
 * Data Loader Demo
 * Demonstrates loading landmarks from hierarchical folder structure
 */

import { createDataLoader } from '../data/DataLoader';
import { Graph } from '../graph/Graph';
import { generateEdges } from '../graph/EdgeGenerator';

console.log('🗺️  Aloong Data Loader Demo\n');
console.log('='.repeat(70));

// Create data loader pointing to data directory
const dataRoot = './data';
const loader = createDataLoader(dataRoot);

console.log('\n📁 Available States:');
const states = loader.listStates();
states.forEach(state => console.log(`  • ${state}`));

console.log('\n📍 Loading: Nigeria → Lagos → Ikeja → GRA\n');

// Load data from specific geographic path
const { landmarks, subLandmarks, nodes } = loader.loadAllAnchors({
    state: 'Nigeria',
    lga: 'Lagos',
    district: 'Ikeja',
    ward: 'GRA'
});

console.log(`✅ Loaded Data:`);
console.log(`  • ${landmarks.length} landmarks`);
console.log(`  • ${subLandmarks.length} sub-landmarks`);
console.log(`  • ${nodes.length} nodes`);
console.log(`  Total: ${landmarks.length + subLandmarks.length + nodes.length} spatial anchors`);

// Display loaded landmarks
console.log('\n🏛️  Landmarks:');
landmarks.forEach((lm, i) => {
    console.log(`  ${i + 1}. ${lm.name}`);
    console.log(`     Category: ${lm.category}`);
    console.log(`     Prominence: ${lm.prominence}/10`);
    console.log(`     Radius: ${lm.radius}m`);
    console.log(`     Tags: ${lm.semanticTags.join(', ')}`);
    console.log(`     Coordinates: ${lm.coordinates.latitude.toFixed(4)}, ${lm.coordinates.longitude.toFixed(4)}`);
    console.log();
});

console.log('🔷 Sub-Landmarks:');
subLandmarks.forEach((slm, i) => {
    console.log(`  ${i + 1}. ${slm.name}`);
    console.log(`     Category: ${slm.category}`);
    if (slm.parentLandmarkId) {
        const parent = landmarks.find(l => l.id === slm.parentLandmarkId);
        console.log(`     Parent: ${parent ? parent.name : slm.parentLandmarkId}`);
    }
    console.log();
});

console.log('📍 Nodes:');
nodes.forEach((node, i) => {
    console.log(`  ${i + 1}. ${node.name} (${node.nodeType})`);
});

// Build graph
console.log('\n📊 Building Navigation Graph...');
const graph = new Graph();

// Add all anchors
landmarks.forEach(lm => graph.addAnchor(lm));
subLandmarks.forEach(slm => graph.addAnchor(slm));
nodes.forEach(n => graph.addAnchor(n));

// Generate edges (within 5km for this small dataset demo)
const allAnchors = graph.getAllAnchors();
const edges = generateEdges(allAnchors, {
    radiusMeters: 5000,  // 5km to ensure connectivity
    minConnections: 2,
    maxConnections: 10
});

edges.forEach(edge => graph.addEdge(edge));

const stats = graph.getStats();
console.log(`\n✅ Graph Statistics:`);
console.log(`  • Vertices: ${stats.vertexCount}`);
console.log(`  • Edges: ${stats.edgeCount}`);
console.log(`  • Average degree: ${stats.averageDegree.toFixed(2)}`);
console.log(`  • Connected: ${graph.isConnected() ? 'Yes ✓' : 'No ✗'}`);

// Show connectivity
if (landmarks.length > 0) {
    console.log(`\n🔗 Connectivity Example:`);
    const firstLandmark = landmarks[0];
    const neighbors = graph.getNeighbors(firstLandmark.id);

    console.log(`  ${firstLandmark.name} connects to:`);
    neighbors.forEach((neighbor, i) => {
        const edge = graph.getEdgeBetween(firstLandmark.id, neighbor.id)!;
        const distKm = (edge.weights.distance / 1000).toFixed(2);
        console.log(`    ${i + 1}. ${neighbor.name} (${distKm}km, ${edge.direction})`);
    });
}

console.log('\n' + '='.repeat(70));
console.log('✅ Data Loader Demo Complete!\n');
console.log('💡 To add more data:');
console.log('   1. Create folders: data/Nigeria/Lagos/[District]/[Ward]/');
console.log('   2. Add landmarks.json, sub-landmarks.json, nodes.json');
console.log('   3. Run loader.loadAllAnchors({ state, lga, district, ward })');
