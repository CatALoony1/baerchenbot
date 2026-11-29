const { Message } = require('discord.js');
const giveXP = require('../giveXP');
const cooldowns = new Set();
const { confCache } = require('../data/cache');

/**
 *
 * @param {Message} message
 * @returns
 */
async function giveUserXp(message) {
  if (cooldowns.has(message.author.id)) {
    return;
  }
  let bonusXp = 0;
  console.log(message.attachements);
  /*if (
    message.attachements.size > 0 &&
    confCache.get(message.guild.id)?.get('LVL_BONUS_XP_BILD')
  ) {
    for (const attachment of message.attachments.values()) {
      if (
        attachment.contentType &&
        (attachment.contentType.startsWith('image/') ||
          attachment.contentType.startsWith('video/'))
      ) {
        bonusXp +=
          confCache.get(message.guild.id)?.get('LVL_BONUS_XP_BILD') || 0;
        break;
      }
    }
  }*/
  if (
    confCache.get(message.guild.id) &&
    confCache.get(message.guild.id).get('LVL_BONUS_XP_NACHRICHT') &&
    confCache.get(message.guild.id).get('LVL_BONUS_XP_ZEICHEN') &&
    Number(confCache.get(message.guild.id).get('LVL_BONUS_XP_ZEICHEN')) > 0 &&
    message.content.length >=
      Number(confCache.get(message.guild.id).get('LVL_BONUS_XP_ZEICHEN'))
  ) {
    bonusXp += Number(
      confCache.get(message.guild.id).get('LVL_BONUS_XP_NACHRICHT'),
    );
  }
  await giveXP(message.member, message.channel, true, bonusXp);
  cooldowns.add(message.author.id);
  setTimeout(() => {
    cooldowns.delete(message.author.id);
  }, 15000); // Cooldown 15000 = 15sec
}
module.exports = giveUserXp;
