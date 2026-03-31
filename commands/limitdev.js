// commands/limit_fejlesztes.js - Bányász limit fejlesztése
const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('limit_fejlesztes')
        .setDescription('Bányász limit fejlesztése')
        .addIntegerOption(option =>
            option.setName('szint')
                .setDescription('Hány szinttel szeretnéd fejleszteni?')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(10)),
    
    async execute(interaction, db, minerTypes) {
        const userId = interaction.user.id;
        const levels = interaction.options.getInteger('szint');
        const userData = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId);
        
        if (!userData) {
            return interaction.reply({ content: '❌ Először hozz létre fiókot a `/fiok` paranccsal!', ephemeral: true });
        }
        
        // Limit fejlesztés ára: 5000$ per szint
        const cost = levels * 5000;
        const newLimit = userData.miner_limit + levels;
        
        if (userData.balance < cost) {
            return interaction.reply({ 
                content: `❌ Nincs elég pénzed! Szükséges: $${cost}, Van: $${userData.balance}`,
                ephemeral: true 
            });
        }
        
        // Frissítés
        db.prepare('UPDATE users SET balance = balance - ?, miner_limit = miner_limit + ? WHERE user_id = ?')
            .run(cost, levels, userId);
        
        await interaction.reply({ 
            content: `✅ **Sikeres fejlesztés!**\n\nBányász limit: ${userData.miner_limit} → ${newLimit}\nKöltség: $${cost}\nMaradék egyenleg: $${userData.balance - cost}`,
            ephemeral: true 
        });
    }
};