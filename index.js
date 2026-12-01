const {
  Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder,
  PermissionFlagsBits, EmbedBuilder, AttachmentBuilder
} = require('discord.js');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const startDashboard = require('./dashboard');
const { extraCommands, handleExtra } = require('./commands');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// Server Settings & Levels Memory
const guildSettings = new Map();
const userLevels = new Map();

function getSettings(guildId) {
  if (!guildSettings.has(guildId)) {
    guildSettings.set(guildId, {
      welcomeEnabled: true,
      welcomeChannel: '',
      welcomeLayout: 'left',
      welcomeBg: 'https://unsplash.com',
      welcomeMsg: 'Swagat hai {user} hamare server mein!',
      autoRole: '',
      logChannel: '',
      antiLink: false,
      levelingEnabled: true
    });
  }
  return guildSettings.get(guildId);
}

// Koya Pro Welcome Card Generator
async function generateWelcomeCard(member, cfg) {
  const canvas = createCanvas(900, 350);
  const ctx = canvas.getContext('2d');

  try {
    const bg = await loadImage(cfg.welcomeBg);
    ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
  } catch (err) {
    ctx.fillStyle = '#1e1f22';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  ctx.fillRect(20, 20, canvas.width - 40, canvas.height - 40);

  let avatarX = 140;
  let avatarY = 175;
  let textX = 270;
  let align = 'left';

  if (cfg.welcomeLayout === 'right') {
    avatarX = 760;
    textX = 630;
    align = 'right';
  } else if (cfg.welcomeLayout === 'classic') {
    avatarX = 450;
    avatarY = 115;
    textX = 450;
    align = 'center';
  }

  ctx.textAlign = align;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  const titleY = cfg.welcomeLayout === 'classic' ? 245 : 155;
  ctx.fillText(`WELCOME, ${member.user.username.toUpperCase()}!`, textX, titleY);

  ctx.fillStyle = '#00ffcc';
  ctx.font = '25px sans-serif';
  ctx.fillText(`Member #${member.guild.memberCount} - ${member.guild.name}`, textX, titleY + 45);

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, 85, 0, Math.PI * 2);
  ctx.clip();
  const avatar = await loadImage(member.user.displayAvatarURL({ extension: 'png', size: 256 }));
  ctx.drawImage(avatar, avatarX - 85, avatarY - 85, 170, 170);
  ctx.restore();

  ctx.strokeStyle = '#00ffcc';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, 85, 0, Math.PI * 2);
  ctx.stroke();

  return new AttachmentBuilder(await canvas.encode('png'), { name: 'welcome.png' });
}

// Slash Commands
const commands = [
  new SlashCommandBuilder()
    .setName('level')
    .setDescription('Apna XP aur Level dekhein'),
  new SlashCommandBuilder()
    .setName('test-welcome')
    .setDescription('Welcome card preview dekhein'),
  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Member ko kick karein')
    .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),
  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Member ko ban karein')
    .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
].map(c => c.toJSON());

client.once('ready', async () => {
  console.log(`Bot Online: ${client.user.tag}`);
  const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
    await rest.put(Routes.applicationCommands(client.user.id), { body: [...commands, ...extraCommands] });


// Member Join Event
client.on('guildMemberAdd', async member => {
  const cfg = getSettings(member.guild.id);
  if (cfg.autoRole) {
    await member.roles.add(cfg.autoRole).catch(() => {});
  }
  if (cfg.welcomeEnabled && cfg.welcomeChannel) {
    const ch = member.guild.channels.cache.get(cfg.welcomeChannel);
    if (ch) {
      const card = await generateWelcomeCard(member, cfg);
      const text = cfg.welcomeMsg.replace('{user}', `${member}`);
      ch.send({ content: text, files: [card] });
    }
  }
});

// Message Event (AutoMod + Leveling)
client.on('messageCreate', async msg => {
  if (msg.author.bot || !msg.guild) return;
  const cfg = getSettings(msg.guild.id);

  if (cfg.antiLink && !msg.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
    if (msg.content.includes('discord.gg/') || msg.content.includes('://discord.com')) {
      await msg.delete().catch(() => {});
      const warnMsg = await msg.channel.send(`${msg.author}, invite links allowed nahi hain!`);
      setTimeout(() => warnMsg.delete().catch(() => {}), 4000);
      return;
    }
  }

  if (cfg.levelingEnabled) {
    const key = `${msg.guild.id}-${msg.author.id}`;
    const data = userLevels.get(key) || { xp: 0, level: 1 };
    data.xp += Math.floor(Math.random() * 15) + 10;
    if (data.xp >= data.level * 100) {
      data.level++;
      data.xp = 0;
      msg.channel.send(`Badhai ho ${msg.author}, aap Level ${data.level} par pahunch gaye!`);
    }
    userLevels.set(key, data);
  }
});

// Deleted Message Logs
client.on('messageDelete', async msg => {
  if (!msg.guild || msg.author?.bot) return;
  const cfg = getSettings(msg.guild.id);
  const logCh = msg.guild.channels.cache.get(cfg.logChannel);
  if (logCh) {
    const embed = new EmbedBuilder()
      .setColor('Red')
      .setTitle('Message Deleted')
      .addFields(
        { name: 'User', value: msg.author.tag, inline: true },
        { name: 'Channel', value: `${msg.channel}`, inline: true },
        { name: 'Message', value: msg.content || 'Embed/Media' }
      );
    logCh.send({ embeds: [embed] });
  }
});

// Slash Commands Handler
client.on('interactionCreate', async i => {
    if (await handleExtra(i, client)) return;

  if (!i.isChatInputCommand()) return;

  if (i.commandName === 'level') {
    const data = userLevels.get(`${i.guild.id}-${i.user.id}`) || { xp: 0, level: 1 };
    return i.reply(`${i.user.username} — Level: ${data.level} | XP: ${data.xp}/${data.level * 100}`);
  }

  if (i.commandName === 'test-welcome') {
    await i.deferReply();
    const card = await generateWelcomeCard(i.member, getSettings(i.guild.id));
    return i.editReply({ files: [card] });
  }

  if (i.commandName === 'kick') {
    const m = i.options.getMember('user');
    if (!m?.kickable) return i.reply({ content: 'Kick nahi kar sakta!', ephemeral: true });
    await m.kick();
    return i.reply(`${m.user.tag} ko kick kar diya gaya.`);
  }

  if (i.commandName === 'ban') {
    const m = i.options.getMember('user');
    if (!m?.bannable) return i.reply({ content: 'Ban nahi kar sakta!', ephemeral: true });
    await m.ban();
    return i.reply(`${m.user.tag} ko ban kar diya gaya.`);
  }
});

// Start Web Dashboard & Login Bot
startDashboard(client, getSettings);
client.login(process.env.TOKEN);
