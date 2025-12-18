# Aloong Navigation System

A revolutionary **probabilistic landmark-based route prediction system** that models geographic space through semantic waypoints rather than continuous coordinates.

## 🌟 Features

- **Semantic Spatial Representation**: Navigate using human-recognizable landmarks instead of abstract coordinates
- **Hierarchical Multi-Resolution**: Adaptive precision from coarse vehicular routing to millimeter pedestrian guidance
- **Probabilistic Inference**: Bayesian learning from real-world observations with uncertainty quantification
- **Transparent Decision-Making**: Comprehensive logging explains every routing choice
- **Real-Time Adaptive Intelligence**: Dynamic rerouting with explanations
- **Mobile-Optimized**: Designed for resource-constrained devices

## 📋 Prerequisites

Before installing, ensure you have:

- **Node.js** (v18.0.0 or higher)  
  Download from: [https://nodejs.org/](https://nodejs.org/)

- **MongoDB** (v5.0 or higher)  
  Download from: [https://www.mongodb.com/try/download/community](https://www.mongodb.com/try/download/community)

- **npm** (v9.0.0 or higher) - comes with Node.js

Verify installations:
```bash
node --version
npm --version
mongod --version
```

## 🚀 Installation

1. **Clone or navigate to the project directory**

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment**:
   ```bash
   # Copy the example environment file
   copy .env.example .env
   
   # Edit .env with your configuration
   # Minimum required: MONGODB_URI
   ```

4. **Start MongoDB**:
   ```bash
   # Windows (if MongoDB is installed as a service, it may already be running)
   net start MongoDB
   
   # Or run manually
   mongod --dbpath C:\path\to\data
   ```

## 🏃 Running the Application

### Development Mode
```bash
npm run dev
```
The server will start on `http://localhost:3000` with hot-reload enabled.

### Build for Production
```bash
npm run build
npm start
```

### Running Tests
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run integration tests
npm run test:integration

# Run performance benchmarks
npm run benchmark
```

## 📁 Project Structure

```
aloong-ng/
├── src/
│   ├── core/              # Core data models and utilities
│   │   ├── models/        # SpatialAnchor, Edge, Route, GeographicEntity
│   │   ├── utils/         # Geospatial functions, QuadTree spatial index
│   │   └── types.ts       # TypeScript type definitions
│   ├── graph/             # Graph construction and management
│   │   ├── Graph.ts       # Graph data structure
│   │   └── EdgeGenerator.ts  # Automatic edge generation
│   ├── pathfinding/       # Route planning algorithms (coming soon)
│   ├── learning/          # Bayesian learning (coming soon)
│   ├── api/               # REST API and WebSocket endpoints (coming soon)
│   ├── db/                # Database schemas and repositories (coming soon)
│   ├── config/            # Configuration management
│   └── server.ts          # Application entry point (coming soon)
├── __tests__/             # Test files
├── package.json
├── tsconfig.json
└── README.md
```

##  API Overview (Coming Soon)

### Route Planning
```http
POST /api/v1/routes/plan
Content-Type: application/json

{
  "origin": { "latitude": 6.5244, "longitude": 3.3792 },
  "destination": { "latitude": 6.4541, "longitude": 3.3947 },
  "transportMode": "walking"
}
```

### Real-Time Tracking
```javascript
// WebSocket connection
const socket = io('ws://localhost:3000');

socket.emit('location_update', {
  coordinates: { latitude: 6.5244, longitude: 3.3792 },
  timestamp: new Date()
});

socket.on('route_deviation', (data) => {
  console.log('Rerouting:', data.explanation);
});
```

## 🧪 Development

### Code Style
```bash
# Run linter
npm run lint

# Format code
npm run format
```

### TypeScript Compilation
```bash
# Type checking
npm run build

# Watch mode
npm run dev
```

## 📚 Documentation

- [Project Overview](../.gemini/antigravity/brain/29bf1a81-b40b-4a0f-bdcb-22cd40230851/project_overview.md) - Vision and architecture
- [Technical Specification](../.gemini/antigravity/brain/29bf1a81-b40b-4a0f-bdcb-22cd40230851/technical_specification.md) - Detailed implementation specs
- [Implementation Plan](../.gemini/antigravity/brain/29bf1a81-b40b-4a0f-bdcb-22cd40230851/implementation_plan.md) - Development roadmap

## 🤝 Contributing

This project is currently in active development. Core components completed:

- ✅ Core data models (SpatialAnchor, Edge, Route)
- ✅ Geospatial utilities (Haversine, cardinal directions)
- ✅ QuadTree spatial index
- ✅ Graph construction with automatic edge generation
- 🚧 Probabilistic A* pathfinding (in progress)
- 🚧 Bayesian learning engine (in progress)
- 🚧 REST API and WebSocket real-time updates (in progress)

## 📝 License

MIT License

## 🙋 Support

For questions or issues, please refer to the technical documentation or create an issue in the project repository.

---

**Built with TypeScript, Node.js, MongoDB, and Socket.io**
