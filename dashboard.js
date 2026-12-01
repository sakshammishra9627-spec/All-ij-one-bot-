const express = require('express');
const axios = require('axios');
const cookieSession = require('cookie-session');
const { ChannelType } = require('discord.js');

module.exports = function startDashboard(client, getSettings) {
  const app = express();
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieSession({
    name: 'koya_session',
    keys: [process.env.SESSION_SECRET || 'supersecret123'],
    maxAge: 24 * 60 * 60 * 1000
  }));

  const CSS = `
    body{margin:0;font-family:'Segoe UI',sans-serif;background:#111214;color:#f2f3f5}
    .nav{background:#1e1f22;padding:15px 30px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2b2d31}
    .btn{background:#5865f2;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;border:none;cursor:pointer;font-weight:600;display:inline-block}
    .btn:hover{background:#4752c4}
    .container{max-width:950px;margin:30px auto;padding:0 20px}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:20px}
    .card{background:#1e1f22;padding:20px;border-radius:10px;border:1px solid #2b2d31;margin-bottom:20px}
    input,select{width:100%;padding:10px;margin:8px 0 16px;background:#111214;border:1px solid #3f4147;color:#fff;border-radius:6px;box-sizing:border-box}
    label{font-weight:600;font-size:14px;color:#b5bac1}
  `;

  app.get('/', (req, res) => {
    const user = req.session.user;
    res.send(`<!DOCTYPE html><html><head><title>Koya Pro Dashboard</title><style>${CSS}</style></head><body>
      <div class="nav">
        <h2>Koya & Atlanta Pro Dashboard</h2>
        ${user ? `<div>${user.username} &nbsp; <a class="btn" href="/dashboard">My Servers</a> <a class="btn" style="background:#da373c" href="/logout">Logout</a></div>`
               : `<a class="btn" href="/login">Login with Discord</a>`}
      </div>
      <div class="container" style="text-align:center;margin-top:80px">
        <h1>Apne Discord Server ko Koya Pro ki tarah Manage Karein</h1>
        <p style="color:#b5bac1;font-size:18px">Custom Welcome Cards, Auto-Roles, Anti-Link AutoMod, Server Logs aur Leveling.</p><br>
        <a class="btn" style="font-size:18px;padding:14px 28px" href="${user ? '/dashboard' : '/login'}">${user ? 'Open Dashboard' : 'Login with Discord'}</a>
      </div>
    </body></html>`);
  });

      
  app  app.get('/login', (req, res) => {
    const u = new URL('https://discord.com');
    u.searchParams.set('client_id', '1577261637340106872');
    u.searchParams.set('response_type', 'code');
    u.searchParams.set('redirect_uri', 'https://onrender.com');
    u.searchParams.set('scope', 'identify guilds');
    res.redirect(u.toString());
  });
