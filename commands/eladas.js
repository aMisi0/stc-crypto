// commands/elad.js - STC eladása
const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('elad')
        .setDescription('STC eladása dollárért')
        .addNumberOption(option =>
            option.setName('mennyiseg')
                .setDescription('Mennyi STC-t szeretnél eladni?')
                .setRequired(true)
                .setMinValue(0.01)),
    
    async execute(interaction, db, minerTypes) {
        const userId = interaction.user.id;
        const amount = interaction.options.getNumber('mennyiseg');
        const userData = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId);
        const currentPrice = db.prepare('SELECT price FROM crypto_prices ORDER BY updated_at DESC LIMIT 1').get();
        
        if (!userData) {
            return interaction.reply({ content: '❌ Először hozz létre fiókot a `/fiok` paranccsal!', ephemeral: true });
        }
        
        if (userData.stc_balance < amount) {
            return interaction.reply({ 
                content: `❌ Nincs ennyi STC-d! Van: ${userData.stc_balance.toFixed(2)} STC`,
                ephemeral: true 
            });
        }
        
        const dollarValue = amount * currentPrice.price;
        
        // Tranzakció végrehajtása
        db.prepare('UPDATE users SET stc_balance = stc_balance - ?, balance = balance + ? WHERE user_id = ?')
            .run(amount, dollarValue, userId);
        
        await interaction.reply({ 
            content: `💰 **Sikeres eladás!**\n\nEladtál: ${amount.toFixed(2)} STC\nÁrfolyam: $${currentPrice.price}\nKaptál: $${dollarValue.toFixed(2)}\n\nMaradék STC: ${(userData.stc_balance - amount).toFixed(2)}\nÚj egyenleg: $${userData.balance + dollarValue}`,
            ephemeral: true 
        });
    }
};