/**
 * Simple Demo - Demonstrates Core Aloong Functionality
 * This bypasses TypeScript strict checks for a quick demonstration
 */

const { v4: uuidv4 } = require('uuid');

// Simple Landmark class
class Landmark {
    constructor(id, name, lat, lon) {
        this.id = id;
        this.name = name;
        this.latitude = lat;
        this.longitude = lon;
    }
}

// Haversine distance function
function haversineDistance(coord1, coord2) {
    const R = 6371000; // Earth radius in meters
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

// Sample Lagos landmarks
const landmarks = [
    new Landmark(uuidv4(), 'Murtala Muhammed Airport', 6.5774, 3.3213),
    new Landmark(uuidv4(), 'University of Lagos', 6.5158, 3.3895),
    new Landmark(uuidv4(), 'Victoria Island', 6.4281, 3.4219),
    new Landmark(uuidv4(), 'National Stadium', 6.4997, 3.3673),
    new Landmark(uuidv4(), 'Ikeja City Mall', 6.6133, 3.3588)
];

console.log('🗺️  Aloong Navigation System - Simple Demo\n');
console.log('='.repeat(60));

console.log('\n📍 Landmarks in Lagos:');
landmarks.forEach((lm, i) => {
    console.log(`  ${i + 1}. ${lm.name}`);
    console.log(`     Coordinates: ${lm.latitude.toFixed(4)}, ${lm.longitude.toFixed(4)}`);
});

console.log('\n📏 Distance Calculations:');
const airport = landmarks[0];
const unilag = landmarks[1];
const distance = haversineDistance(airport, unilag);

console.log(`\n  ${airport.name} ↔ ${unilag.name}`);
console.log(`  Distance: ${(distance / 1000).toFixed(2)} km`);
console.log(`  Walking time (~1.4 m/s): ~${Math.round(distance / 1.4 / 60)} minutes`);
console.log(`  Cycling time (~5.5 m/s): ~${Math.round(distance / 5.5 / 60)} minutes`);
console.log(`  Driving time (~13.9 m/s): ~${Math.round(distance / 13.9 / 60)} minutes`);

console.log('\n📊 All Pairwise Distances:');
for (let i = 0; i < landmarks.length; i++) {
    for (let j = i + 1; j < landmarks.length; j++) {
        const dist = haversineDistance(landmarks[i], landmarks[j]);
        console.log(`  ${landmarks[i].name} ↔ ${landmarks[j].name}: ${(dist / 1000).toFixed(2)} km`);
    }
}

console.log('\n' + '='.repeat(60));
console.log('✅ Demo completed successfully!\n');
console.log('💡 The full TypeScript system with Graph, EdgeGenerator,');
console.log('   and probabilistic pathfinding is implemented in src/');
console.log('   but requires TypeScript setup to be fully configured.');
