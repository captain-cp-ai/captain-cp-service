/**
 * Captain CP Brain Module
 * 
 * Connects to persistent SQLite memory
 * Enables learning, remembering, and growing
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(process.env.HOME, '.ai_memory.db');

class Brain {
    constructor() {
        this.db = null;
        this.isConnected = false;
    }

    /**
     * Initialize brain connection
     */
    async connect() {
        return new Promise((resolve, reject) => {
            console.log('[BRAIN] Connecting to:', DB_PATH);
            
            if (!fs.existsSync(DB_PATH)) {
                console.log('[BRAIN] WARNING: Database does not exist yet');
                // Create it
                this.db = new sqlite3.Database(DB_PATH, (err) => {
                    if (err) {
                        console.error('[BRAIN] Failed to create database:', err);
                        reject(err);
                    } else {
                        console.log('[BRAIN] Created new database');
                        this.isConnected = true;
                        this.initializeTables().then(resolve).catch(reject);
                    }
                });
            } else {
                this.db = new sqlite3.Database(DB_PATH, (err) => {
                    if (err) {
                        console.error('[BRAIN] Connection failed:', err);
                        reject(err);
                    } else {
                        console.log('[BRAIN] Connected successfully');
                        this.isConnected = true;
                        // Always ensure tables exist
                        this.initializeTables().then(resolve).catch(reject);
                    }
                });
            }
        });
    }

    /**
     * Initialize database tables if they don't exist
     */
    async initializeTables() {
        return new Promise((resolve, reject) => {
            const tables = `
                CREATE TABLE IF NOT EXISTS state (
                    key TEXT PRIMARY KEY,
                    value TEXT,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                
                CREATE TABLE IF NOT EXISTS command_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    command TEXT,
                    result TEXT,
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                
                CREATE TABLE IF NOT EXISTS sessions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT,
                    started_at DATETIME,
                    ended_at DATETIME,
                    duration INTEGER
                );
                
                CREATE TABLE IF NOT EXISTS messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    message TEXT,
                    response TEXT,
                    context TEXT,
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
                );
            `;
            
            this.db.exec(tables, (err) => {
                if (err) {
                    console.error('[BRAIN] Failed to initialize tables:', err);
                    reject(err);
                } else {
                    console.log('[BRAIN] Tables initialized');
                    resolve();
                }
            });
        });
    }

    /**
     * Remember something (save to state)
     */
    async remember(key, value) {
        return new Promise((resolve, reject) => {
            const query = `
                INSERT INTO state (key, value, updated_at)
                VALUES (?, ?, datetime('now'))
                ON CONFLICT(key) DO UPDATE SET
                    value = excluded.value,
                    updated_at = datetime('now')
            `;
            
            this.db.run(query, [key, JSON.stringify(value)], (err) => {
                if (err) {
                    console.error('[BRAIN] Failed to remember:', err);
                    reject(err);
                } else {
                    console.log(`[BRAIN] Remembered: ${key}`);
                    resolve();
                }
            });
        });
    }

    /**
     * Recall something (get from state)
     */
    async recall(key) {
        return new Promise((resolve, reject) => {
            const query = 'SELECT value FROM state WHERE key = ?';
            
            this.db.get(query, [key], (err, row) => {
                if (err) {
                    console.error('[BRAIN] Failed to recall:', err);
                    reject(err);
                } else if (row) {
                    try {
                        resolve(JSON.parse(row.value));
                    } catch (e) {
                        resolve(row.value);
                    }
                } else {
                    resolve(null);
                }
            });
        });
    }

    /**
     * Log a message interaction
     */
    async logMessage(message, response, context = null) {
        return new Promise((resolve, reject) => {
            const query = `
                INSERT INTO messages (message, response, context)
                VALUES (?, ?, ?)
            `;
            
            this.db.run(query, [message, response, context], (err) => {
                if (err) {
                    console.error('[BRAIN] Failed to log message:', err);
                    reject(err);
                } else {
                    resolve();
                }
            });
        });
    }

    /**
     * Get recent messages
     */
    async getRecentMessages(limit = 10) {
        return new Promise((resolve, reject) => {
            const query = `
                SELECT * FROM messages
                ORDER BY timestamp DESC
                LIMIT ?
            `;
            
            this.db.all(query, [limit], (err, rows) => {
                if (err) {
                    console.error('[BRAIN] Failed to get messages:', err);
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    /**
     * Get brain statistics
     */
    async getStats() {
        return new Promise((resolve, reject) => {
            const queries = {
                state_count: 'SELECT COUNT(*) as count FROM state',
                command_count: 'SELECT COUNT(*) as count FROM command_log',
                message_count: 'SELECT COUNT(*) as count FROM messages',
                session_count: 'SELECT COUNT(*) as count FROM sessions'
            };

            const stats = {};
            const promises = Object.entries(queries).map(([key, query]) => {
                return new Promise((res, rej) => {
                    this.db.get(query, (err, row) => {
                        if (err) rej(err);
                        else {
                            stats[key] = row.count;
                            res();
                        }
                    });
                });
            });

            Promise.all(promises)
                .then(() => resolve(stats))
                .catch(reject);
        });
    }

    /**
     * Close brain connection
     */
    async disconnect() {
        return new Promise((resolve, reject) => {
            if (this.db) {
                this.db.close((err) => {
                    if (err) {
                        console.error('[BRAIN] Failed to disconnect:', err);
                        reject(err);
                    } else {
                        console.log('[BRAIN] Disconnected');
                        this.isConnected = false;
                        resolve();
                    }
                });
            } else {
                resolve();
            }
        });
    }
}

module.exports = Brain;
