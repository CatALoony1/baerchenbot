const Discord = require('discord.js');
const { serverConfCache, confCache } = require('../utils/data/cache');
const cron = require('node-cron');
const Level = require('../models/Level');
const Config = require('../models/Config');
const QuizStats = require('../models/QuizStats');
const GameUser = require('../models/GameUser');
const Vorstellung = require('../models/Vorstellung');

let checkInactiveJob = null;

function startJob(client) {
  if (checkInactiveJob) {
    console.log('CheckInactive-Job is already running.');
    return;
  }
  checkInactiveJob = cron.schedule('0 1 * * *', async function () {
    // 1 Uhr
    console.log(`CheckInactive-Job started...`);
    const guilds = await client.guilds.cache;
    for (const guild of guilds.values()) {
      try {
        if (
          confCache.get(guild.id) &&
          ((confCache.get(guild.id).get('INACTIVE_ON') &&
            confCache.get(guild.id).get('INACTIVE_TIME') &&
            confCache.get(guild.id).get('INACTIVE_ON') === 'J') ||
            (confCache.get(guild.id).get('INACTIVE_LURK_ON') &&
              confCache.get(guild.id).get('INACTIVE_LURK_TIME') &&
              confCache.get(guild.id).get('INACTIVE_LURK_ON') === 'J') ||
            (confCache.get(guild.id).get('INACTIVE_DELETE_ON') &&
              confCache.get(guild.id).get('INACTIVE_DELETE_TIME') &&
              confCache.get(guild.id).get('INACTIVE_DELETE_ON') === 'J'))
        ) {
          const guildId = guild.id;
          let members = await guild.members.fetch();
          const fetchedLevel = await Level.find({
            guildId: guildId,
          });
          if (fetchedLevel.length === 0) {
            console.log('ERROR: Niemand auf dem Server hat Level');
            return;
          }
          let away = [];
          for await (const doc of Config.find({
            guildId: guildId,
          })) {
            if (doc.key == 'away') {
              away = doc.value.split(',');
            }
          }
          let playerTags = new Map();
          for (let i = 0; i < fetchedLevel.length; i++) {
            playerTags.set(fetchedLevel[i].userName, fetchedLevel[i]);
          }
          let playerTagsOnServer = [];
          let playerTagsLurk = new Map();
          let playerTagsGood = [];
          for (const member of members.values()) {
            if (
              !(away.length != 0 && away.includes(member.user.tag)) &&
              !member.user.bot
            ) {
              let vorhanden = 0;
              for (const key of playerTags.keys()) {
                if (key == member.user.tag) {
                  const now = new Date();
                  const lastMessage = playerTags.get(key).lastMessage;
                  const diffTime = Math.abs(now - lastMessage);
                  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                  console.log(`DB and Server: ${member.user.tag}: ${diffDays}`);
                  if (
                    confCache.get(guild.id).get('INACTIVE_ON') === 'J' &&
                    diffDays <
                      Number(confCache.get(guild.id).get('INACTIVE_TIME'))
                  ) {
                    //User on Server
                    playerTagsGood[playerTagsGood.length] = key;
                    vorhanden = 1;
                  } else {
                    playerTagsOnServer[playerTagsOnServer.length] =
                      member.user.tag;
                    playerTagsGood[playerTagsGood.length] = key;
                    vorhanden = 1;
                  }
                  break;
                }
              }
              if (vorhanden == 0) {
                const now = new Date();
                const joinDate = member.joinedAt;
                const diffTime = Math.abs(now - joinDate);
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                console.log(`Not DB: ${member.user.id}: ${diffDays}`);
                if (
                  confCache.get(guild.id).get('INACTIVE_LURK_ON') === 'J' &&
                  diffDays >=
                    Number(confCache.get(guild.id).get('INACTIVE_LURK_TIME'))
                ) {
                  //User on Server, not DB
                  playerTagsLurk.set(member.user.tag, member.user.id);
                }
              }
            }
          }
          if (away.length != 0) {
            for (const key of playerTags.keys()) {
              if (away.includes(key) && !playerTagsGood.includes(key)) {
                playerTagsGood[playerTagsGood.length] = key;
                console.log(`Away: ${key}`);
              }
            }
          }
          for (const key of playerTags.keys()) {
            if (!playerTagsGood.includes(key)) {
              for (let j = 0; j < fetchedLevel.length; j++) {
                if (key === fetchedLevel[j].userName) {
                  const now = new Date();
                  const diffTime = Math.abs(now - fetchedLevel[j].lastMessage);
                  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                  console.log(`DB not Server: ${key}: ${diffDays}`);
                  if (
                    confCache.get(guild.id).get('INACTIVE_DELETE_ON') === 'J' &&
                    diffDays <
                      Number(
                        confCache.get(guild.id).get('INACTIVE_DELETE_TIME'),
                      )
                  ) {
                    //User not on Server
                    playerTagsGood[playerTagsGood.length] = key;
                  }
                  break;
                }
              }
            }
          }
          for (const key of playerTagsGood) {
            playerTags.delete(key);
          }
          const fetchedQuizstats = await QuizStats.find({
            guildId: guildId,
          });
          let quizUserIds = [];
          for (let stat of fetchedQuizstats) {
            quizUserIds[quizUserIds.length] = stat.userId;
          }
          if (confCache.get(guild.id).get('INACTIVE_DELETE_ON') === 'J') {
            let tempchannel = null;
            if (serverConfCache.get(guildId).get('VORSTELLUNG_ID')) {
              tempchannel =
                guild.channels.cache.get(
                  serverConfCache.get(guild.id).get('VORSTELLUNG_ID'),
                ) ||
                (await guild.channels.fetch(
                  serverConfCache.get(guild.id).get('VORSTELLUNG_ID'),
                ));
            }
            for (const key of playerTags.keys()) {
              console.log(
                `User ${key} hasn't send a message in at least 30 Days.`,
              );
              await Level.deleteOne({
                guildId: guildId,
                userName: key,
              });
              await GameUser.deleteOne({
                guildId: guildId,
                userId: playerTags.get(key),
              });
              if (quizUserIds.includes(playerTags.get(key).userId)) {
                await QuizStats.deleteOne({
                  guildId: guildId,
                  userId: playerTags.get(key),
                });
              }
              const tempvorst = await Vorstellung.findOne({
                guildId: guildId,
                userId: playerTags.get(key),
              });
              if (tempvorst) {
                if (tempchannel) {
                  const targetmessage = tempchannel.messages.fetch(
                    tempvorst.messageId,
                  );
                  if (targetmessage) {
                    await targetmessage.delete();
                  }
                }
                await tempvorst.deleteOne();
              }
            }
          }
          let playerLurkArray = [];
          for (const key of playerTagsLurk.keys()) {
            playerLurkArray[playerLurkArray.length] = key;
            console.log(
              `User ${key} hasn't send a message in at least 15 Days.`,
            );
          }
          if (
            serverConfCache.get(guildId) &&
            serverConfCache.get(guildId).get('LOG_ID')
          ) {
            if (
              playerTagsOnServer.length != 0 &&
              confCache.get(guild.id).get('INACTIVE_ON') === 'J'
            ) {
              const targetChannel = await client.channels.fetch(
                serverConfCache.get(guildId).get('LOG_ID'),
              );
              if (!targetChannel) {
                console.log('Fehler, Logchannel gibts nicht');
                return;
              }
              const messageUserInactive = new Discord.EmbedBuilder();
              messageUserInactive.setColor(0xff0000);
              messageUserInactive.setTimestamp(Date.now());
              messageUserInactive.setTitle(
                `Folgende User haben seit 30 Tagen nichts geschrieben:`,
              );
              messageUserInactive.setDescription(
                `${playerTagsOnServer.toString().replaceAll(',', '\n')}`,
              );
              await targetChannel.send({ embeds: [messageUserInactive] });
            }
            if (
              playerTagsLurk.size != 0 &&
              confCache.get(guild.id).get('INACTIVE_LURK_ON') === 'J'
            ) {
              const targetChannel = await client.channels.fetch(
                serverConfCache.get(guildId).get('LOG_ID'),
              );
              if (!targetChannel) {
                console.log('Fehler, Logchannel gibts nicht');
                return;
              }
              const messageUserInactiveLurk = new Discord.EmbedBuilder();
              messageUserInactiveLurk.setColor(0xff0000);
              messageUserInactiveLurk.setTimestamp(Date.now());
              messageUserInactiveLurk.setTitle(
                `Seit 15 Tagen auf dem Server, nur am lurken`,
              );
              messageUserInactiveLurk.setDescription(
                `${playerLurkArray.toString().replaceAll(',', '\n')}`,
              );
              await targetChannel.send({ embeds: [messageUserInactiveLurk] });
            }
          }
        }
      } catch (err) {
        console.log(err);
      }
    }
    console.log(`CheckInactive-Job finished...`);
  });
  console.log('CheckInactive-Job started.');
}

function stopJob() {
  if (checkInactiveJob) {
    checkInactiveJob.stop();
    checkInactiveJob = null;
    console.log('CheckInactive-Job stopped.');
  } else {
    console.log('CheckInactive-Job is not running.');
  }
}

function isRunning() {
  return checkInactiveJob !== null;
}

module.exports = {
  startJob,
  stopJob,
  isRunning,
};
