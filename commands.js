const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType
} = require('discord.js');

const warnings = new Map();
const balances = new Map();

const extraCommands = [
  new SlashCommandBuilder().setName('serverinfo').setDescription('Server ki poori info dekhein'),
  new SlashCommandBuilder().setName('about').setDescription('Bot ke baare mein jaankari'),
  new SlashCommandBuilder().setName('userinfo').setDescription('Member ki info dekhein')
    .addUserOption(o => o.setName('user').setDescription('Member')),
  new SlashCommandBuilder().setName('avatar').setDescription('Member ki photo dekhein')
    .addUserOption(o => o.setName('user').setDescription('Member')),
  new SlashCommandBuilder().setName('warn').setDescription('Member ko warning dein')
    .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Wajah').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  new SlashCommandBuilder().setName('mute').setDescription('Member ko mute karein')
    .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true))
    .addIntegerOption(o => o.setName('minutes').setDescription('Minutes').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  new SlashCommandBuilder().setName('clear').setDescription('Messages delete karein')
    .addIntegerOption(o => o.setName('amount').setDescription('1-100').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder().setName('lock').setDescription('Channel lock karein')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
  new SlashCommandBuilder().setName('unlock').setDescription('Channel unlock karein')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
  new SlashCommandBuilder().setName('ticket-panel').setDescription('Support Ticket panel bhejein')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder().setName('daily').setDescription('Daily coins claim karein'),
  new SlashCommandBuilder().setName('8ball').setDescription('Magic 8ball se sawaal poochein')
    .addStringOption(o => o.setName('question').setDescription('Sawaal').setRequired(true))
].map(c => c.toJSON());
async function handleExtra(i, client) {
  if (i.isButton()) {
    if (i.customId === 'open_ticket') {
      const ch = await i.guild.channels.create({
        name: 'ticket-' + i.user.username,
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: i.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: i.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
        ]
      });
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('close_ticket').setLabel('Close Ticket').setStyle(ButtonStyle.Danger)
      );
      await ch.send({ content: 'Swagat hai ' + i.user + '! Staff jald hi madad karega.', components: [row] });
      return i.reply({ content: 'Ticket ban gaya: ' + ch, ephemeral: true });
    }
    if (i.customId === 'close_ticket') {
      await i.reply('Ticket 5 seconds mein close hoga...');
      setTimeout(() => i.channel.delete().catch(() => {}), 5000);
      return;
    }
  }

  if (!i.isChatInputCommand()) return false;
  const cmd = i.commandName;

  if (cmd === 'serverinfo') {
    const g = i.guild;
    const owner = await g.fetchOwner();
    const embed = new EmbedBuilder().setColor('#5865f2').setTitle(g.name + ' - Server Info')
      .setThumbnail(g.iconURL({ dynamic: true }))
      .addFields(
        { name: 'Owner', value: owner.user.tag, inline: true },
        { name: 'Members', value: String(g.memberCount), inline: true },
        { name: 'Channels', value: String(g.channels.cache.size), inline: true },
        { name: 'Roles', value: String(g.roles.cache.size), inline: true },
        { name: 'Boosts', value: String(g.premiumSubscriptionCount || 0), inline: true }
      );
    await i.reply({ embeds: [embed] });
    return true;
  }

  if (cmd === 'about') {
    const embed = new EmbedBuilder().setColor('#00ffcc').setTitle(client.user.username + ' - About Bot')
      .setDescription('All-in-One Koya & Atlanta Pro Bot with Dashboard, Welcome Cards, AutoMod & Tickets.')
      .addFields(
        { name: 'Servers', value: String(client.guilds.cache.size), inline: true },
        { name: 'Ping', value: client.ws.ping + 'ms', inline: true }
      );
    await i.reply({ embeds: [embed] });
    return true;
  }

  if (cmd === 'userinfo') {
    const m = i.options.getMember('user') || i.member;
    const embed = new EmbedBuilder().setColor('#5865f2').setTitle(m.user.tag)
      .setThumbnail(m.user.displayAvatarURL())
      .addFields({ name: 'ID', value: m.id, inline: true });
    await i.reply({ embeds: [embed] });
    return true;
  }

  if (cmd === 'avatar') {
    const u = i.options.getUser('user') || i.user;
    await i.reply({ embeds: [new EmbedBuilder().setImage(u.displayAvatarURL({ size: 512 }))] });
    return true;
  }

  if (cmd === 'warn') {
    const u = i.options.getUser('user');
    const r = i.options.getString('reason');
    await i.reply('Warning di gayi: ' + u.tag + ' | Wajah: ' + r);
    return true;
  }

  if (cmd === 'mute') {
    const m = i.options.getMember('user');
    const mins = i.options.getInteger('minutes');
    if (!m?.moderatable) { await i.reply({ content: 'Mute nahi kar sakta!', ephemeral: true }); return true; }
    await m.timeout(mins * 60 * 1000);
    await i.reply(m.user.tag + ' ko ' + mins + ' minute mute kiya gaya.');
    return true;
  }

  if (cmd === 'clear') {
    const amt = i.options.getInteger('amount');
    await i.channel.bulkDelete(amt, true);
    await i.reply({ content: amt + ' messages delete!', ephemeral: true });
    return true;
  }

  if (cmd === 'lock') {
    await i.channel.permissionOverwrites.edit(i.guild.id, { SendMessages: false });
    await i.reply('Channel lock ho gaya.');
    return true;
  }

  if (cmd === 'unlock') {
    await i.channel.permissionOverwrites.edit(i.guild.id, { SendMessages: true });
    await i.reply('Channel unlock ho gaya.');
    return true;
  }

  if (cmd === 'ticket-panel') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('open_ticket').setLabel('Create Ticket').setStyle(ButtonStyle.Primary)
    );
    await i.channel.send({ content: 'Support ke liye button dabayein:', components: [row] });
    await i.reply({ content: 'Done!', ephemeral: true });
    return true;
  }

  if (cmd === 'daily') {
    const bal = (balances.get(i.user.id) || 0) + 250;
    balances.set(i.user.id, bal);
    await i.reply('250 coins mile! Balance: ' + bal);
    return true;
  }

  if (cmd === '8ball') {
    const ans = ['Haan bilkul!', 'Nahi.', 'Shayad haan.', '100% pakka!'];
    await i.reply('Jawab: ' + ans[Math.floor(Math.random() * ans.length)]);
    return true;
  }

  return false;
}

module.exports = { extraCommands, handleExtra };
