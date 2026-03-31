// index.js - Módosított verzió random árfolyammal
const { Client, GatewayIntentBits, REST, Routes, Collection } = require('discord.js');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const { promisify } = require('util');

// Bot inicializálása
const client = new Client({ 
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] 
});

// Adatbázis inicializálása
const db = new sqlite3.Database('economy.db');

// Promise wrapper a sqlite3-hoz
const dbGet = promisify(db.get.bind(db));
const dbAll = promisify(db.all.bind(db));
const dbRun = promisify(db.run.bind(db));

// Táblák létrehozása
db.serialize(() => {
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            user_id TEXT PRIMARY KEY,
            balance INTEGER DEFAULT 20000,
            stc_balance REAL DEFAULT 0,
            miner_limit INTEGER DEFAULT 3,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS miners (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT,
            miner_type TEXT,
            price INTEGER,
            stc_per_hour REAL,
            power_consumption INTEGER,
            health INTEGER DEFAULT 100,
            is_broken INTEGER DEFAULT 0,
            purchased_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(user_id)
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS crypto_prices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            price REAL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
});

// Kezdő árfolyam beállítása
db.get('SELECT COUNT(*) as count FROM crypto_prices', (err, row) => {
    if (err) throw err;
    if (row.count === 0) {
        db.run('INSERT INTO crypto_prices (price) VALUES (?)', [1.0]);
    }
});

// Bányász típusok
const minerTypes = {
    'AMD STC Bányász': {
        price: 15000,
        stc_per_hour: 5,
        power_consumption: 150,
        emoji: '🟡'
    },
    'Intel STC Bányász': {
        price: 18000,
        stc_per_hour: 6,
        power_consumption: 120,
        emoji: '🔵'
    },
    'Nvidia STC Bányász': {
        price: 25000,
        stc_per_hour: 10,
        power_consumption: 250,
        emoji: '🟢'
    },
    'AMD GPU Bányász': {
        price: 22000,
        stc_per_hour: 9,
        power_consumption: 220,
        emoji: '🔴'
    }
};

// Parancsok gyűjteménye
client.commands = new Collection();

// Parancsok betöltése
const commands = [];
const commandFiles = fs.readdirSync('./commands').filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const command = require(`./commands/${file}`);
    client.commands.set(command.data.name, command);
    commands.push(command.data.toJSON());
}

// Slash parancsok regisztrálása
const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

client.once('ready', async () => {
    console.log(`${client.user.tag} bejelentkezve!`);
    
    try {
        await rest.put(
            Routes.applicationCommands(client.user.id),
            { body: commands }
        );
        console.log('Slash parancsok sikeresen regisztrálva!');
        
        // Bányászás indítása (óránként)
        setInterval(() => mineAllUsers(), 3600000);
        
        // Véletlenszerű meghibásodások ellenőrzése (30 percenként)
        setInterval(() => checkRandomBreakdowns(), 1800000);
        
        // Random árfolyam változtatás (percenként)
        setInterval(() => changeRandomPrice(), 60000);
        
        console.log('✅ Minden rendszer elindult!');
        console.log('📈 Árfolyam változás: percenként');
        console.log('⛏️ Bányászás: óránként');
        console.log('💥 Meghibásodás: 30 percenként');
        
    } catch (error) {
        console.error(error);
    }
});

// Random árfolyam változtatás
async function changeRandomPrice() {
    const currentPrice = await dbGet('SELECT price FROM crypto_prices ORDER BY updated_at DESC LIMIT 1');
    let newPrice = currentPrice.price;
    
    // Random változás -10% és +15% között
    const changePercent = (Math.random() * 25) - 10; // -10% - +15%
    newPrice = newPrice * (1 + changePercent / 100);
    
    // Biztosítjuk, hogy az ár ne legyen 0 alatt
    newPrice = Math.max(0.01, newPrice);
    // Kerekítés 4 tizedesjegyre
    newPrice = Math.round(newPrice * 10000) / 10000;
    
    // Új ár mentése
    await dbRun('INSERT INTO crypto_prices (price) VALUES (?)', [newPrice]);
    
    // Változás százalékának kiszámítása a kiírásához
    const changePercentDisplay = ((newPrice - currentPrice.price) / currentPrice.price * 100).toFixed(2);
    const changeSymbol = newPrice > currentPrice.price ? '📈' : (newPrice < currentPrice.price ? '📉' : '➡️');
    const changeColor = newPrice > currentPrice.price ? '\x1b[32m' : (newPrice < currentPrice.price ? '\x1b[31m' : '\x1b[33m');
    
    console.log(`${changeSymbol} Árfolyam változás: $${currentPrice.price} → $${newPrice} (${changeColor}${changePercentDisplay}%\x1b[0m)`);
    
    // Opcionális: Értesítés küldése egy adott csatornába (ha be van állítva)
    // await sendPriceNotification(currentPrice.price, newPrice, changePercentDisplay);
}

