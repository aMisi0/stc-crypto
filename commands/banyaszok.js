const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('banyaszok')
        .setDescription('Saját bányászok megtekintése'),
    
    async execute(interaction, db, minerTypes) {
        const userId = interaction.user.id;
        const miners = db.prepare('SELECT * FROM miners WHERE user_id = ?').all(userId);
        
        if (miners.length === 0) {
            return interaction.reply({ content: '❌ Még nincsenek bányászaid! Használd a `/shop` parancsot vásárláshoz.', ephemeral: true });
        }
        
        const embed = new EmbedBuilder()
            .setColor('#00ff00')
            .setTitle('⛏️ Saját bányászok')
            .setDescription(`${interaction.user.username} bányászai`);
        
        miners.forEach((miner, index) => {
            const minerType = minerTypes[miner.miner_type];
            const status = miner.is_broken ? '💔 HIBÁS' : '✅ MŰKÖDIK';
            embed.addFields({
                name: `${minerType.emoji} ${miner.miner_type} #${index + 1}`,
                value: `Állapot: ${status}\nTermelés: ${miner.stc_per_hour} STC/óra\nFogyasztás: ${miner.power_consumption}W\nÁllapot: ${miner.health}%`,
                inline: true
            });
        });
        
        await interaction.reply({ embeds: [embed] });
    }
};