const kummerkastenModal = require('../../utils/interactions/kummerkastenModal');
const leaderboardPage = require('../../utils/interactions/leaderboardPage');
const ownAnimalsButtons = require('../../utils/interactions/ownAnimalsButtons');
const quizAnswer = require('../../utils/interactions/quizAnswer');
const quizLeaderboardPage = require('../../utils/interactions/quizLeaderboardPage');
const quizModals = require('../../utils/interactions/quizModals');
const roleSelect = require('../../utils/interactions/roleSelect');
const selectMenuButton = require('../../utils/interactions/selectMenuButton');
const shopButtons = require('../../utils/interactions/shopButtons');
const spieleLeaderboardPage = require('../../utils/interactions/spieleLeaderboardPage');
const useItems = require('../../utils/interactions/useItems');
const sendRuleSecretModal = require('../../utils/interactions/sendRuleSecretModal');
const ruleModals = require('../../utils/interactions/ruleModals');
const gluecksrad = require('../../utils/interactions/gluecksrad');

module.exports = {
  run: async (interaction, client) => {
    console.log(`interactionCreate`);
    if (!interaction.customId) {
      return;
    }
    const customId = interaction.customId;
    console.log(
      `interaction ${customId} executed by ${interaction.member.user.tag}`,
    );
    if (customId.includes('useItem')) {
      await useItems(interaction, client);
    } else if (interaction.isModalSubmit()) {
      if (customId === `feedback-${interaction.user.id}`) {
        await kummerkastenModal(interaction);
      } else if (customId.includes('ownAnimals')) {
        await ownAnimalsButtons(interaction);
      } else if (customId.includes(`quizadd-${interaction.user.id}`)) {
        await quizModals(interaction);
      } else if (customId.includes(`RuleSecretModal`)) {
        await ruleModals(interaction);
      }
    } else if (interaction.isButton()) {
      if (customId.includes('lPage')) {
        leaderboardPage(interaction);
      } else if (customId.includes('ownAnimals')) {
        await ownAnimalsButtons(interaction);
      } else if (customId.includes('quiz')) {
        await quizAnswer(interaction);
      } else if (customId.includes('qPage')) {
        await quizLeaderboardPage(interaction, client);
      } else if (customId.includes('selmen_remove')) {
        await selectMenuButton(interaction);
      } else if (customId.includes('shop')) {
        await shopButtons(interaction);
      } else if (customId.includes('spieleLeader')) {
        await spieleLeaderboardPage(interaction);
      } else if (customId.includes('RuleSecretButton')) {
        await sendRuleSecretModal(interaction);
      } else if (customId.includes('gluecksradBtn')) {
        await gluecksrad(interaction);
      }
    } else if (interaction.isStringSelectMenu()) {
      if (customId.includes('selmen_menu')) {
        await roleSelect(interaction);
      }
    }
  },
};
