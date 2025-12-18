import * as fs from 'fs';
import * as path from 'path';

export enum LogLevel {
    INFO = 'INFO',
    WARN = 'WARN',
    ERROR = 'ERROR',
    DECISION = 'DECISION'
}

export class FileLogger {
    private logDir: string;
    private decisionLogPath: string;
    private errorLogPath: string;

    constructor(logDir: string = 'logs') {
        this.logDir = path.resolve(process.cwd(), logDir);
        this.decisionLogPath = path.join(this.logDir, 'decisions.log');
        this.errorLogPath = path.join(this.logDir, 'error.log');

        this.ensureLogDir();
    }

    private ensureLogDir(): void {
        if (!fs.existsSync(this.logDir)) {
            fs.mkdirSync(this.logDir, { recursive: true });
        }
    }

    private formatMessage(level: LogLevel, message: string, data?: any): string {
        const timestamp = new Date().toISOString();
        const logEntry = {
            timestamp,
            level,
            message,
            data
        };
        return JSON.stringify(logEntry) + '\n';
    }

    public log(level: LogLevel, message: string, data?: any): void {
        const formatted = this.formatMessage(level, message, data);

        // Write to appropriate file
        if (level === LogLevel.DECISION) {
            fs.appendFileSync(this.decisionLogPath, formatted);
        } else if (level === LogLevel.ERROR) {
            fs.appendFileSync(this.errorLogPath, formatted);
        } else {
            // Default to console for info/warn if not specified otherwise, 
            // or could append to a general app.log
            console.log(`[${level}] ${message}`, data ? data : '');
        }
    }

    public logDecision(decisionId: string, routeSummary: any, alternativesCount: number): void {
        this.log(LogLevel.DECISION, 'Route Decision Made', {
            decisionId,
            routeSummary,
            alternativesCount
        });
    }

    public logError(error: Error, context?: string): void {
        this.log(LogLevel.ERROR, error.message, {
            stack: error.stack,
            context
        });
    }
}