.get('/callback', async (req, res) => {
    if (!req.query.code) return res.redirect('/');
    try {
      const clientId = process.env.CLIENT_ID || client.user.id;
      const redirectUri = process.env.REDIRECT_URI || ('https://' + req.get('host') + '/callback');
      const params = new URLSearchParams({
        client_id: clientId,
              const api = 'https://discord.com';
      const tokenRes = await axios.post(api + '/oauth2/token', params);
      const headers = { Authorization: 'Bearer ' + tokenRes.data.access_token };
      const [userRes, guildsRes] = await Promise.all([
        axios.get(api + '/users/@me', { headers }),
        axios.get(api + '/users/@me/guilds', { headers })
      ]);

      const headers = { Authorization: `Bearer ${tokenRes.data.access_token}` };
      const [userRes, guildsRes] = await Promise.all([
        axios.get('https://discord.com', { headers }),
        axios.get('https://discord.com/guilds', { headers })
      ]);
      req.session.user = userRes.data;
      req.session.guilds = guildsRes.data.filter(g => (BigInt(g.permissions) & BigInt(0x20)) === BigInt(0x20));
      res.redirect('/dashboard');
    } catch (e) {
      res.send('Login Error! Render Environment mein CLIENT_SECRET check karein: ' + (e.response?.data?.error_description || e.message));
    }
  });

  app.get('/logout', (req, res) => {
    req.session = null;
    res.redirect('/');
  });

  app.get('/dashboard', (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    const clientId = process.env.CLIENT_ID || client.user.id;
    const cards = (req.session.guilds || []).map(g => {
      const botIn = client.guilds.cache.has(g.id);
      const invite = `https://discord.com${clientId}&permissions=8&scope=bot%20applications.commands&guild_id=${g.id}`;
      return `<div class="card">
        <h3>${g.name}</h3>
        ${botIn ? `<a class="btn" href="/dashboard/${g.id}">Manage Server</a>`
                : `<a class="btn" style="background:#248046" href="${invite}" target="_blank">+ Invite Bot</a>`}
      </div>`;
    }).join('');

    res.send(`<!DOCTYPE html><html><head><title>Select Server</title><style>${CSS}</style></head><body>
      <div class="nav"><h2>Servers Select Karein</h2><a class="btn" href="/logout">Logout</a></div>
      <div class="container"><div class="grid">${cards}</div></div>
    </body></html>`);
  });

  app.get('/dashboard/:id', (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild) return res.redirect('/dashboard');
    const cfg = getSettings(guild.id);

    const channels = guild.channels.cache.filter(c => c.type === ChannelType.GuildText)
      .map(c => `<option value="${c.id}" ${cfg.welcomeChannel === c.id ? 'selected' : ''}>#${c.name}</option>`).join('');
    const logChannels = guild.channels.cache.filter(c => c.type === ChannelType.GuildText)
      .map(c => `<option value="${c.id}" ${cfg.logChannel === c.id ? 'selected' : ''}>#${c.name}</option>`).join('');
    const roles = guild.roles.cache.filter(r => r.name !== '@everyone' && !r.managed)
      .map(r => `<option value="${r.id}" ${cfg.autoRole === r.id ? 'selected' : ''}>@${r.name}</option>`).join('');

    res.send(`<!DOCTYPE html><html><head><title>${guild.name} Settings</title><style>${CSS}</style></head><body>
      <div class="nav"><h2>${guild.name}</h2><a class="btn" href="/dashboard">Back</a></div>
      <div class="container">
        ${req.query.saved ? '<div class="card" style="border-color:#248046;color:#43b581">Settings Successfully Save Ho Gayi Hain!</div>' : ''}
        <form method="POST" action="/dashboard/${guild.id}">
          <div class="card">
            <h3>Koya Pro Welcome Card Settings</h3>
            <label>Welcome Channel</label>
            <select name="welcomeChannel"><option value="">-- Disabled --</option>${channels}</select>
            <label>Card Layout (Pro)</label>
            <select name="welcomeLayout">
              <option value="left" ${cfg.welcomeLayout === 'left' ? 'selected' : ''}>Left Layout (Pro)</option>
              <option value="right" ${cfg.welcomeLayout === 'right' ? 'selected' : ''}>Right Layout (Pro)</option>
              <option value="classic" ${cfg.welcomeLayout === 'classic' ? 'selected' : ''}>Classic Center</option>
            </select>
            <label>Custom Background Image URL</label>
            <input type="text" name="welcomeBg" value="${cfg.welcomeBg}">
            <label>Welcome Message ({user} tag ke liye)</label>
            <input type="text" name="welcomeMsg" value="${cfg.welcomeMsg}">
          </div>
          <div class="card">
            <h3>Moderation, Auto-Role & Logs</h3>
            <label>Join Auto-Role</label>
            <select name="autoRole"><option value="">-- None --</option>${roles}</select>
            <label>Server Logs Channel</label>
            <select name="logChannel"><option value="">-- Disabled --</option>${logChannels}</select>
            <label><input type="checkbox" name="antiLink" style="width:auto" ${cfg.antiLink ? 'checked' : ''}> Anti-Link AutoMod Enable Karein</label><br><br>
            <label><input type="checkbox" name="levelingEnabled" style="width:auto" ${cfg.levelingEnabled ? 'checked' : ''}> Leveling & XP System Enable Karein</label>
          </div>
          <button class="btn" type="submit" style="font-size:16px;padding:12px 24px">Save All Settings</button>
        </form>
      </div>
    </body></html>`);
  });

  app.post('/dashboard/:id', (req, res) => {
    if (!req.session.user) return res.redirect('/login');
    const cfg = getSettings(req.params.id);
    cfg.welcomeChannel = req.body.welcomeChannel;
    cfg.welcomeLayout = req.body.welcomeLayout;
    cfg.welcomeBg = req.body.welcomeBg;
    cfg.welcomeMsg = req.body.welcomeMsg;
    cfg.autoRole = req.body.autoRole;
    cfg.logChannel = req.body.logChannel;
    cfg.antiLink = req.body.antiLink === 'on';
    cfg.levelingEnabled = req.body.levelingEnabled === 'on';
    res.redirect(`/dashboard/${req.params.id}?saved=1`);
  });

  app.listen(process.env.PORT || 3000, () => console.log('Dashboard Server Live!'));
};
