// commands/admin_remove.js - Admin pénz levonás parancs
const { SlashCommandBuilder } = require('discord.js');

const OWNER_ID = '705379541505540137'; // <- Cseréld ki a saját ID-dra!

module.exports = {
    data: new SlashCommandBuilder()
        .setName('admin_remove')
        .setDescription('[ADMIN] Pénz levonása felhasználótól')
        .addStringOption(option =>
            option.setName('felhasznalo')
                .setDescription('A felhasználó Discord ID-ja')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('tipus')
                .setDescription('Milyen pénzt szeretnél levonni?')
                .setRequired(true)
                .addChoices(
                    { name: '💵 Dollár', value: 'dollar' },
                    { name: '🪙 STC', value: 'stc' }
                ))
        .addNumberOption(option =>
            option.setName('mennyiseg')
                .setDescription('Mennyit szeretnél levonni?')
                .setRequired(true)
                .setMinValue(0.01))
        .addStringOption(option =>
            option.setName('indok')
                .setDescription('Indoklás (opcionális)')
                .setRequired(false)),
    
    async execute(interaction, db, minerTypes) {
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
        
        const userExists = await db.dbGet('SELECT * FROM users WHERE user_id = ?', [targetUserId]);
        
        if (!userExists) {
            return interaction.reply({ 
                content: `❌ A felhasználó (ID: ${targetUserId}) nem rendelkezik fiókkal!`, 
                ephemeral: true 
            });
        }
        
        if (tipus === 'dollar') {
            if (userExists.balance < mennyiseg) {
                return interaction.reply({ 
                    content: `❌ A felhasználónak nincs ennyi dollárja! Jelenleg: $${userExists.balance}`, 
                    ephemeral: true 
                });
            }
            
            await db.dbRun('UPDATE users SET balance = balance - ? WHERE user_id = ?', [mennyiseg, targetUserId]);
            const newBalance = await db.dbGet('SELECT balance FROM users WHERE user_id = ?', [targetUserId]);
            
            try {
                const targetUser = await interaction.client.users.fetch(targetUserId);
                if (targetUser) {
                    targetUser.send(`⚠️ **Pénz levonás**\n\nLevonás összege: $${mennyiseg.toFixed(2)}\nIndoklás: ${indok}\nÚj egyenleg: $${newBalance.balance.toFixed(2)}`).catch(console.error);
                }
            } catch (error) {}
            
            await interaction.reply({ 
                content: `✅ **Sikeres levonás!**\n\nFelhasználó: <@${targetUserId}>\nÖsszeg: **$${mennyiseg.toFixed(2)}**\nIndoklás: ${indok}\n\nÚj egyenleg: **$${newBalance.balance.toFixed(2)}**`,
                ephemeral: true 
            });
            
        } else if (tipus === 'stc') {
            if (userExists.stc_balance < mennyiseg) {
                return interaction.reply({ 
                    content: `❌ A felhasználónak nincs ennyi STC-je! Jelenleg: ${userExists.stc_balance} STC`, 
                    ephemeral: true 
                });
            }
            
            await db.dbRun('UPDATE users SET stc_balance = stc_balance - ? WHERE user_id = ?', [mennyiseg, targetUserId]);
            const newBalance = await db.dbGet('SELECT stc_balance FROM users WHERE user_id = ?', [targetUserId]);
            
            try {
                const targetUser = await interaction.client.users.fetch(targetUserId);
                if (targetUser) {
                    targetUser.send(`⚠️ **STC levonás**\n\nLevonás összege: ${mennyiseg.toFixed(2)} STC\nIndoklás: ${indok}\nÚj STC egyenleg: ${newBalance.stc_balance.toFixed(2)} STC`).catch(console.error);
                }
            } catch (error) {}
            
            await interaction.reply({ 
                content: `✅ **Sikeres levonás!**\n\nFelhasználó: <@${targetUserId}>\nÖsszeg: **${mennyiseg.toFixed(2)} STC**\nIndoklás: ${indok}\n\nÚj STC egyenleg: **${newBalance.stc_balance.toFixed(2)} STC**`,
                ephemeral: true 
            });
        }
    }
};