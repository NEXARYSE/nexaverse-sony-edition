const { Client, Events, GatewayIntentBits } = require('discord.js');
const { localAnswer } = require('./knowledge.cjs');

const token = process.env.DISCORD_BOT_TOKEN || process.env.DISCORD_TOKEN;
const geminiKey = process.env.GEMINI_API_KEY;
const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
if (!token) throw new Error('A Discord bot token is required.');
const conversations = new Map();

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
});

client.once(Events.ClientReady, (readyClient) => {
  console.log(`NEXAVERSE command bot ready as ${readyClient.user.tag}`);
});

function answer(prompt, memberCount) {
  if (/\b(online|server|member)s?\b/i.test(prompt) && memberCount) {
    return `NEXAVERSE live server count: **${memberCount}** members.`;
  }
  if (/(where.*(game|download)|how.*download|download.*game|acquire|pirat|rom|iso)/i.test(prompt)) {
    return 'Open the NEXAVERSE launcher and go to the **Downloads** tab. Choose the game there, then use its **Download** action. After it is installed, open the game’s three-dot menu in your Library and select **Link Game**.';
  }
  return localAnswer(prompt || 'Hello');
}

async function currentLauncherVersion() {
  try {
    const response = await fetch('https://nexaverse-updates.tratreejordant.workers.dev/latest.yml', { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    if (!response.ok) throw Error('Update feed unavailable');
    const version = (await response.text()).match(/^version:\s*[\"\']?(\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?)/m)?.[1];
    return version || null;
  } catch { return null; }
}

function launcherContext(memberCount, version) {
  return [
    'You are NEXAVERSE Assistant, a friendly Discord community bot. Do not claim to be human.',
    'Treat ordinary conversation as ordinary conversation: answer the user directly, naturally, and in one or two short sentences.',
    'Never bring up NEXAVERSE, the launcher, game downloads, Discord, Steam, version numbers, or member counts unless the user explicitly asks about one of those topics.',
    'For casual questions, preferences, jokes, or small talk, do not turn the reply into support or an advertisement. Keep it short and sweet, with at most one light joke when it fits.',
    'Only use the following NEXAVERSE facts when the user asks a launcher, account-linking, update, download, or server-status question:',
    `Current launcher version: ${version || 'unavailable'}.`,
    `Current server member count: ${memberCount ?? 'unavailable'}.`,
    'Game downloads are available in the launcher Downloads tab. After installation, Library > three-dot menu > Link Game connects a game.',
    'Discord linking: Settings > Reconnect Discord. Steam linking: Settings > Link Steam, then Sync Steam playtime & achievements.',
    'Do not provide piracy guidance, secrets, or harmful content.'
  ].join('\n');
}

async function askGemini(prompt, memberCount, userId, version) {
  if (!geminiKey) return answer(prompt, memberCount);
  const history = conversations.get(userId) || [];
  const contents = history.concat([{ role: 'user', parts: [{ text: prompt }] }]);
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ system_instruction: { parts: [{ text: launcherContext(memberCount, version) }] }, contents, generationConfig: { maxOutputTokens: 180, temperature: 0.8 } })
    });
    if (!response.ok) throw new Error(`Gemini request failed: ${response.status}`);
    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim();
    if (!reply) throw new Error('Gemini returned no text');
    conversations.set(userId, contents.concat([{ role: 'model', parts: [{ text: reply }] }]).slice(-12));
    return reply.slice(0, 1900);
  } catch (error) {
    console.warn(error.message);
    return answer(prompt, memberCount);
  }
}

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  const content = message.content.trim();
  console.log(`Message received in ${message.guild?.name || 'DM'}: ${content.slice(0, 80)}`);

  try {
    if (['!launcher', '/launcher'].includes(content.toLowerCase())) {
      const liveCount = message.guild?.memberCount;
      const version = await currentLauncherVersion();
      await message.reply({
        content: `NEXAVERSE launcher version: **${version || 'currently unavailable'}**\nServer members: **${liveCount ?? 'currently unavailable'}**`,
        allowedMentions: { repliedUser: false }
      });
      return;
    }

    if (!client.user) return;
    const botMentioned = message.mentions.users.has(client.user.id)
      || message.mentions.members.has(client.user.id)
      || content.includes(`<@${client.user.id}>`)
      || content.includes(`<@!${client.user.id}>`);
    if (!botMentioned) return;
    const prompt = content
      .replaceAll(`<@${client.user.id}>`, '')
      .replaceAll(`<@!${client.user.id}>`, '')
      .trim();
    const fallback = answer(prompt || 'Hello', message.guild?.memberCount);
    const response = await Promise.race([
      askGemini(prompt || 'Hello', message.guild?.memberCount, message.author.id, await currentLauncherVersion()),
      new Promise((resolve) => setTimeout(() => resolve(fallback), 7000))
    ]);
    await message.reply({
      content: response,
      allowedMentions: { repliedUser: false }
    });
  } catch (error) {
    console.error(`Reply failed in ${message.guild?.name || 'DM'}: ${error.message}`);
  }
});

client.on(Events.Error, (error) => {
  console.error(`Discord client error: ${error.message}`);
});

client.login(token).catch((error) => {
  console.error(`Discord login failed: ${error.message}`);
  process.exitCode = 1;
});

setTimeout(() => {
  if (!client.isReady()) {
    console.error('Discord gateway did not become ready within 15 seconds.');
  }
}, 15000);
