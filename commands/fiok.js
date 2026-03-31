const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('fiok')
        .setDescription('Crypto fiók létrehozása'),
    
    async execute(interaction, db, minerTypes) {
        const userId = interaction.user.id;
        
        // Ellenőrizzük, hogy van-e már fiókja
        const existingUser = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId);
        
        if (existingUser) {
            return interaction.reply({ content: '❌ Már van fiókod!', ephemeral: true });
        }
        
        // Új fiók létrehozása
        db.prepare('INSERT INTO users (user_id, balance, stc_balance, miner_limit) VALUES (?, ?, ?, ?)')
            .run(userId, 65000, 0, 3);
        
        await interaction.reply({ 
            content: `✅ **Sikeres regisztráció!**\n\nKaptál 20,000 $-t kezdőpénznek!\nHasználd a \`/shop\` parancsot az első STC Bányász megvásárlásához!`,
            ephemeral: true 
        });
    }
};