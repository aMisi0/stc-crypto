// web-server.js - Weboldal backend
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const { promisify } = require('util');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

// Adatbázis kapcsolat
const db = new sqlite3.Database('economy.db');
const dbGet = promisify(db.get.bind(db));
const dbAll = promisify(db.all.bind(db));

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// API endpoint - aktuális árfolyam
app.get('/api/price', async (req, res) => {
    try {
        const currentPrice = await dbGet('SELECT price, updated_at FROM crypto_prices ORDER BY updated_at DESC LIMIT 1');
        const previousPrice = await dbGet('SELECT price FROM crypto_prices ORDER BY updated_at DESC LIMIT 1 OFFSET 1');
        
        let change = 0;
        let changePercent = 0;
        
        if (previousPrice) {
            change = currentPrice.price - previousPrice.price;
            changePercent = (change / previousPrice.price) * 100;
        }
        
        res.json({
            price: currentPrice.price,
            change: change,
            changePercent: changePercent,
            lastUpdate: currentPrice.updated_at,
            symbol: 'STC',
            currency: 'USD'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Hiba történt' });
    }
});

// API endpoint - árfolyam története
app.get('/api/history', async (req, res) => {
    try {
        const limit = req.query.limit || 100;
        const history = await dbAll(`
            SELECT price, updated_at 
            FROM crypto_prices 
            ORDER BY updated_at DESC 
            LIMIT ?
        `, [limit]);
        
        res.json(history.reverse());
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Hiba történt' });
    }
});

// API endpoint - statisztikák
app.get('/api/stats', async (req, res) => {
    try {
        const stats = await dbAll(`
            SELECT 
                MIN(price) as min_price,
                MAX(price) as max_price,
                AVG(price) as avg_price,
                COUNT(*) as total_records
            FROM crypto_prices
            WHERE updated_at >= datetime('now', '-24 hours')
        `);
        
        const last24h = await dbAll(`
            SELECT price, updated_at 
            FROM crypto_prices 
            WHERE updated_at >= datetime('now', '-24 hours')
            ORDER BY updated_at
        `);
        
        const firstPrice24h = last24h[0]?.price || stats[0].avg_price;
        const lastPrice24h = last24h[last24h.length - 1]?.price || stats[0].avg_price;
        const change24h = lastPrice24h - firstPrice24h;
        const changePercent24h = (change24h / firstPrice24h) * 100;
        
        res.json({
            min: stats[0].min_price,
            max: stats[0].max_price,
            avg: stats[0].avg_price,
            change24h: change24h,
            changePercent24h: changePercent24h,
            records: stats[0].total_records,
            firstPrice24h: firstPrice24h,
            lastPrice24h: lastPrice24h
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Hiba történt' });
    }
});

// API endpoint - top felhasználók
app.get('/api/top-users', async (req, res) => {
    try {
        const topUsers = await dbAll(`
            SELECT 
                user_id,
                balance,
                stc_balance,
                (balance + (stc_balance * (SELECT price FROM crypto_prices ORDER BY updated_at DESC LIMIT 1))) as total_value
            FROM users
            ORDER BY total_value DESC
            LIMIT 10
        `);
        
        res.json(topUsers);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Hiba történt' });
    }
});

// Főoldal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// WebSocket szerver létrehozása valós idejű frissítésekhez
const server = app.listen(PORT, () => {
    console.log(`🌐 Weboldal elérhető: http://localhost:${PORT}`);
    console.log(`📊 API endpoint: http://localhost:${PORT}/api/price`);
});

// WebSocket csatlakozás
const WebSocket = require('ws');
const wss = new WebSocket.Server({ server });

// Árfolyam változás figyelése és küldése WebSocket-en keresztül
let lastPrice = null;

async function checkPriceChange() {
    const currentPrice = await dbGet('SELECT price, updated_at FROM crypto_prices ORDER BY updated_at DESC LIMIT 1');
    
    if (lastPrice && lastPrice.price !== currentPrice.price) {
        // Árfolyam változott, küldjük minden kliensnek
        const message = JSON.stringify({
            type: 'price_update',
            data: {
                price: currentPrice.price,
                oldPrice: lastPrice.price,
                change: currentPrice.price - lastPrice.price,
                changePercent: ((currentPrice.price - lastPrice.price) / lastPrice.price * 100).toFixed(2),
                timestamp: currentPrice.updated_at
            }
        });
        
        wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(message);
            }
        });
    }
    
    lastPrice = currentPrice;
}

// 5 másodpercenként ellenőrizzük az árfolyam változást
setInterval(checkPriceChange, 5000);

// WebSocket kapcsolat kezelése
wss.on('connection', (ws) => {
    console.log('📡 Új websocket kapcsolat');
    
    // Küldjük az aktuális árfolyamot
    dbGet('SELECT price, updated_at FROM crypto_prices ORDER BY updated_at DESC LIMIT 1').then(price => {
        ws.send(JSON.stringify({
            type: 'current_price',
            data: price
        }));
    });
    
    ws.on('close', () => {
        console.log('📡 Websocket kapcsolat bontva');
    });
});