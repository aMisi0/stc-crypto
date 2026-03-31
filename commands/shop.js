const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('shop')
        .setDescription('STC Bányászok boltja'),
    
    async execute(interaction, db, minerTypes) {
        const userData = db.prepare('SELECT * FROM users WHERE user_id = ?').get(interaction.user.id);
        
        if (!userData) {
            return interaction.reply({ content: '❌ Először hozz létre fiókot a `/fiok` paranccsal!', ephemeral: true });
        }
        
        const embed = new EmbedBuilder()
            .setColor('#ff9900')
            .setTitle('🛒 STC Bányász Bolt')
            .setDescription('Válassz egy bányászt a vásárláshoz!')
            .addFields(
                Object.entries(minerTypes).map(([name, data]) => ({
                    name: `${data.emoji} ${name}`,
                    value: `Ár: $${data.price}\nTermelés/óra: ${data.stc_per_hour} STC\nFogyasztás: ${data.power_consumption}W\nJavítási költség: $${(data.price * 0.3).toFixed(2)}`,
                    inline: true
                }))
            )
            .setFooter({ text: `Bányász limit: ${userData.miner_limit}/3 (fejleszthető)` });
        
        const row = new ActionRowBuilder()
            .addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('buy_miner')
                    .setPlaceholder('Válassz egy bányászt...')
                    .addOptions(
                        Object.keys(minerTypes).map(name => ({
                            label: name,
                            description: `Ár: $${minerTypes[name].price} - Termelés: ${minerTypes[name].stc_per_hour} STC/óra`,
                            value: name,
                            emoji: minerTypes[name].emoji
                        }))
                    )
            );
        
        const reply = await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
        
        const collector = reply.createMessageComponentCollector({ time: 60000 });
        
        collector.on('collect', async i => {
            if (i.user.id !== interaction.user.id) {
                return i.reply({ content: 'Ez nem a te vásárlásod!', ephemeral: true });
            }
            
            const selectedMiner = i.values[0];
            const minerData = minerTypes[selectedMiner];
            const currentUser = db.prepare('SELECT * FROM users WHERE user_id = ?').get(i.user.id);
            
            // Ellenőrizzük a bányász limitet
            const minerCount = db.prepare('SELECT COUNT(*) as count FROM miners WHERE user_id = ? AND is_broken = 0').get(i.user.id).count;
            
            if (minerCount >= currentUser.miner_limit) {
                return i.reply({ content: `❌ Elérted a bányász limitet! (${currentUser.miner_limit}/${currentUser.miner_limit})\nFejleszd a limitet a \`/limit_fejlesztes\` paranccsal!`, ephemeral: true });
            }
            
            if (currentUser.balance < minerData.price) {
                return i.reply({ content: `❌ Nincs elég pénzed! Szükséges: $${minerData.price}, Van: $${currentUser.balance}`, ephemeral: true });
            }
            
            // Vásárlás végrehajtása
            db.prepare('UPDATE users SET balance = balance - ? WHERE user_id = ?').run(minerData.price, i.user.id);
            db.prepare('INSERT INTO miners (user_id, miner_type, price, stc_per_hour, power_consumption) VALUES (?, ?, ?, ?, ?)')
                .run(i.user.id, selectedMiner, minerData.price, minerData.stc_per_hour, minerData.power_consumption);
            
            await i.reply({ 
                content: `✅ Sikeresen vásároltál egy **${minerData.emoji} ${selectedMiner}**-t! \nÁr: $${minerData.price}\nMaradék egyenleged: $${currentUser.balance - minerData.price}`,
                ephemeral: true 
            });
        });
    }
};