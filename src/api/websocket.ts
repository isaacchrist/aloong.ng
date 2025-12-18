/**
 * WebSocket Handler
 * Real-time route tracking and updates
 */

import { Server, Socket } from 'socket.io';
import { Graph } from '../graph/Graph';
import { Pathfinder } from '../pathfinding/Pathfinder';
import { globalDecisionLogger } from '../logging/DecisionLogger';
import { Coordinates, TransportMode } from '../core/types';
import { Route } from '../core/models/Route';
import { haversineDistance } from '../core/utils/geo';

/**
 * Active route tracking session
 */
interface TrackingSession {
    socketId: string;
    routeId: string;
    route: Route;
    currentPosition: Coordinates;
    lastUpdate: Date;
    transportMode: TransportMode;
    deviationThreshold: number;  // meters
}

/**
 * WebSocket event types
 */
export enum WSEvents {
    // Client to Server
    START_TRACKING = 'start_tracking',
    LOCATION_UPDATE = 'location_update',
    STOP_TRACKING = 'stop_tracking',

    // Server to Client
    ROUTE_PROGRESS = 'route_progress',
    ROUTE_DEVIATION = 'route_deviation',
    NEXT_WAYPOINT = 'next_waypoint',
    ARRIVAL = 'arrival',
    ERROR = 'error'
}

/**
 * WebSocket handler class
 */
export class WebSocketHandler {
    private io: Server;
    private graph: Graph;
    private pathfinder: Pathfinder;
    private sessions: Map<string, TrackingSession> = new Map();

    constructor(io: Server, graph: Graph, pathfinder: Pathfinder) {
        this.io = io;
        this.graph = graph;
        this.pathfinder = pathfinder;

        this.setupHandlers();
    }

    /**
     * Sets up WebSocket event handlers
     */
    private setupHandlers(): void {
        this.io.on('connection', (socket: Socket) => {
            console.log(`Client connected: ${socket.id}`);

            // Start tracking a route
            socket.on(WSEvents.START_TRACKING, (data) => {
                this.handleStartTracking(socket, data);
            });

            // Location update
            socket.on(WSEvents.LOCATION_UPDATE, (data) => {
                this.handleLocationUpdate(socket, data);
            });

            // Stop tracking
            socket.on(WSEvents.STOP_TRACKING, () => {
                this.handleStopTracking(socket);
            });

            // Disconnect
            socket.on('disconnect', () => {
                this.handleDisconnect(socket);
            });
        });
    }

    /**
     * Handles start tracking request
     */
    private handleStartTracking(socket: Socket, data: {
        routeId: string;
        route: any;
        currentPosition: Coordinates;
        transportMode?: string;
        deviationThreshold?: number;
    }): void {
        try {
            const session: TrackingSession = {
                socketId: socket.id,
                routeId: data.routeId,
                route: data.route,  // Would deserialize Route from JSON
                currentPosition: data.currentPosition,
                lastUpdate: new Date(),
                transportMode: (data.transportMode || 'walking') as TransportMode,
                deviationThreshold: data.deviationThreshold || 50  // 50m default
            };

            this.sessions.set(socket.id, session);

            socket.emit(WSEvents.ROUTE_PROGRESS, {
                routeId: data.routeId,
                status: 'tracking_started',
                message: 'Route tracking started'
            });

            console.log(`Tracking started for route ${data.routeId}`);

        } catch (error: any) {
            socket.emit(WSEvents.ERROR, {
                message: error.message
            });
        }
    }

