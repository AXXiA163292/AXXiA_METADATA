import {Client, GatewayIntentBits} from "discord.js";

const {
  BOT_TOKEN,
  ROOM_RELAY_SECRET,
  WORKER_URL="https://axxia163292.axxia163292.workers.dev/"
}=process.env;

if(!BOT_TOKEN||!ROOM_RELAY_SECRET){
  throw new Error(
    "BOT_TOKEN and ROOM_RELAY_SECRET are required."
  );
}

const endpoint=new URL("/room-message",WORKER_URL);

if(endpoint.protocol!=="https:"){
  throw new Error("WORKER_URL must use HTTPS.");
}

const client=new Client({
  intents:[
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const queues=new Map();

client.once("clientReady",c=>{
  console.log(
    `Room shortcut gateway connected as ${c.user.tag}`
  );
});

client.on("messageCreate",message=>{
  if(
    !message.guildId||
    message.author.bot||
    message.webhookId||
    !/^%rm(?:\s|$)/i.test(message.content.trim())
  ){
    return;
  }

  const channelId=message.channelId;

  const task=(queues.get(channelId)||Promise.resolve())
    .catch(()=>{})
    .then(async()=>{
      try{
        const response=await fetch(endpoint,{
          method:"POST",
          headers:{
            "Content-Type":"application/json",
            Authorization:`Bearer ${ROOM_RELAY_SECRET}`
          },
          body:JSON.stringify({
            channel_id:channelId,
            guild_id:message.guildId,
            content:message.content
          }),
          signal:AbortSignal.timeout(25000)
        });

        const result=await response.json();

        if(!response.ok){
          if(
            result.error==="This is not a configured co-op channel."
          ){
            return;
          }

          await message.reply({
            content:String(
              result.error||"Room update failed."
            ).slice(0,1900),
            allowedMentions:{
              parse:[],
              repliedUser:false
            }
          });

        }else{
          await message.react("✅").catch(()=>{});
        }

      }catch(error){
        console.error(
          "Room shortcut failed:",
          error.message
        );

        await message.reply({
          content:"Room service unavailable. Please try /rm or try again later.",
          allowedMentions:{
            parse:[],
            repliedUser:false
          }
        }).catch(()=>{});
      }
    });

  queues.set(channelId,task);

  task.finally(()=>{
    if(queues.get(channelId)===task){
      queues.delete(channelId);
    }
  }).catch(()=>{});
});

client.on("error",error=>{
  console.error("Discord gateway error:",error.message);
});

await client.login(BOT_TOKEN);