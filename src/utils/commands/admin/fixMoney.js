const { MessageFlags } = require('discord.js');
const Level = require('../../../models/Level');
const giveMoney = require('../../giveMoney');

async function doFixMoney(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    const allLevels = await Level.find({ guildId: interaction.guild.id });
    if (!allLevels || allLevels.length === 0) {
      return interaction.editReply('No level records found for this server.');
    }
    const logs = [];
    let fixedCount = 0;
    for (const level of allLevels) {
      const userLabel = level.userName || level.userId;
      const member = await interaction.guild.members
        .fetch(level.userId)
        .catch(() => null);

      if (!member) {
        console.log(`Member not found for user ${userLabel} (${level.userId})`);
        logs.push(`Skipped ${userLabel}: member not in server`);
        continue;
      }
      const safeLevel = Number(level.level) || 0;
      const safeMessages = Number(level.messages) || 0;
      const money = safeLevel * 250 + safeMessages * 5;
      if (money > 0) {
        await giveMoney(member, money);
        fixedCount++;
      }
      logs.push(`Fixed ${userLabel}: +${money}`);
    }
    const summary = `Processed **${allLevels.length}** records (updated **${fixedCount}** members).`;
    const details = logs.join('\n');
    const output = `${summary}\n\n${details}`.slice(0, 1990);
    await interaction.editReply(output);
  } catch (error) {
    console.error('Error in doFixMoney:', error);
    if (interaction.deferred || interaction.replied) {
      await interaction
        .editReply('An error occurred while fixing money.')
        .catch(() => {});
    }
  }
}

module.exports = doFixMoney;
