const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('arfolyam')
        .setDescription('STC árfolyam megtekintése'),
    
    async execute(interaction, db, minerTypes) {
        const currentPrice = db.prepare('SELECT price FROM crypto_prices ORDER BY updated_at DESC LIMIT 1').get();
        
        const embed = new EmbedBuilder()
            .setColor('#00ff00')
            .setTitle('📈 STC Árfolyam')
            .setDescription(`Jelenlegi STC árfolyam: **$${currentPrice.price}**`)
            .setFooter({ text: `Utolsó frissítés: ${new Date(currentPrice.updated_at).toLocaleString('hu-HU')}` });
        
        await interaction.reply({ embeds: [embed] });
    }
};