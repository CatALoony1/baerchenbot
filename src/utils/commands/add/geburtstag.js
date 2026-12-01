const Level = require('../../../models/Level');
const { MessageFlags } = require('discord.js');

async function doGeburtstagCommand(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const tag = interaction.options.get('tag').value;
  const monat = interaction.options.get('monat').value;
  const jahr = interaction.options.get('jahr').value;
  if (
    tag >= 1 &&
    tag <= 31 &&
    monat >= 1 &&
    monat <= 12 &&
    jahr >= 1900 &&
    jahr <= new Date().getFullYear()
  ) {
    const geburtstag = new Date(jahr, monat - 1, tag);
    const query = {
      userId: interaction.user.id,
      guildId: interaction.guild.id,
    };
    try {
      const level = await Level.findOne(query);
      if (level) {
        if (!level.geburtstag) {
          level.geburtstag = geburtstag;
          await level.save().catch((e) => {
            console.log(`Error saving updated geburtstag ${e}`);
            return;
          });
          await interaction.editReply(`Geburtstag erfolgreich eingetragen.`);
        } else {
          await interaction.editReply(
            `Du hast deinen Geburtstag bereits eingetragen. Dein Geburtstag ist der ${level.geburtstag}. Möchtest du das ändern, wende dich bitte an die Admins o. Moderatoren.`,
          );
        }
      } else {
        await interaction.editReply(
          `Du bist noch nicht in der DB, chatte mal bisschen.`,
        );
      }
    } catch (error) {
      console.log(error);
    }
  } else {
    await interaction.editReply(
      `Der eingegebene Wert muss ein gültiges Datum sein.`,
    );
  }
}

module.exports = doGeburtstagCommand;
