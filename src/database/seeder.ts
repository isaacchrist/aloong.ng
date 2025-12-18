/**
 * Database Seeder
 * Populates MongoDB with initial training data for Lagos landmarks
 */

import { v4 as uuidv4 } from 'uuid';
import { connectDatabase, disconnectDatabase } from './connection';
import { LandmarkModel, EdgeModel, ObservationModel } from './schemas';
import { FileSystemDataLoader } from '../core/data/DataLoader';
import { haversineDistance } from '../core/utils/geo';
import { getCardinalDirection } from '../core/utils/geo';

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Generate simulated observations for training
 */
function generateObservations(edgeId: string, distance: number, count: number): any[] {
    const observations = [];
    const baseSpeed = 1.4;  // Walking speed m/s
    const baseTime = distance / baseSpeed;

    for (let i = 0; i < count; i++) {
        // Add realistic variance
        const variance = (Math.random() - 0.5) * 0.3;  // ±15% variance
        const observedTime = baseTime * (1 + variance);

        // Random conditions
        const hour = Math.floor(Math.random() * 24);
        const dayOfWeek = Math.floor(Math.random() * 7);
        const isRushHour = (hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19);

        // Rush hour adds 20-40% more time
        const rushHourFactor = isRushHour ? 1 + Math.random() * 0.4 + 0.2 : 1;

        observations.push({
            edgeId,
            observedTime: observedTime * rushHourFactor,
            transportMode: Math.random() > 0.3 ? 'walking' : (Math.random() > 0.5 ? 'driving' : 'cycling'),
            timestamp: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),  // Last 30 days
            conditions: {
                weather: ['clear', 'cloudy', 'rainy'][Math.floor(Math.random() * 3)],
                trafficLevel: ['low', 'medium', 'high'][Math.floor(Math.random() * 3)],
                dayOfWeek,
                hourOfDay: hour,
                isRushHour
            },
            valid: true
        });
    }

    return observations;
}

// ============================================
// SEEDING FUNCTIONS
// ============================================

export async function seedDatabase(): Promise<{
    landmarks: number;
    edges: number;
    observations: number;
}> {
    console.log('\n🌱 Seeding database with Lagos navigation data...\n');

    // Clear existing data
    console.log('  Clearing existing data...');
    await LandmarkModel.deleteMany({});
    await EdgeModel.deleteMany({});
    await ObservationModel.deleteMany({});

    // Load landmarks from file system
    console.log('  Loading landmarks from data directory...');
    const dataLoader = new FileSystemDataLoader('data');
    const allLandmarks = dataLoader.loadAllLandmarks();

    if (allLandmarks.length === 0) {
        console.warn('  ⚠️ No landmarks found in data directory. Please populate data/Nigeria/Lagos/...');
        return { landmarks: 0, edges: 0, observations: 0 };
    }

    // Map to Mongoose model format
    const landmarkDocs = allLandmarks.map(l => {
        // We know these are Landmarks because DataLoader maps them to Landmark class
        // But we need to handle potential other types if we expand later
        const isLandmark = l.type === 'landmark';

        return {
            anchorId: l.id,
            name: l.name,
            type: l.type,
            category: (l as any).category, // Cast to any or specific interface if needed
            coordinates: l.coordinates,
            prominence: (l as any).prominence,
            radius: (l as any).radius,
            semanticTags: (l as any).semanticTags || (l as any).tags,
            verified: (l as any).verified,
            geographic: { state: 'Lagos', lga: 'Ikeja', district: 'GRA' }
        };
    });

    await LandmarkModel.insertMany(landmarkDocs);
    console.log(`    ✓ ${allLandmarks.length} landmarks inserted`);

    // Generate and insert edges
    console.log('  Generating edges...');
    const edges: any[] = [];
    const EDGE_RADIUS = 2000;  // 2km for local connectivity

    for (let i = 0; i < allLandmarks.length; i++) {
        for (let j = i + 1; j < allLandmarks.length; j++) {
            const from = allLandmarks[i];
            const to = allLandmarks[j];
            const distance = haversineDistance(from.coordinates, to.coordinates);

            if (distance <= EDGE_RADIUS) {
                const direction = getCardinalDirection(from.coordinates, to.coordinates);
                const walkingSpeed = 1.4;

                edges.push({
                    edgeId: uuidv4(),
                    fromAnchorId: from.id,
                    toAnchorId: to.id,
                    direction,
                    weights: {
                        distance,
                        estimatedTime: distance / walkingSpeed,
                        timeVariance: 100,
                        reliability: 0.5
                    },
                    traversable: true,
                    observationCount: 0
                });
            }
        }
    }

    await EdgeModel.insertMany(edges);
    console.log(`    ✓ ${edges.length} edges generated`);

    // Generate training observations
    console.log('  Generating training observations...');
    let totalObservations = 0;

    for (const edge of edges) {
        // Generate 10-50 observations per edge
        const obsCount = Math.floor(Math.random() * 40) + 10;
        const observations = generateObservations(edge.edgeId, edge.weights.distance, obsCount);

        await ObservationModel.insertMany(observations);
        totalObservations += observations.length;

        // Update edge with observation count and learned values
        const times = observations.map(o => o.observedTime);
        const mean = times.reduce((a, b) => a + b, 0) / times.length;
        const variance = times.reduce((sum, t) => sum + Math.pow(t - mean, 2), 0) / times.length;

        // Sigmoid reliability based on observation count
        const reliability = 1 / (1 + Math.exp(-0.1 * (obsCount - 10)));

        await EdgeModel.updateOne(
            { edgeId: edge.edgeId },
            {
                $set: {
                    'weights.estimatedTime': mean,
                    'weights.timeVariance': variance,
                    'weights.reliability': reliability,
                    observationCount: obsCount
                }
            }
        );
    }

    console.log(`    ✓ ${totalObservations} observations generated`);

    console.log('\n✅ Database seeding complete!\n');

    return {
        landmarks: allLandmarks.length,
        edges: edges.length,
        observations: totalObservations
    };
}

/**
 * Get database statistics
 */
export async function getDatabaseStats(): Promise<{
    landmarks: number;
    edges: number;
    observations: number;
    avgObservationsPerEdge: number;
}> {
    const landmarks = await LandmarkModel.countDocuments();
    const edges = await EdgeModel.countDocuments();
    const observations = await ObservationModel.countDocuments();

    return {
        landmarks,
        edges,
        observations,
        avgObservationsPerEdge: edges > 0 ? Math.round(observations / edges) : 0
    };
}

// ============================================
// CLI EXECUTION
// ============================================

async function main() {
    try {
        await connectDatabase();
        const stats = await seedDatabase();

        console.log('📊 Final Statistics:');
        console.log(`   Landmarks: ${stats.landmarks}`);
        console.log(`   Edges: ${stats.edges}`);
        console.log(`   Observations: ${stats.observations}`);
        console.log(`   Avg per edge: ${Math.round(stats.observations / stats.edges)}`);

        await disconnectDatabase();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

// Run if executed directly
if (require.main === module) {
    main();
}
