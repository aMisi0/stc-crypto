// commands/admin_add.js - Admin pénz hozzáadás parancs
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

// ITT ADD MEG A SAJÁT DISCORD FELHASZNÁLÓD ID-JÁT!
const OWNER_ID = '705379541505540137'; // <- Cseréld ki a saját ID-dra!

module.exports = {
    data: new SlashCommandBuilder()
        .setName('admin_add')
        .setDescription('[ADMIN] Pénz hozzáadása felhasználónak')
        .addStringOption(option =>
            option.setName('felhasznalo')
                .setDescription('A felhasználó Discord ID-ja')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('tipus')
                .setDescription('Milyen pénzt szeretnél hozzáadni?')
                .setRequired(true)
                .addChoices(
                    { name: '💵 Dollár', value: 'dollar' },
                    { name: '🪙 STC', value: 'stc' }
                ))
        .addNumberOption(option =>
            option.setName('mennyiseg')
                .setDescription('Mennyit szeretnél hozzáadni?')
                .setRequired(true)
                .setMinValue(0.01))
        .addStringOption(option =>
            option.setName('indok')
                .setDescription('Indoklás (opcionális)')
                .setRequired(false)),
    
    async execute(interaction, db, minerTypes) {
        // Ellenőrizzük, hogy a parancsot használó a tulajdonos-e
        if (interaction.user.id !== OWNER_ID) {
            return interaction.reply({ 
                content: '❌ **Hozzáférés megtagadva!**\nCsak a bot tulajdonosa használhatja ezt a parancsot.', 
                ephemeral: true 
            });
        }
        
        const targetUserId = interaction.options.getString('felhasznalo');
        const tipus = interaction.options.getString('tipus');
        const mennyiseg = interaction.options.getNumber('mennyiseg');
        const indok = interaction.options.getString('indok') || 'Nincs megadva';
        
        // Ellenőrizzük, hogy létezik-e a felhasználó
        const userExists = await db.dbGet('SELECT * FROM users WHERE user_id = ?', [targetUserId]);
        
        if (!userExists) {
            return interaction.reply({ 
                content: `❌ A felhasználó (ID: ${targetUserId}) nem rendelkezik fiókkal!\nHasználja a \`/fiok\` parancsot először.`, 
                ephemeral: true 
            });
        }
        
        // Pénz hozzáadása
        if (tipus === 'dollar') {
            await db.dbRun('UPDATE users SET balance = balance + ? WHERE user_id = ?', [mennyiseg, targetUserId]);
            const newBalance = await db.dbGet('SELECT balance FROM users WHERE user_id = ?', [targetUserId]);
            
            // Privát üzenet küldése a felhasználónak
            try {
                const targetUser = await interaction.client.users.fetch(targetUserId);
                if (targetUser) {
                    const embed = {
                        color: 0x00ff00,
                        title: '💰 Pénz jóváírás',
                        description: `Kaptál **$${mennyiseg.toFixed(2)}** dollárt!`,
                        fields: [
                            { name: '👤 Jóváírta', value: interaction.user.tag, inline: true },
                            { name: '📝 Indoklás', value: indok, inline: true },
                            { name: '💵 Új egyenleg', value: `$${newBalance.balance.toFixed(2)}`, inline: true }
                        ],
                        timestamp: new Date(),
                        footer: { text: 'STC Crypto Bot' }
                    };
                    await targetUser.send({ embeds: [embed] }).catch(console.error);
                }
            } catch (error) {
                console.error('Nem sikerült üzenetet küldeni:', error);
            }
            
            await interaction.reply({ 
                content: `✅ **Sikeres jóváírás!**\n\nFelhasználó: <@${targetUserId}>\nÖsszeg: **$${mennyiseg.toFixed(2)}**\nIndoklás: ${indok}\n\nAz új egyenleg: **$${newBalance.balance.toFixed(2)}**`,
                ephemeral: true 
            });
            
        } else if (tipus === 'stc') {
            await db.dbRun('UPDATE users SET stc_balance = stc_balance + ? WHERE user_id = ?', [mennyiseg, targetUserId]);
            const newBalance = await db.dbGet('SELECT stc_balance FROM users WHERE user_id = ?', [targetUserId]);
            
            // Privát üzenet küldése a felhasználónak
            try {
                const targetUser = await interaction.client.users.fetch(targetUserId);
                if (targetUser) {
                    const embed = {
                        color: 0x00ff00,
                        title: '🪙 STC jóváírás',
                        description: `Kaptál **${mennyiseg.toFixed(2)} STC**-t!`,
                        fields: [
                            { name: '👤 Jóváírta', value: interaction.user.tag, inline: true },
                            { name: '📝 Indoklás', value: indok, inline: true },
                            { name: '🪙 Új STC egyenleg', value: `${newBalance.stc_balance.toFixed(2)} STC`, inline: true }
                        ],
                        timestamp: new Date(),
                        footer: { text: 'STC Crypto Bot' }
                    };
                    await targetUser.send({ embeds: [embed] }).catch(console.error);
                }
            } catch (error) {
                console.error('Nem sikerült üzenetet küldeni:', error);
            }
            
            await interaction.reply({ 
                content: `✅ **Sikeres jóváírás!**\n\nFelhasználó: <@${targetUserId}>\nÖsszeg: **${mennyiseg.toFixed(2)} STC**\nIndoklás: ${indok}\n\nAz új STC egyenleg: **${newBalance.stc_balance.toFixed(2)} STC**`,
                ephemeral: true 
            });
        }
    }
};