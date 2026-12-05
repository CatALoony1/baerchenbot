const {
  MessageReaction,
  User,
  MessageReactionEventDetails,
  AttachmentBuilder,
} = require('discord.js');
const { serverConfCache } = require('../../utils/data/cache');
const {
  createQuote,
  createQuoteFromImage,
} = require('../../utils/quoteGenerator');
const QuoteCounter = require('../../models/QuoteCounter');
/**
 *
 * @param {MessageReaction} reaction
 * @param {User} user
 * @param {MessageReactionEventDetails} details
 * @returns
 */
module.exports = {
  run: async (reaction, user, details) => {
    try {
      let fetchedReaction = reaction;
      if (fetchedReaction.partial) {
        fetchedReaction = await fetchedReaction.fetch();
      }
      if (
        fetchedReaction.emoji.name === '⭐' &&
        fetchedReaction.count === 3 &&
        (fetchedReaction.message.content.length > 0 ||
          (fetchedReaction.message.attachments.size === 1 &&
            fetchedReaction.message.attachments.first().contentType &&
            fetchedReaction.message.attachments
              .first()
              .contentType.startsWith('image/')))
      ) {
        console.log(
          `Message ${fetchedReaction.message.id} has been starred by ${fetchedReaction.count} users!`,
        );
        if (
          serverConfCache.get(fetchedReaction.message.guild.id) &&
          serverConfCache.get(fetchedReaction.message.guild.id).get('QUOTE_ID')
        ) {
          const targetChannel =
            fetchedReaction.message.guild.channels.cache.get(
              serverConfCache
                .get(fetchedReaction.message.guild.id)
                .get('QUOTE_ID'),
            ) ||
            (await fetchedReaction.message.guild.channels.fetch(
              serverConfCache
                .get(fetchedReaction.message.guild.id)
                .get('QUOTE_ID'),
            ));
          const counter = await QuoteCounter.findOne({
            guildId: fetchedReaction.message.guild.id,
          });
          let quoteNumber;
          if (!counter) {
            const newCounter = new QuoteCounter({
              guildId: fetchedReaction.message.guild.id,
              counter: 1,
            });
            await newCounter.save();
            quoteNumber = 1;
          } else {
            counter.counter += 1;
            quoteNumber = counter.counter;
            await counter.save();
          }
          let image = null;
          let content = null;
          if (fetchedReaction.message.content.length > 0) {
            content = fetchedReaction.message.content.length > 0;
            if (content.includes('<@')) {
              let users = [];
              let temparray = content.split('<@');
              for (let i = 1; i < temparray.length; i++) {
                const userId = temparray[i].subString(
                  0,
                  temparray[i].indexOf('>'),
                );
                if (userId && userId.length) {
                  const memberObj =
                    await reaction.message.guild.members.fetch(userId);
                  users.push({
                    userId: userId,
                    userName: memberObj.user.displayName,
                  });
                }
              }
              if (users.length > 0) {
                for (let i = 1; i < users.length; i++) {
                  content = content.replace(
                    `<@${users[i].userId}>`,
                    users[i].userName,
                  );
                }
              }
            }
          }
          if (content && fetchedReaction.message.attachments.size === 1) {
            image = await createQuoteFromImage({
              quoteNumber: quoteNumber,
              imageURL: fetchedReaction.message.attachments.first().url,
              username: fetchedReaction.message.author.username,
              text: content,
            });
          } else if (content) {
            image = await createQuote({
              quoteNumber: quoteNumber,
              avatarURL: fetchedReaction.message.author.displayAvatarURL({
                extension: 'png',
                size: 512,
              }),
              quote: content,
              author: fetchedReaction.message.author.username,
            });
          } else {
            image = await createQuoteFromImage({
              quoteNumber: quoteNumber,
              imageURL: fetchedReaction.message.attachments.first().url,
              username: fetchedReaction.message.author.username,
            });
          }

          const attachment = new AttachmentBuilder(image, {
            name: 'quote.png',
          });

          await targetChannel.send({
            content: fetchedReaction.message.url,
            files: [attachment],
          });
        }
      }
    } catch (error) {
      console.log(error);
    }
  },
};
