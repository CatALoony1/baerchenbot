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
const Starboard = require('../../models/Starboard');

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
      if (fetchedReaction.message.partial) {
        await fetchedReaction.message.fetch();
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
        const isStarred = await Starboard.findOne({
          messageId: fetchedReaction.message.id,
        });
        if (!isStarred) {
          console.log(
            `Message ${fetchedReaction.message.id} has been starred by ${fetchedReaction.count} users!`,
          );
          if (
            serverConfCache.get(fetchedReaction.message.guild.id) &&
            serverConfCache
              .get(fetchedReaction.message.guild.id)
              .get('QUOTE_ID')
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
            const counter = await QuoteCounter.findOneAndUpdate(
              { guildId: fetchedReaction.message.guild.id },
              { $inc: { counter: 1 } },
              { upsert: true, new: true },
            );
            const quoteNumber = counter.counter;

            let image = null;
            let content = null;
            if (fetchedReaction.message.content.length > 0) {
              content = fetchedReaction.message.content;

              const mentionMatches = [...content.matchAll(/<@!?(\d+)>/g)];
              for (const match of mentionMatches) {
                const fullMention = match[0];
                const userId = match[1];

                const memberObj = await fetchedReaction.message.guild.members
                  .fetch(userId)
                  .catch(() => null);

                const replacement = memberObj
                  ? `@${memberObj.displayName}`
                  : fullMention;
                content = content.replaceAll(fullMention, replacement);
              }
            }

            const hasImageAttachment =
              fetchedReaction.message.attachments.size === 1 &&
              fetchedReaction.message.attachments
                .first()
                .contentType?.startsWith('image/');

            if (content && hasImageAttachment) {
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
            } else if (hasImageAttachment) {
              image = await createQuoteFromImage({
                quoteNumber: quoteNumber,
                imageURL: fetchedReaction.message.attachments.first().url,
                username: fetchedReaction.message.author.username,
              });
            }

            if (image) {
              const attachment = new AttachmentBuilder(image, {
                name: 'quote.png',
              });

              await targetChannel.send({
                content: fetchedReaction.message.url,
                files: [attachment],
              });
            }
            const newStarboard = new Starboard({
              guildId: fetchedReaction.message.guildId,
              userId: fetchedReaction.message.author.id,
              messageId: fetchedReaction.message.id,
            });
            await newStarboard.save();
          }
        }
      }
    } catch (error) {
      console.log(error);
    }
  },
};
