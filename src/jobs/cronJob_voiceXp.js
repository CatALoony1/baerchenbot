const { serverConfCache } = require('../utils/data/cache');
const cron = require('node-cron');
const giveXP = require('../utils/giveXP');

let voiceXpJob = null;

function startJob(client) {
  if (voiceXpJob) {
    console.log('VoiceXP-Job is already running.');
    return;
  }
  voiceXpJob = cron.schedule('*/5 * * * *', async function () {
    try {
      console.log(`VoiceXP-Job started...`);
      await client.channels.cache.forEach(async (channel) => {
        console.log(
          `type: ${channel.type}, serverConfCache: ${serverConfCache.get(channel.guild.id)}, afkId: ${serverConfCache.get(channel.guild.id).get('AFK_ID')}, isAkf: ${channel.id == serverConfCache.get(channel.guild.id).get('AFK_ID')}`,
        );
        if (
          channel.type == 2 &&
          serverConfCache.get(channel.guild.id) &&
          !(
            serverConfCache.get(channel.guild.id).get('AFK_ID') &&
            channel.id != serverConfCache.get(channel.guild.id).get('AFK_ID')
          )
        ) {
          console.log('voice channel ok');
          if (channel.members.size >= 2) {
            console.log('voice channel auch 2');
            channel.members.forEach(async (member) => {
              if (
                serverConfCache.get(member.guild.id) &&
                serverConfCache.get(member.guild.id).get('ALLGEMEIN_ID')
              ) {
                console.log(giveMemberXp);
                const targetChannel = await client.channels.fetch(
                  serverConfCache.get(member.guild.id).get('ALLGEMEIN_ID'),
                );
                await giveXP(member, targetChannel, false);
              }
            });
          }
        }
      });
    } catch (error) {
      console.log(error);
    }
    console.log(`VoiceXP-Job finished`);
  });
  console.log('VoiceXP-Job started.');
}

function stopJob() {
  if (voiceXpJob) {
    voiceXpJob.stop();
    voiceXpJob = null;
    console.log('VoiceXP-Job stopped.');
  } else {
    console.log('VoiceXP-Job is not running.');
  }
}

function isRunning() {
  return voiceXpJob !== null;
}

module.exports = {
  startJob,
  stopJob,
  isRunning,
};
