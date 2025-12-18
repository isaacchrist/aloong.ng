# Aloong Data Structure

This directory contains the hierarchical geographic data for the Aloong navigation system.

## Folder Structure

```
data/
└── [State]/                      # e.g., Nigeria
    └── [LGA]/                    # Local Government Area, e.g., Lagos
        └── [District]/           # e.g., Ikeja
            └── [Ward]/           # e.g., GRA (Government Reserved Area)
                ├── [Street]/     # Optional: street-level organization
                │   └── [Estate]/ # Optional: estate/community level
                ├── landmarks.json
                ├── sub-landmarks.json
                └── nodes.json
```

## File Formats

### landmarks.json

Contains primary landmarks (Tier 1) - major infrastructure, prominent buildings, cultural sites.

```json
[
  {
    "id": "unique-id",
    "name": "Landmark Name",
    "latitude": 6.5244,
    "longitude": 3.3792,
    "category": "infrastructure",
    "prominence": 8,
    "radius": 1500,
    "semanticTags": ["tag1", "tag2"],
    "verified": true,
    "address": "Full address",
    "metadata": {
      "customField": "value"
    }
  }
]
```

**Fields:**
- `id` (required): Unique identifier
- `name` (required): Human-readable name
- `latitude` (required): WGS84 decimal degrees
- `longitude` (required): WGS84 decimal degrees
- `category` (required): One of: `infrastructure`, `building`, `cultural`, `natural`, `commercial`, `residential`, `service`
- `prominence` (optional, default: 5): Importance score 1-10
- `radius` (optional, default: 1500): Influence radius in meters
- `semanticTags` (optional): Descriptive tags
- `verified` (optional, default: false): Crowdsource verification status
- `address` (optional): Textual address
- `metadata` (optional): Extensible custom data

### sub-landmarks.json

Contains sub-landmarks (Tier 2) - intermediate waypoints for resolution enhancement.

```json
[
  {
    "id": "unique-id",
    "name": "Sub-Landmark Name",
    "latitude": 6.5244,
    "longitude": 3.3792,
    "category": "infrastructure",
    "parentLandmarkId": "parent-landmark-id",
    "address": "Full address",
    "metadata": {}
  }
]
```

### nodes.json

Contains nodes (Tier 3) - fine-grained waypoints for high-precision navigation.

```json
[
  {
    "id": "unique-id",
    "name": "Node Name",
    "latitude": 6.5244,
    "longitude": 3.3792,
    "nodeType": "intersection",
    "parentSubLandmarkId": "parent-sublm-id",
    "metadata": {}
  }
]
```

**nodeType values:**
- `intersection`: Road junctions
- `corner`: Street corners
- `entrance`: Building/facility entrances
- `path_junction`: Pathway intersections
- `feature`: Distinctive features (trees, poles, signs)

## Data Management

### Adding New Data

1. Navigate to the appropriate geographic directory
2. Edit the corresponding JSON file (landmarks.json, sub-landmarks.json, or nodes.json)
3. Ensure all required fields are present
4. Validate JSON syntax
5. Reload the data using `DataLoader`

### Loading Data

```typescript
import { createDataLoader } from './src/data/DataLoader';

const loader = createDataLoader('./data');

// Load specific region
const { landmarks, subLandmarks, nodes } = loader.loadAllAnchors({
  state: 'Nigeria',
  lga: 'Lagos',
  district: 'Ikeja',
  ward: 'GRA'
});

// Load entire state recursively
const allData = loader.loadStateRecursive('Nigeria');

// List available regions
const states = loader.listStates();
const lgas = loader.listLGAs('Nigeria');
```

## Best Practices

1. **IDs**: Use UUIDs or meaningful prefixed IDs (e.g., `landmark-lagos-001`)
2. ** Coordinates**: Always use WGS84 decimal degrees format
3. **Verification**: Mark `verified: true` only for manually curated/verified landmarks
4. **Metadata**: Use metadata for extensibility without breaking schema
5. **Parent References**: Always reference parent IDs for hierarchical relationships
6. **Categories**: Use consistent category values across all landmarks

## Example: Complete Geographic Hierarchy

```
data/Nigeria/Lagos/Ikeja/GRA/
├── landmarks.json          # 3 major landmarks
├── sub-landmarks.json      # 3 intermediate waypoints
└── nodes.json              # 3 fine-grained nodes
```

This structure naturally partitions data and enables efficient loading - only load the districts relevant to the current navigation task!
