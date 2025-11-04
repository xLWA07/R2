const Discord = require("discord.js");
const { Poru } = require("poru");
const config = require("./config.json");

const client = new Discord.Client({
  intents: [
    Discord.GatewayIntentBits.Guilds,
    Discord.GatewayIntentBits.GuildVoiceStates,
    Discord.GatewayIntentBits.GuildMessages,
    Discord.GatewayIntentBits.MessageContent
  ],
  partials: [
    Discord.Partials.User,
    Discord.Partials.Channel,
    Discord.Partials.GuildMember,
    Discord.Partials.Message
  ]
});

const nodes = config.lavalink.nodes;
client.poru = new Poru(client, nodes, { library: "discord.js", reconnectTries: 3, defaultPlatform: "ytsearch" });

async function joinVoice() {
  try {
    const guild = await client.guilds.fetch(config.guildId);
    const voiceChannel = await guild.channels.fetch(config.voiceChannelId);
    console.log({ guildId: guild?.id, voiceChannelId: voiceChannel?.id, logChannelId: config.logChannelId });
    if (!voiceChannel || !voiceChannel.isVoiceBased()) {
      console.log("❌ الروم الصوتي غير موجود أو غير صحيح!");
      return;
    }
    let player = client.poru.players.get(guild.id);
    if (!player) {
      const playerOpts = {
        guildId: String(guild.id),
        voiceChannel: String(voiceChannel.id),
        textChannel: String(config.logChannelId),
        selfDeaf: true,
        selfMute: false
      };
      console.log("createPlayer options:", playerOpts);
      player = client.poru.createPlayer(playerOpts);
      console.log("createPlayer returned:", player);
      if (!player || typeof player.guildId === 'undefined') {
        console.error("🚨 Poru لم ينشئ player! هناك مشكلة في البيانات أو لافالينك.");
        return;
      }
      player.connect();
      console.log(`✅ حاول الانضمام للصوتي: (${voiceChannel.name})`);
    } else {
      player.connect();
    }
  } catch (err) {
    console.log("❌ خطأ في الانضمام للروم الصوتي:", err.message);
  }
}

client.on("messageCreate", async (msg) => {
  if (!msg.guild || msg.author.bot) return;
  const match = msg.content.trim().match(/^(?:\((play|p)\)|play|p|شغل?)\s+(.+)/i);
  if (!match) return;
  const query = match[2];
  try {
    const guild = msg.guild;
    const channel = guild.channels.cache.get(config.voiceChannelId)
      || await guild.channels.fetch(config.voiceChannelId);
    console.log({ guild: guild?.id, channel: channel?.id, query });
    let player = client.poru.players.get(guild.id);
    if (!player) {
      const playerOpts = {
        guildId: String(guild.id),
        voiceChannel: String(channel.id),
        textChannel: String(msg.channel.id),
        selfDeaf: true,
        selfMute: false
      };
      console.log("createPlayer from play opts", playerOpts);
      player = client.poru.createPlayer(playerOpts);
      console.log("createPlayer from play =", player);
      if (!player || typeof player.guildId === 'undefined') {
        msg.reply("🚨 فشل إنشاء مشغل الصوت، تحقق من المعرفات أو الاتصال باللافالينك!");
        return;
      }
      player.connect();
    }
    const res = await client.poru.resolve({ query, source: "ytsearch" });
    if (!res || !res.tracks?.length)
      return msg.reply("❌ لم أجد أي نتيجة للأغنية المطلوبة.");
    player.queue.add(res.tracks[0]);
    if (!player.isPlaying && !player.isPaused) await player.play();
    msg.reply(`🎵 أضيفت للطابور: **${res.tracks[0].info.title}**`);
  } catch (e) {
    msg.reply("❌ خطأ أثناء التشغيل الصوتي.\n" + (e.message || ""));
  }
});

client.on("raw", (d) => {
  if (d?.t === "VOICE_STATE_UPDATE" || d?.t === "VOICE_SERVER_UPDATE") {
    client.poru.packetUpdate(d);
  }
});

client.once("ready", async () => {
  console.log(`✅ تم تسجيل دخول البوت كـ ${client.user.tag}`);
  client.poru.init(client);
  await joinVoice();
});

client.login(config.token);