// Opcionális: Árfolyam értesítés küldése egy csatornába
async function sendPriceNotification(oldPrice, newPrice, changePercent) {
    // Itt megadhatod, hogy melyik csatornába küldje az értesítést
    const NOTIFICATION_CHANNEL_ID = '123456789012345678'; // Állítsd be a csatorna ID-t
    
    try {
        const channel = await client.channels.fetch(NOTIFICATION_CHANNEL_ID);
        if (channel) {
            const changeSymbol = newPrice > oldPrice ? '📈' : (newPrice < oldPrice ? '📉' : '➡️');
            const changeColor = newPrice > oldPrice ? '🟢' : (newPrice < oldPrice ? '🔴' : '🟡');
            
            await channel.send({
                embeds: [{
                    color: newPrice > oldPrice ? 0x00ff00 : (newPrice < oldPrice ? 0xff0000 : 0xffff00),
                    title: `${changeSymbol} STC Árfolyam változás`,
                    description: `Az STC árfolyama megváltozott!`,
                    fields: [
                        { name: 'Régi árfolyam', value: `$${oldPrice}`, inline: true },
                        { name: 'Új árfolyam', value: `$${newPrice}`, inline: true },
                        { name: 'Változás', value: `${changeColor} ${changePercent}%`, inline: true }
                    ],
                    timestamp: new Date(),
                    footer: { text: 'STC Crypto Bot - Árfolyam frissítve' }
                }]
            }).catch(console.error);
        }
    } catch (error) {
        // Csatorna nem található, ne küldjünk értesítést
    }
}

// Bányászás funkció
async function mineAllUsers() {
    const users = await dbAll('SELECT user_id FROM users');
    const currentPrice = await dbGet('SELECT price FROM crypto_prices ORDER BY updated_at DESC LIMIT 1');
    
    console.log(`⛏️ Bányászás indítása... ${users.length} felhasználó`);
    
    for (const user of users) {
        const miners = await dbAll('SELECT * FROM miners WHERE user_id = ? AND is_broken = 0', [user.user_id]);
        
        if (miners.length > 0) {
            let totalSTC = 0;
            let totalPower = 0;
            
            for (const miner of miners) {
                totalSTC += miner.stc_per_hour;
                totalPower += miner.power_consumption;
            }
            
            // Áramszámla számítása
            const bill = (totalPower / 1000) * 0.10;
            
            // Felhasználó adatainak lekérése
            const userData = await dbGet('SELECT balance, stc_balance FROM users WHERE user_id = ?', [user.user_id]);
            
            if (userData.balance >= bill) {
                // Számla levonása
                await dbRun('UPDATE users SET balance = balance - ? WHERE user_id = ?', [bill, user.user_id]);
                
                // STC hozzáadása
                await dbRun('UPDATE users SET stc_balance = stc_balance + ? WHERE user_id = ?', [totalSTC, user.user_id]);
                
                // Privát üzenet küldése
                try {
                    const userObj = await client.users.fetch(user.user_id);
                    if (userObj) {
                        const embed = {
                            color: 0x00ff00,
                            title: '⛏️ Bányászás eredménye',
                            fields: [
                                { name: 'Termelt STC', value: `${totalSTC} STC`, inline: true },
                                { name: 'Áramszámla', value: `$${bill.toFixed(2)}`, inline: true },
                                { name: 'STC árfolyam', value: `$${currentPrice.price}`, inline: true },
                                { name: 'Összes STC', value: `${(userData.stc_balance + totalSTC).toFixed(2)} STC`, inline: true },
                                { name: 'Új egyenleg', value: `$${(userData.balance - bill).toFixed(2)}`, inline: true }
                            ],
                            timestamp: new Date(),
                            footer: { text: 'STC Crypto Bot' }
                        };
                        userObj.send({ embeds: [embed] }).catch(console.error);
                    }
                } catch (error) {
                    console.error(`Nem sikerült üzenetet küldeni ${user.user_id}-nek:`, error);
                }
            } else {
                // Ha nincs elég pénz
                try {
                    const userObj = await client.users.fetch(user.user_id);
                    if (userObj) {
                        userObj.send(`⚠️ **Figyelmeztetés!**\n\nNincs elég pénzed az áramszámla kifizetéséhez! ($${bill.toFixed(2)} szükséges)\nA bányászok nem működnek amíg nem fizetsz!\n\nJelenlegi egyenleged: $${userData.balance}`).catch(console.error);
                    }
                } catch (error) {
                    console.error(`Nem sikerült üzenetet küldeni ${user.user_id}-nek:`, error);
                }
            }
        }
    }
    
    console.log('✅ Bányászás befejezve');
}

// Véletlenszerű meghibásodások ellenőrzése
async function checkRandomBreakdowns() {
    const miners = await dbAll('SELECT * FROM miners WHERE is_broken = 0');
    let brokenCount = 0;
    
    for (const miner of miners) {
        // 10% esély a meghibásodásra
        if (Math.random() < 0.1) {
            await dbRun('UPDATE miners SET is_broken = 1, health = 0 WHERE id = ?', [miner.id]);
            brokenCount++;
            
            try {
                const userObj = await client.users.fetch(miner.user_id);
                if (userObj) {
                    const minerType = minerTypes[miner.miner_type];
                    userObj.send(`💥 **Meghibásodás!**\n\nA ${minerType.emoji} **${miner.miner_type}** meghibásodott!\nA javítási költség: $${(miner.price * 0.3).toFixed(2)}\n\nHasználd a \`/javitas\` parancsot a javításhoz!`).catch(console.error);
                }
            } catch (error) {
                console.error(`Nem sikerült üzenetet küldeni ${miner.user_id}-nek:`, error);
            }
        }
    }
    
    if (brokenCount > 0) {
        console.log(`💥 ${brokenCount} bányász meghibásodott`);
    }
}

// Interakciók kezelése
client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    try {
        await command.execute(interaction, { db, dbGet, dbAll, dbRun }, minerTypes);
    } catch (error) {
        console.error(error);
        await interaction.reply({ content: 'Hiba történt a parancs végrehajtása közben!', ephemeral: true });
    }
});

client.login(process.env.TOKEN);