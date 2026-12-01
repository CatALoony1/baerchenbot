const {
  refreshConfCache,
  refreshServerConfCache,
} = require('../../utils/data/cache');

module.exports = {
  once: true,
  run: async (client) => {
    console.log('Loading cache...');
    const guilds = client.guilds.cache;

    for (const guild of guilds.values()) {
      try {
        console.log(`Loading cache for guild: ${guild.name} (ID: ${guild.id})`);
        await refreshConfCache(guild.id);
        await refreshServerConfCache(guild.id);
        console.log(`Cache loaded for guild: ${guild.name} (ID: ${guild.id})`);
      } catch (err) {
        console.error(
          `Failed to load cache for guild: ${guild.name} (ID: ${guild.id})`,
          err,
        );
      }
    }

    console.log('Cache loaded!');
  },
};
