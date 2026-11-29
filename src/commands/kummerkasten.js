const {
  SlashCommandBuilder,
  InteractionContextType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  LabelBuilder,
  PermissionFlagsBits,
} = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kummerkasten')
    .setDescription('Schreibe Nachricht an die Admins.')
    .setContexts([
      InteractionContextType.Guild,
      InteractionContextType.PrivateChannel,
    ])
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  run: async ({ interaction }) => {
    console.log(
      `SlashCommand ${interaction.commandName} was executed by user ${interaction.member.user.tag}`,
    );
    await interaction.reply('Deaktiviert- in Überarbeitung');
    /*
    try {
      const modal = new ModalBuilder()
        .setTitle('Schreibe eine Nachricht.')
        .setCustomId(`feedback-${interaction.user.id}`);
      const textInput = new TextInputBuilder()
        .setCustomId('feedback-input')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(1000);
      const textInputLabel = new LabelBuilder()
        .setLabel('Was möchtest du uns sagen?')
        .setTextInputComponent(textInput);
      modal.addLabelComponents(textInputLabel);
      await interaction.showModal(modal);
    } catch (err) {
      console.log(err);
    }
      */
  },
};
