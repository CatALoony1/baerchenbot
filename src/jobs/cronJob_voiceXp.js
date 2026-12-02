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
      console.log('VoiceXP-Job started...');
      for (const channel of client.channels.cache.values()) {
        if (!channel.guild) continue;
        const guildConf = serverConfCache.get(channel.guild.id);
        if (!guildConf) continue;
        const afkId = guildConf.get('AFK_ID');
        const isAfk = Boolean(afkId && channel.id === afkId);
        if (channel.type === 2 && !isAfk) {
          console.log('voice channel ok');
          const humanMembers = channel.members.filter((m) => !m.user.bot);
          if (humanMembers.size >= 2) {
            const allgemeinId = guildConf.get('ALLGEMEIN_ID');
            if (!allgemeinId) continue;
            const targetChannel = await client.channels.fetch(allgemeinId);
            for (const member of humanMembers.values()) {
              await giveXP(member, targetChannel, false);
            }
          }
        }
      }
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