    /**
     * Handles location update from client
     */
    private handleLocationUpdate(socket: Socket, data: {
        coordinates: Coordinates;
        timestamp?: string;
        accuracy?: number;
        speed?: number;
    }): void {
        const session = this.sessions.get(socket.id);

        if (!session) {
            socket.emit(WSEvents.ERROR, {
                message: 'No active tracking session'
            });
            return;
        }

        // Update session
        session.currentPosition = data.coordinates;
        session.lastUpdate = new Date();

        // Check for deviation from route
        const deviationInfo = this.checkDeviation(session, data.coordinates);

        if (deviationInfo.isDeviated) {
            // Trigger reroute
            this.handleDeviation(socket, session, data.coordinates);
        } else {
            // Send progress update
            socket.emit(WSEvents.ROUTE_PROGRESS, {
                routeId: session.routeId,
                currentPosition: data.coordinates,
                nearestWaypoint: deviationInfo.nearestWaypoint,
                distanceToWaypoint: deviationInfo.distanceToWaypoint,
                estimatedTimeRemaining: deviationInfo.estimatedTimeRemaining,
                progressPercent: deviationInfo.progressPercent
            });

            // Check for next waypoint notification
            if (deviationInfo.distanceToWaypoint < 100) {
                socket.emit(WSEvents.NEXT_WAYPOINT, {
                    waypoint: deviationInfo.nearestWaypoint,
                    distance: deviationInfo.distanceToWaypoint,
                    instruction: deviationInfo.instruction
                });
            }

            // Check for arrival
            if (deviationInfo.isArrived) {
                socket.emit(WSEvents.ARRIVAL, {
                    routeId: session.routeId,
                    message: 'You have arrived at your destination!'
                });

                this.sessions.delete(socket.id);
            }
        }
    }

    /**
     * Checks if user has deviated from route
     */
    private checkDeviation(session: TrackingSession, position: Coordinates): {
        isDeviated: boolean;
        nearestWaypoint: any;
        distanceToWaypoint: number;
        distanceFromRoute: number;
        estimatedTimeRemaining: number;
        progressPercent: number;
        isArrived: boolean;
        instruction?: string;
    } {
        // Simplified implementation
        // Full implementation would:
        // 1. Find nearest segment of route
        // 2. Calculate perpendicular distance to segment
        // 3. Determine progress along route
        // 4. Check arrival at destination

        const route = session.route;
        const destination = route.destination;

        const distanceToDest = haversineDistance(position, destination.coordinates);
        const isArrived = distanceToDest < 30; // 30m arrival threshold

        // For now, return simplified data
        return {
            isDeviated: false,
            nearestWaypoint: null,
            distanceToWaypoint: distanceToDest,
            distanceFromRoute: 0,
            estimatedTimeRemaining: distanceToDest / 1.4, // Walking speed
            progressPercent: 50, // Placeholder
            isArrived,
            instruction: 'Continue on route'
        };
    }

    /**
     * Handles route deviation and triggers reroute
     */
    private handleDeviation(
        socket: Socket,
        session: TrackingSession,
        currentPosition: Coordinates
    ): void {
        // Find nearest anchor
        const anchors = this.graph.getAllAnchors();
        let nearestAnchor = anchors[0];
        let minDistance = Infinity;

        for (const anchor of anchors) {
            const distance = haversineDistance(currentPosition, anchor.coordinates);
            if (distance < minDistance) {
                minDistance = distance;
                nearestAnchor = anchor;
            }
        }

        // Reroute from current position
        const result = this.pathfinder.findRoute(
            nearestAnchor,
            session.route.destination,
            this.graph
        );

        if (result.success && result.route) {
            // Log reroute decision
            globalDecisionLogger.logReroute(
                session.route,
                result.route,
                'User deviated from original route'
            );

            // Update session with new route
            session.route = result.route;
            session.routeId = result.route.id;

            socket.emit(WSEvents.ROUTE_DEVIATION, {
                message: 'You have deviated from the route. Recalculating...',
                newRoute: result.route.toJSON(),
                explanation: 'New route calculated from your current position'
            });
        } else {
            socket.emit(WSEvents.ERROR, {
                message: 'Unable to find alternative route'
            });
        }
    }

    /**
     * Handles stop tracking request
     */
    private handleStopTracking(socket: Socket): void {
        this.sessions.delete(socket.id);
        console.log(`Tracking stopped for socket ${socket.id}`);
    }

    /**
     * Handles client disconnect
     */
    private handleDisconnect(socket: Socket): void {
        this.sessions.delete(socket.id);
        console.log(`Client disconnected: ${socket.id}`);
    }

    /**
     * Gets active session count
     */
    getActiveSessionCount(): number {
        return this.sessions.size;
    }
}
