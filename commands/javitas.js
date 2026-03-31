const { SlashCommandBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('javitas')
        .setDescription('Törött bányászok javítása'),
    
    async execute(interaction, db, minerTypes) {
        const userId = interaction.user.id;
        const brokenMiners = db.prepare('SELECT * FROM miners WHERE user_id = ? AND is_broken = 1').all(userId);
        
        if (brokenMiners.length === 0) {
            return interaction.reply({ content: '✅ Nincsenek törött bányászaid!', ephemeral: true });
        }
        
        const embed = {
            color: 0xff0000,
            title: '🔧 Törött bányászok',
            description: 'Válaszd ki, melyik bányászt szeretnéd megjavítani!',
            fields: brokenMiners.map(miner => {
                const repairCost = miner.price * 0.3;
                return {
                    name: `${minerTypes[miner.miner_type].emoji} ${miner.miner_type}`,
                    value: `Javítási költség: $${repairCost.toFixed(2)}`,
                    inline: true
                };
            })
        };
        
        const row = new ActionRowBuilder()
            .addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('repair_miner')
                    .setPlaceholder('Válassz egy bányászt a javításhoz...')
                    .addOptions(
                        brokenMiners.map(miner => ({
                            label: miner.miner_type,
                            description: `Javítási költség: $${(miner.price * 0.3).toFixed(2)}`,
                            value: miner.id.toString(),
                            emoji: minerTypes[miner.miner_type].emoji
                        }))
                    )
            );
        
        const reply = await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
        
        const collector = reply.createMessageComponentCollector({ time: 60000 });
        
        collector.on('collect', async i => {
            if (i.user.id !== interaction.user.id) {
                return i.reply({ content: 'Ez nem a te javításod!', ephemeral: true });
            }
            
            const minerId = parseInt(i.values[0]);
            const miner = db.prepare('SELECT * FROM miners WHERE id = ?').get(minerId);
            const repairCost = miner.price * 0.3;
            const userData = db.prepare('SELECT balance FROM users WHERE user_id = ?').get(i.user.id);
            
            if (userData.balance < repairCost) {
                return i.reply({ content: `❌ Nincs elég pénzed a javításhoz! Szükséges: $${repairCost.toFixed(2)}, Van: $${userData.balance}`, ephemeral: true });
            }
            
            // Javítás végrehajtása
            db.prepare('UPDATE users SET balance = balance - ? WHERE user_id = ?').run(repairCost, i.user.id);
            db.prepare('UPDATE miners SET is_broken = 0, health = 100 WHERE id = ?').run(minerId);
            
            await i.reply({ 
                content: `✅ Sikeresen megjavítottad a **${minerTypes[miner.miner_type].emoji} ${miner.miner_type}**-t!\nKöltség: $${repairCost.toFixed(2)}\nMaradék egyenleg: $${userData.balance - repairCost}`,
                ephemeral: true 
            });
        });
    }
};