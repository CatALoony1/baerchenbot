const aiMention = require('../../utils/messageC/aiMention');
const botMention = require('../../utils/messageC/botMention');
const bumpDone = require('../../utils/messageC/bumpDone');
const giveUserXp = require('../../utils/messageC/giveUserXp');
const hangman = require('../../utils/messageC/hangman');
const { serverConfCache, confCache } = require('../../utils/data/cache');
const vorstellungcheck = require('../../utils/messageC/vorstellungcheck.js');
require('dotenv').config();

module.exports = {
  run: async (message, client) => {
    if (!message.inGuild() || message.webhookId) {
      return;
    }
    console.log(message);
    console.log(message.content);
    console.log(message.embeds);
    console.log(message.attachments);
    let gueltig = true;
    if (message.author.bot && message.author.tag.includes('DISBOARD')) {
      await bumpDone(message);
    } else if (!message.author.bot) {
      if (
        serverConfCache.get(message.guild.id) &&
        serverConfCache.get(message.guild.id).get('VORSTELLUNG_ID') &&
        message.channel.id ===
          serverConfCache.get(message.guild.id).get('VORSTELLUNG_ID')
      ) {
        gueltig = await vorstellungcheck(message);
      } else if (
        message.content.includes(client.user.id) &&
        serverConfCache.get(message.guild.id) &&
        serverConfCache.get(message.guild.id).get('AI_ID') &&
        message.channel.id ===
          serverConfCache.get(message.guild.id).get('AI_ID') &&
        confCache.get(message.guild.id) &&
        confCache.get(message.guild.id).get('AI_ACTIVE') &&
        confCache.get(message.guild.id).get('AI_ACTIVE') == 'J'
      ) {
        await aiMention(message, client);
      } else if (
        serverConfCache.get(message.guild.id) &&
        serverConfCache.get(message.guild.id).get('MIESMUSCHEL_ID') &&
        message.channel.id ===
          serverConfCache.get(message.guild.id).get('MIESMUSCHEL_ID') &&
        process.env.MIESMUSCHEL_ID &&
        process.env.MIESMUSCHEL_CLIENT_ID &&
        message.content.includes(`<@${process.env.MIESMUSCHEL_CLIENT_ID}>`)
      ) {
        await botMention(message);
      } else if (
        serverConfCache.get(message.guild.id) &&
        serverConfCache.get(message.guild.id).get('VCCREATION_ID') &&
        message.channel.id ===
          serverConfCache.get(message.guild.id).get('VCCREATION_ID')
      ) {
        gueltig = false;
        try {
          await message.delete();
        } catch (error) {
          console.log(error);
        }
      } else if (
        serverConfCache.get(message.guild.id) &&
        serverConfCache.get(message.guild.id).get('SPIELE_ID') &&
        message.channel.id ===
          serverConfCache.get(message.guild.id).get('SPIELE_ID') &&
        message.reference
      ) {
        await hangman(message);
      }
      if (gueltig) {
        await giveUserXp(message);
      }
    }
  },
};
