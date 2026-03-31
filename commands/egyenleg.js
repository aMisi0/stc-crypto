const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('egyenleg')
        .setDescription('Számla egyenleg megtekintése'),
    
    async execute(interaction, db, minerTypes) {
        const userData = db.prepare('SELECT * FROM users WHERE user_id = ?').get(interaction.user.id);
        
        if (!userData) {
            return interaction.reply({ content: '❌ Először hozz létre fiókot a `/fiok` paranccsal!', ephemeral: true });
        }
        
        const miners = db.prepare('SELECT * FROM miners WHERE user_id = ?', interaction.user.id).all();
        const activeMiners = miners.filter(m => !m.is_broken);
        const brokenMiners = miners.filter(m => m.is_broken);
        
        const embed = new EmbedBuilder()
            .setColor('#0099ff')
            .setTitle('💰 Számla egyenleg')
            .setDescription(`${interaction.user.username} egyenlege`)
            .addFields(
                { name: '💵 Dollár egyenleg', value: `$${userData.balance.toFixed(2)}`, inline: true },
                { name: '🪙 STC egyenleg', value: `${userData.stc_balance.toFixed(2)} STC`, inline: true },
                { name: '⛏️ Aktív bányászok', value: `${activeMiners.length}/${userData.miner_limit}`, inline: true },
                { name: '💔 Törött bányászok', value: `${brokenMiners.length}`, inline: true },
                { name: '📊 Bányász limit', value: `${userData.miner_limit}`, inline: true }
            );
        
        await interaction.reply({ embeds: [embed] });
    }
};