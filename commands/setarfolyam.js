// commands/set_arfolyam_csatorna.js - Árfolyam csatorna beállítása
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

const OWNER_ID = '123456789012345678'; // <- Cseréld ki a saját ID-dra!

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setarfolyam')
        .setDescription('[ADMIN] Beállítja, hogy melyik csatornába küldje az árfolyam frissítéseket')
        .addChannelOption(option =>
            option.setName('csatorna')
                .setDescription('A csatorna, ahová az árfolyam kerüljön')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('üzenet_id')
                .setDescription('Ha már van egy üzenet, amit frissíteni szeretnél (opcionális)')
                .setRequired(false)),
    
    async execute(interaction, db, minerTypes) {
        if (interaction.user.id !== OWNER_ID) {
            return interaction.reply({ 
                content: '❌ **Hozzáférés megtagadva!**\nCsak a bot tulajdonosa használhatja ezt a parancsot.', 
                ephemeral: true 
            });
        }
        
        const channel = interaction.options.getChannel('csatorna');
        const existingMessageId = interaction.options.getString('üzenet_id');
        
        // Ellenőrizzük, hogy a csatorna létezik-e
        if (!channel || channel.type !== 0) { // 0 = GuildText
            return interaction.reply({ 
                content: '❌ Kérlek, egy szöveges csatornát adj meg!', 
                ephemeral: true 
            });
        }
        
        let messageId = existingMessageId;
        
        // Ha nincs megadott üzenet ID, küldünk egy újat
        if (!messageId) {
            const currentPrice = await db.dbGet('SELECT price FROM crypto_prices ORDER BY updated_at DESC LIMIT 1');
            
            const embed = createPriceEmbed(currentPrice.price);
            const sentMessage = await channel.send({ embeds: [embed] });
            messageId = sentMessage.id;
            
            await interaction.reply({ 
                content: `✅ **Árfolyam csatorna beállítva!**\n\nCsatorna: ${channel}\nÜzenet ID: \`${messageId}\`\n\nAz árfolyam automatikusan frissülni fog ebben az üzenetben minden változásnál.`,
                ephemeral: true 
            });
        } else {
            await interaction.reply({ 
                content: `✅ **Árfolyam csatorna beállítva!**\n\nCsatorna: ${channel}\nÜzenet ID: \`${messageId}\`\n\nA meglévő üzenet fog frissülni minden változásnál.`,
                ephemeral: true 
            });
        }
        
        // Mentés az adatbázisba
        await db.dbRun(`
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT
            )
        `);
        
        await db.dbRun('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', 
            ['price_channel_id', channel.id]);
        await db.dbRun('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', 
            ['price_message_id', messageId]);
    }
};