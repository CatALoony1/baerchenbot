const Bump = require('../../models/Bump');
const Level = require('../../models/Level');
const { Message, EmbedBuilder } = require('discord.js');
const { confCache } = require('../data/cache');
const getGifById = require('../getGifById');
const giveMoney = require('../giveMoney');

/**
 *
 * @param {Message} message
 * @returns
 */
async function bumpDone(message) {
  try {
    if (
      message.embeds[0] != null &&
      message.embeds[0].description.includes('Bump erfolgreich')
    ) {
      console.log('is bump message');
      const userid = message.interactionMetadata.user.id;
      const guildId = message.guild.id;
      const channel = message.channel;
      const level = await Level.findOne({
        userId: userid,
        guildId: guildId,
      });
      let newMessage = undefined;
      if (level) {
        console.log('bump lvl true');
        level.lastBump = new Date();
        level.bumps += 1;
        level.save();
        const member = await message.guild.members.fetch(userid);
        if (
          (confCache.get(guildId).get('BUMPTHX_HEADER') &&
            confCache.get(guildId).get('BUMPTHX_HEADER').length > 0) ||
          (confCache.get(guildId).get('BUMPTHX_GIF') &&
            confCache.get(guildId).get('BUMPTHX_GIF').length > 0) ||
          (confCache.get(guildId).get('BUMPTHX_TXT') &&
            confCache.get(guildId).get('BUMPTHX_TXT').length > 0)
        ) {
          console.log('bump message true');
          let gifUrl = null;
          if (
            confCache.get(guildId).get('BUMPTHX_GIF') &&
            confCache.get(guildId).get('BUMPTHX_GIF').trim().length > 0
          ) {
            gifUrl = await getGifById(
              confCache.get(guildId).get('BUMPTHX_GIF'),
            );
            if (!gifUrl.includes('http')) {
              console.log('ERROR bumpthx gif');
              console.log(gifUrl);
              gifUrl = null;
            }
          }
          let txt = confCache.get(guildId).get('BUMPTHX_TXT');
          let header = confCache.get(guildId).get('BUMPTHX_HEADER');

          const embed = new EmbedBuilder()
            .setThumbnail(
              member.user.displayAvatarURL({ format: 'png', dynamic: true }),
            )
            .setColor(0x0033cc);
          if (header && header.trim().length > 0) {
            embed.setTitle(
              header
                .replaceAll('[userPing]', `<@${message.author.id}>`)
                .replaceAll('[userTag]', message.author.tag),
            );
          }
          if (txt && txt.trim().length > 0) {
            embed.setDescription(
              txt
                .replaceAll('[userPing]', `<@${message.author.id}>`)
                .replaceAll('[userTag]', message.author.tag),
            );
          }
          if (gifUrl) {
            embed.setImage(gifUrl);
          }
          newMessage = await channel.send({
            embeds: [embed],
          });
        }
        if (
          confCache.get(guildId) &&
          confCache.get(guildId).get('MONEY_BUMP') &&
          Number(confCache.get(guildId).get('MONEY_BUMP')) > 0
        ) {
          console.log('bump give money');
          await giveMoney(
            member,
            Number(confCache.get(guildId).get('MONEY_BUMP')),
          );
        }
      }
      const query = {
        guildId: guildId,
      };
      let messageToReact = undefined;
      if (newMessage != undefined) {
        messageToReact = newMessage;
        await message.delete();
      } else {
        messageToReact = message;
      }
      const bumpEntry = await Bump.findOne(query);
      if (bumpEntry) {
        console.log('old Bump update');
        bumpEntry.endTime = Date.now() + 7200000;
        bumpEntry.reminded = 'N';
        if (bumpEntry.remindedId) {
          const remindedmessage = await channel.messages.fetch(
            bumpEntry.remindedId,
          );
          await remindedmessage.delete();
          bumpEntry.remindedId = undefined;
        }
        bumpEntry.save();
        console.log('Bump entry updated');
        messageToReact.react('⏰');
      } else {
        console.log('new Bump');
        const newBump = new Bump({
          guildId: guildId,
          endTime: Date.now() + 7200000,
        });
        await newBump.save();
        console.log('Bump entry created');
        messageToReact.react('⏰');
      }
    }
  } catch (error) {
    console.log(error);
  }
}
module.exports = bumpDone;
