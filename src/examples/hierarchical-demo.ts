import { FileSystemDataLoader } from '../core/data/DataLoader';
import { FileLogger, LogLevel } from '../logging/FileLogger';

async function runDemo() {
    console.log('Starting Hierarchical Data & Logging Demo...');

    // 1. Initialize Logger
    const logger = new FileLogger('logs');
    logger.log(LogLevel.INFO, 'Demo started');

    // 2. Initialize Data Loader
    const dataLoader = new FileSystemDataLoader('data');

    // 3. Load Landmarks
    console.log('Loading landmarks from data directory...');
    const landmarks = dataLoader.loadAllLandmarks();

    console.log(`Loaded ${landmarks.length} landmarks.`);
    logger.log(LogLevel.INFO, `Loaded ${landmarks.length} landmarks`);

    if (landmarks.length > 0) {
        console.log('Sample Landmark:', JSON.stringify(landmarks[0], null, 2));
    } else {
        console.error('No landmarks found! Check data directory.');
    }

    // 4. Test Decision Logging
    logger.logDecision('demo-decision-1', {
        origin: 'gra-isaac-john-junction',
        destination: 'gra-general-hospital',
        selectedRoute: 'route-a'
    }, 2);

    console.log('Demo completed. Check logs/ directory for output.');
}

runDemo().catch(console.error);
