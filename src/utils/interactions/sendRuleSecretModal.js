const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  LabelBuilder,
} = require('discord.js');
const { confCache } = require('../data/cache');

async function sendRuleSecretModal(interaction) {
  try {
    let frage =
      confCache.get(interaction.guild.id)?.get('RULE_QUESTION') ||
      'Lösungswort:';
    const modal = new ModalBuilder()
      .setTitle('Lösungswort eingeben')
      .setCustomId(`RuleSecretModal`);
    const textInput = new TextInputBuilder()
      .setCustomId('RuleSecretText')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(15);
    const textInputLabel = new LabelBuilder()
      .setLabel(frage)
      .setTextInputComponent(textInput);
    modal.addLabelComponents(textInputLabel);
    await interaction.showModal(modal);
  } catch (err) {
    console.log(err);
  }
}

module.exports = sendRuleSecretModal;
