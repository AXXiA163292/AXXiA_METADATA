
const VERSION = "XX!-CATALOG-V17.0";
const APP_ID = "1456950637248905392";
const PUBLIC_KEY = "4fa37685ee01cc00bc6fa83d6052b3de70471413adc5d97e072adcf836744338";
const DIFFICULTIES = [
  "APPEND", "MASTER", "EXPERT",
  "HARD", "NORMAL", "EASY", "GIMMICK"
];

const ROOM_SERVERS = ["EN", "JP", "CN", "KR", "TC"];
const RANKING_URL = "https://xx.axxia163292.workers.dev";

const PREFIXES = {
  APPEND: "ap",
  MASTER: "ms",
  EXPERT: "ex",
  HARD: "hr",
  NORMAL: "nm",
  EASY: "ez",
  GIMMICK: "gm"
};

const COLORS = {
  APPEND: 0xF4B6D2,
  MASTER: 0xC5B4F3,
  EXPERT: 0xF2A6A6,
  HARD: 0xF3C28E,
  NORMAL: 0xA9D9B5,
  EASY: 0xA9CFF0,
  GIMMICK: 0x808080
};

const SONG_INFO_COLOR = 0xF4B6D2;
const UNKNOWN_DIFFICULTY_COLOR = 0x808080;
const FENCE = "\x60\x60\x60";

// Worker variables:
// ADMIN_KEY
// BOT_TOKEN
// RENDER_URL
// RENDER_SECRET
// ROOM_RELAY_SECRET
// ROOM_CHANNEL_IDS
// CHART_ALLOWED_HOSTS

const DIFF_CHOICES = DIFFICULTIES.map(x => ({
  name: x,
  value: x
}));

const COMMANDS = [
  {
    name: "performance_points",
    description: "Calculate performance points",
    options: [
      {type:3,name:"song",description:"XX! song title, artist or ID",autocomplete:true},
      {type:4,name:"great",description:"Great judgments",min_value:0},
      {type:4,name:"good",description:"Good judgments",min_value:0},
      {type:4,name:"bad",description:"Bad judgments",min_value:0},
      {type:4,name:"miss",description:"Miss judgments",min_value:0},
      {type:4,name:"combo",description:"Maximum combo",min_value:0},
      {type:3,name:"difficulty",description:"Chart difficulty",autocomplete:true},
      {type:10,name:"constant",description:"Chart constant",min_value:1,max_value:50},
      {type:4,name:"nc",description:"Chart total note count",min_value:1},
      {type:10,name:"speed",description:"Playback speed",min_value:0.5,max_value:2}
    ]
  },
  {
    name: "song_info",
    description: "Find a song and its difficulties on XX! (Project SEKAI, Custom or Hololive)",
    options: [
      {type:3,name:"song",description:"XX! song title, artist or ID",required:true,autocomplete:true}
    ]
  },
  {
    name: "chart_info",
    description: "View XX! chart information, ratings, notes and links",
    options: [
      {type:3,name:"song",description:"XX! song title, artist or ID",required:true,autocomplete:true},
      {type:3,name:"difficulty",description:"Chart difficulty",required:false,autocomplete:true}
    ]
  },
  {
    name: "chart_preview",
    description: "Show an XX! chart preview or generate one from a public level URL",
    options: [
      {
        type:3,
        name:"song",
        description:"XX! song, song ID or public Sonolus level URL",
        required:true,
        autocomplete:true
      },
      {
        type:3,
        name:"difficulty",
        description:"Chart difficulty",
        required:false,
        autocomplete:true
      }
    ]
  },
    {
    name: "xx_leaderboard",
    description: "View the seasonal !NDEX leaderboard",
    options: [
      {type:4,name:"page",description:"Leaderboard page",min_value:1},
      {type:3,name:"season",description:"Season e.g. 2027-WINTER",max_length:20}
    ]
  },
  {
    name: "xx_top",
    description: "View the best individual ranked performances",
    options: [
      {type:3,name:"handle",description:"Optional Sonolus handle",max_length:20},
      {type:3,name:"season",description:"Season e.g. 2027-WINTER",max_length:20}
    ]
  },
  {
    name: "xx_b39",
    description: "View a player's best 39 ranked performances",
    options: [
      {type:3,name:"handle",description:"Optional Sonolus handle",max_length:20},
      {type:3,name:"season",description:"Season e.g. 2027-WINTER",max_length:20}
    ]
  },
  {
    name: "rm",
    description: "Set the co-op room code and server",
    contexts: [0],
    options: [
      {
        type:3,
        name:"room_code",
        description:"Five digit room code",
        required:true,
        min_length:5,
        max_length:5
      },
      {
        type:3,
        name:"server",
        description:"Game server (EN by default)",
        choices:ROOM_SERVERS.map(server=>({
          name:server,
          value:server
        }))
      }
    ]
  }
].map(c=>({
  ...c,
  integration_types:[0],
  contexts:c.contexts||[0,1]
}));

// ---------- WORKER EVENTS ----------

addEventListener("fetch",event=>{
  event.respondWith(
    handleRequest(event.request,event).catch(error=>{
      console.error("Request failed",error);
      return new Response("Internal error",{status:500});
    })
  );
});

addEventListener("scheduled",event=>{
  if(globalThis.RENDER_URL){
    event.waitUntil(
      fetch(
        globalThis.RENDER_URL.replace(/\/render\/?$/,"/")
      ).catch(()=>{})
    );
  }
});

// ---------- REQUEST HANDLING ----------

async function handleRequest(request,event){
  try{
    const url=new URL(request.url);

    if(url.pathname==="/register"){
      return await registerCommands(request);
    }

    if(url.pathname==="/room-message"){
      return await handleRoomRelay(request);
    }

    if(url.pathname.startsWith("/download/")){
      return await downloadChart(
        decodeURIComponent(url.pathname.split("/").pop())
      );
    }

    if(request.method==="GET"&&url.pathname==="/"){
      return json({ok:true,version:VERSION});
    }

    if(request.method!=="POST"){
      return new Response("Method not allowed",{status:405});
    }

    if(!await verifyDiscordRequest(request)){
      return new Response("Invalid request signature",{status:401});
    }

    const interaction=await request.json();

    if(interaction.type===1){
      return json({type:1});
    }

    if(interaction.type===4){
      return await handleAutocomplete(interaction);
    }

    if(interaction.type===2){
      return await handleCommand(interaction,event);
    }

    if(interaction.type===3){
      if(/^xx-(chart|preview):/.test(interaction.data?.custom_id||""))return handleSongComponent(interaction,event);
      return await handleRankingComponent(interaction,event);
    }

    return json({
      type:4,
      data:{
        content:"Unsupported interaction.",
        flags:64
      }
    });

  }catch(error){
    console.error("Interaction failed",error);

    return json({
      type:4,
      data:{
        content:"An error occurred: "+String(error?.message||error),
        flags:64
      }
    });
  }
}

async function verifyDiscordRequest(request){
  const signature=request.headers.get("x-signature-ed25519");
  const timestamp=request.headers.get("x-signature-timestamp");

  if(!signature||!timestamp){
    return false;
  }

  const body=await request.clone().text();

  try{
    const key=await crypto.subtle.importKey(
      "raw",
      hexToBytes(PUBLIC_KEY),
      {name:"Ed25519"},
      false,
      ["verify"]
    );

    return await crypto.subtle.verify(
      {name:"Ed25519"},
      key,
      hexToBytes(signature),
      new TextEncoder().encode(timestamp+body)
    );

  }catch{
    return false;
  }
}

function hexToBytes(hex){
  const out=new Uint8Array(hex.length/2);

  for(let i=0;i<out.length;i++){
    out[i]=parseInt(hex.slice(i*2,i*2+2),16);
  }

  return out;
}

// ---------- REGISTER COMMANDS ----------

async function registerCommands(request){
  if(request.method==="GET"){
    return new Response(`
      <!DOCTYPE html>
      <html>
      <body style="background:#111;color:white;font-family:Arial;padding:30px">
        <pre id="result">Registering commands...</pre>
        <script>
          const key = decodeURIComponent(location.hash.slice(1))
            || prompt("Enter ADMIN_KEY");

          history.replaceState(null, "", "/register");

          if (!key) {
            document.getElementById("result").textContent =
              "Registration cancelled.";
          } else {
            fetch("/register", {
              method: "POST",
              headers: {
                Authorization: "Bearer " + key
              }
            }).then(async r => {
              document.getElementById("result").textContent =
                r.ok
                  ? "Commands successfully registered!"
                  : "Error " + r.status + ": " + await r.text();
            }).catch(e => {
              document.getElementById("result").textContent = e.message;
            });
          }
        </script>
      </body>
      </html>
    `,{
      headers:{
        "Content-Type":"text/html;charset=UTF-8",
        "Cache-Control":"no-store"
      }
    });
  }

  if(request.method!=="POST"){
    return new Response("Method not allowed",{status:405});
  }

  if(
    !globalThis.ADMIN_KEY||
    request.headers.get("authorization")!=="Bearer "+globalThis.ADMIN_KEY
  ){
    return new Response("Unauthorized",{status:401});
  }

  const response=await fetch(
    `https://discord.com/api/v10/applications/${APP_ID}/commands`,
    {
      method:"PUT",
      headers:{
        "Authorization":"Bot "+globalThis.BOT_TOKEN,
        "Content-Type":"application/json"
      },
      body:JSON.stringify(
        COMMANDS.map(c=>({
          ...c,
          contexts:c.name==="rm"?[0]:[0,1,2]
        }))
      )
    }
  );

  return new Response(await response.text(),{
    status:response.status,
    headers:{"Content-Type":"application/json"}
  });
}

// ---------- AUTOCOMPLETE ----------

async function handleAutocomplete(interaction){
  const reply=choices=>json({type:8,data:{choices}});
  const command=interaction.data.name;
  if(!["performance_points","song_info","chart_info","chart_preview"].includes(command))return reply([]);
  const options=interaction.data.options||[];
  const focused=options.find(o=>o.focused);
  if(!focused)return reply([]);
  const query=clean(focused.value);
  const input=clean(options.find(o=>o.name==="song")?.value);
  try{
    if(focused.name==="difficulty"){
      if(!input&&command==="performance_points")return reply(DIFF_CHOICES.filter(v=>v.name.toLowerCase().includes(query.toLowerCase())));
      if(!input)return reply([]);
      const {song}=await chooseSong(input,1850);
      if(!song)return reply([]);
      return reply(getAvailableCharts(song).filter(c=>c.difficulty.toLowerCase().includes(query.toLowerCase())||c.prefix===query.toLowerCase())
        .map(c=>({name:labelFor(c),value:c.difficulty})));
    }
    if(focused.name!=="song")return reply([]);
    if(isChartReference(query)){
      const ref=parseSelection(query);
      if(ref.url&&(command!=="chart_preview"||!parseSonolusLevelUrl(ref.url.href)||ref.url.search||ref.url.hash))return reply([]);
      return reply(query.length<=100?[{name:query,value:query}]:[]);
    }
    const matches=selections(await getSongs(1850),query);
    return reply(matches.map(row=>{
      const suffix=" · "+sources[row.kind]+" · "+row.id;
      return {name:truncate(row.displayTitle,100-suffix.length)+suffix,value:selectionKey(row)};
    }));
  }catch{return reply([])}
}

// ---------- COMMAND HANDLING ----------

async function handleCommand(interaction,event){
  const name=interaction.data.name;

  const options=Object.fromEntries(
    (interaction.data.options||[]).map(x=>[x.name,x.value])
  );

  if(name==="xx_leaderboard"||name==="xx_top"){
    event.waitUntil(runRankingCommand(interaction,options));
    return json({type:5});
  }

  if(name==="xx_b39"){
    event.waitUntil(runBestPerformancesCommand(interaction,options));
    return json({type:5});
  }

  if(name==="rm"){
    event.waitUntil(runRoomSlash(interaction,options));
    return json({type:5,data:{flags:64}});
  }

  if(["song_info","chart_info","performance_points","chart_preview"].includes(name)){
    // Discord must receive an acknowledgement before slower catalog calls.
    event.waitUntil(runSiteCommand(interaction,name,options));
    return json({type:5});
  }
  return json({type:4,data:{content:"Unknown command.",flags:64}});
}

function handleSongComponent(interaction,event){
  const match=clean(interaction.data.custom_id).match(/^xx-(chart|preview):((?:official|custom|hololive):[\w.-]+:\d+)(?::(ez|nm|hr|ex|ms|ap))?$/);
  const difficulty=match?.[3]||interaction.data.values?.[0];
  if(!match||!modes.some(d=>d===difficulty||PREFIXES[d]===difficulty)){
    return json({type:4,data:{content:"Select a current chart from /song_info.",flags:64}});
  }
  const options={song:match[2],difficulty};
  event.waitUntil(runSiteCommand(interaction,match[1]==="chart"?"chart_info":"chart_preview",options));
  return json({type:5,data:{flags:64}});
}
async function runSiteCommand(interaction,name,options){
  const hook="https://discord.com/api/v10/webhooks/"+APP_ID+"/"+interaction.token+"/messages/@original";
  const update=async payload=>{
    const response=await fetch(hook,{method:"PATCH",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({...payload,allowed_mentions:{parse:[]}}),signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw new Error("Discord could not display this result.");
  };
  try{
    const result=name==="chart_preview"?await handleChartPreview(interaction,options):
      name==="song_info"?await handleSongInfo(options):
      name==="chart_info"?await handleChartInfo(options):await handlePerformancePoints(options);
    if(result){
      const {flags,...payload}=result;
      await update(payload);
    }
  }catch(error){
    const text=error.name==="TimeoutError"||error.name==="AbortError"?"The request timed out. Please try again.":error.message;
    try{await update({content:truncate(text||"Could not load this chart.",400),embeds:[],components:[]})}
    catch{console.warn("Could not update a Discord song interaction.")}
  }
}

// ---------- SEASONAL RANKING ----------

function rankingText(value,limit=80){
  return clean(value).replace(/[\r\n]+/g," ").replace(/([\\`*_~|>])/g,"\\$1").slice(0,limit);
}

async function handleRankingComponent(interaction,event){
  const customId=String(interaction.data?.custom_id||"");

  const b39=customId.match(
    /^xx-b39:(\d{1,2}):(current|\d{4}-(?:WINTER|SPRING|SUMMER|AUTUMN)):(\d{1,20})$/
  );

  if(b39){
    const page=Math.max(1,Math.min(13,Number(b39[1])||1));
    const season=b39[2]==="current"?undefined:b39[2];
    const handle=b39[3];

    event.waitUntil(
      runBestPerformancesCommand(interaction,{
        page,
        handle,
        ...(season?{season}:{})
      })
    );

    return json({type:6});
  }

  const match=customId.match(
    /^xx-top:(\d{1,5}):(current|\d{4}-(?:WINTER|SPRING|SUMMER|AUTUMN)):(all|\d{1,20})$/
  );

  if(!match){
    return json({
      type:4,
      data:{
        content:"This ranking button is invalid or expired.",
        flags:64
      }
    });
  }

  const page=Math.max(1,Math.min(10000,Number(match[1])||1));
  const season=match[2]==="current"?undefined:match[2];
  const handle=match[3]==="all"?undefined:match[3];

  event.waitUntil(
    runRankingCommand(
      interaction,
      {
        page,
        ...(season?{season}:{}),
        ...(handle?{handle}:{})
      },
      true
    )
  );

  return json({type:6});
}

async function runRankingCommand(interaction,options,topOverride=false){
  const hook=`https://discord.com/api/v10/webhooks/${APP_ID}/${interaction.token}/messages/@original`;

  const updateMessage=async payload=>{
    const response=await fetch(hook,{
      method:"PATCH",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(payload),
      signal:AbortSignal.timeout(10000)
    });

    if(!response.ok){
      const body=await response.text();
      throw new Error(`Discord response update failed (${response.status}): ${body.slice(0,300)}`);
    }

    return response;
  };

  try{
    const top=topOverride||interaction.data?.name==="xx_top";
    const page=Math.max(1,Math.min(10000,Math.trunc(Number(options.page)||1)));
    const season=clean(options.season||"").toUpperCase();
    const handle=clean(options.handle||"").replace(/^#/,"");

    const url=new URL(
      top?"/api/top-performance":"/api/ranked",
      RANKING_URL
    );

    url.searchParams.set("page",String(page));

    if(season){
      url.searchParams.set("season",season);
    }

    if(top&&handle){
      url.searchParams.set("handle",handle);
    }

    const response=await fetch(url,{
      headers:{Accept:"application/json"},
      signal:AbortSignal.timeout(12000)
    });

    const raw=await response.text();
    let data;

    try{
      data=raw?JSON.parse(raw):{};
    }catch{
      const body=raw.replace(/\s+/g," ").trim().slice(0,240);

      if(/\berror code:\s*1042\b/i.test(raw)){
        throw new Error("Cloudflare error 1042. The bot Worker cannot fetch the multiplayer Worker. Check global_fetch_strictly_public and confirm the multiplayer Worker has its workers.dev URL enabled.");
      }

      throw new Error(`Ranking API returned a non-JSON response (HTTP ${response.status}): ${body||"empty response"}`);
    }

    if(!response.ok){
      throw new Error(
        data.detail||
        data.message||
        data.title||
        data.error_name||
        `Ranking API HTTP ${response.status}.`
      );
    }

    const records=top?data.performances:data.players;

    if(!Array.isArray(records)){
      throw new Error("The ranking API returned an unexpected response.");
    }

            const lines=top
  ?records.map(p=>`${p.rank} • ${Number(p.pp).toFixed(1)}pp • ${rankingText(p.title,65)} ${p.grade} | ${Number(p.rating).toFixed(p.appendApplied?2:1)} · ${rankingText(p.name||p.handle,40)}`)
  :records.map(p=>`**#${p.rank} · ${Math.trunc(p.index)}** • ${rankingText(p.name||p.handle,40)} #${p.handle} · ${p.plays} plays · ${p.wins}W ${p.losses}L`);

    const description=[];
    let size=0;

    for(const line of lines){
      if(size+line.length+1>3950)break;
      description.push(line);
      size+=line.length+1;
    }

    const pageCount=Math.max(1,Math.trunc(Number(data.pageCount)||1));
    const currentPage=Math.max(1,Math.min(pageCount,Math.trunc(Number(data.page)||page)));

    const buttonSeason=season||"current";
    const buttonHandle=top&&/^\d{1,20}$/.test(handle)?handle:"all";

        const components=top&&pageCount>1?[
      {
        type:1,
        components:[
          {
            type:2,
            style:2,
            label:"Previous",
            custom_id:`xx-top:${currentPage-1}:${buttonSeason}:${buttonHandle}`,
            disabled:currentPage<=1
          },
          {
            type:2,
            style:1,
            label:"Next",
            custom_id:`xx-top:${currentPage+1}:${buttonSeason}:${buttonHandle}`,
            disabled:currentPage>=pageCount
          }
        ]
      }
    ]:[];

    const footer=[
  data.season?.label||season||"Current season",
  data.season?.startsAt&&data.season?.endDate?`${new Date(data.season.startsAt).toLocaleDateString("en-GB",{timeZone:"UTC"})} - ${new Date(data.season.endDate+"T00:00:00Z").toLocaleDateString("en-GB",{timeZone:"UTC"})} UTC`:null,
  `Page ${currentPage}/${pageCount}`
].filter(Boolean).join(" · ");

    await updateMessage({
      content:"",
      embeds:[
        {
          title:top?"XX! · TOP PERFORMANCES":"XX! · !NDEX",
          description:description.join("\n")||"No ranked performances this season.",
          color:SONG_INFO_COLOR,
          footer:{text:footer}
        }
      ],
      components,
      allowed_mentions:{parse:[]}
    });

  }catch(error){
    const message="Ranking error: "+String(error?.message||error).slice(0,1500);

    console.error("Ranking command failed:",error);

    try{
      await updateMessage({
        content:message,
        embeds:[],
        components:[],
        allowed_mentions:{parse:[]}
      });
    }catch(updateError){
      console.error("Could not send ranking error to Discord:",updateError);
    }
  }
}

async function runBestPerformancesCommand(interaction,options){
  const hook=`https://discord.com/api/v10/webhooks/${APP_ID}/${interaction.token}/messages/@original`;

  const updateMessage=async payload=>{
    const response=await fetch(hook,{
      method:"PATCH",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(payload),
      signal:AbortSignal.timeout(10000)
    });

    if(!response.ok){
      const body=await response.text();
      throw new Error(`Discord response update failed (${response.status}): ${body.slice(0,300)}`);
    }

    return response;
  };

  try{
    const handle=clean(options.handle||"").replace(/^#/,"");
    const season=clean(options.season||"").toUpperCase();
    const requestedPage=Math.max(1,Math.min(13,Math.trunc(Number(options.page)||1)));
    const discordId=interaction.member?.user?.id||interaction.user?.id||"";

    if(handle&&!/^\d+$/.test(handle)){
      throw new Error("Invalid Sonolus handle.");
    }

    const url=new URL("/api/best-performances",RANKING_URL);

    if(handle){
      url.searchParams.set("handle",handle);
    }else if(discordId){
      url.searchParams.set("discordId",discordId);
    }else{
      throw new Error("Could not identify your Discord account.");
    }

    if(season){
      url.searchParams.set("season",season);
    }

    const response=await fetch(url,{
      headers:{Accept:"application/json"},
      signal:AbortSignal.timeout(12000)
    });

    const raw=await response.text();
    let data;

    try{
      data=raw?JSON.parse(raw):{};
    }catch{
      throw new Error(`Best performances API returned invalid JSON (HTTP ${response.status}).`);
    }

    if(!response.ok){
      throw new Error(data.message||data.detail||`Best performances API HTTP ${response.status}.`);
    }

    if(!Array.isArray(data.performances)){
      throw new Error("The best performances API returned an unexpected response.");
    }

        const gradeName=grade=>
      grade==="AP"?"ALL PERFECT":
      grade==="FC"?"FULL COMBO":
      grade==="P"?"PASS":
      grade==="F"?"FAILED":
      grade;

    const perPage=3;
    const pageCount=Math.max(1,Math.min(13,Math.ceil(data.performances.length/perPage)));
    const currentPage=Math.min(requestedPage,pageCount);
    const start=(currentPage-1)*perPage;
    const visible=data.performances.slice(start,start+perPage);

    const embeds=visible.map(p=>{
      const difficulty=clean(p.difficulty).toUpperCase();
      const color=COLORS[difficulty]||UNKNOWN_DIFFICULTY_COLOR;
      const statsAvailable=p.statsAvailable===true;

      const constant=Number(p.baseConstant);
      const chartRating=Number(p.rating);
      const playLevel=Number(p.playLevel);

      const constantText=Number.isFinite(constant)
        ?String(Number(constant.toFixed(1)))
        :"Unavailable";

      const chartRatingText=Number.isFinite(chartRating)
        ?chartRating.toFixed(2)
        :"Unavailable";

            const playLevelText=Number.isFinite(playLevel)
        ?String(playLevel)
        :"Unavailable";

      const judgmentOffsets=[
        ["Top+",1.6],
        ["Top",0.9],
        ["High",0.6],
        ["Unclear",0.5],
        ["Appropriate",0.3],
        ["Lower",0],
        ["Last Place",-0.3],
        ["Lowest-",-1]
      ];

      const inferredJudgment=
        p.constantSource!=="39s"&&Number.isFinite(playLevel)&&Number.isFinite(constant)
          ?judgmentOffsets.find(([,offset])=>
              Math.abs(Math.round((playLevel+offset)*10)/10-constant)<0.051
            )?.[0]||"Unavailable"
          :null;

      const judgment=clean(p.judgment)||inferredJudgment||null;

      const detail=statsAvailable&&p.combo!=null&&
        p.great!=null&&p.good!=null&&p.miss!=null
          ?`${p.combo}x (${p.great}-${p.good}-${p.miss})`
          :"Detail Unavailable";

            const description=[
        `**${gradeName(p.grade)} • ${Number(p.pp).toFixed(2)}pp**`,
        ...(judgment&&judgment!=="Unavailable"?[`Judgment • ${judgment}`]:[]),
        `Constant • \`${constantText}\`${difficulty==="APPEND"?` (\`${chartRatingText}\`)`:""}`,
        `\`${detail}\``
      ].join("\n");

      const embed={
        title:`${p.rank} • ${rankingText(p.title,150)} ${difficulty}`,
        description,
        color
      };

      if(typeof p.jacketUrl==="string"&&/^https?:\/\//i.test(p.jacketUrl)){
        embed.thumbnail={url:p.jacketUrl};
      }

      return embed;
    });

    if(!embeds.length){
      embeds.push({
        title:"XX! · B39",
        description:"No ranked performances found.",
        color:SONG_INFO_COLOR
      });
    }

    const buttonSeason=season||"current";
    const buttonHandle=String(data.handle||handle);

    const components=pageCount>1?[
      {
        type:1,
        components:[
          {
            type:2,
            style:2,
            label:"Previous",
            custom_id:`xx-b39:${currentPage-1}:${buttonSeason}:${buttonHandle}`,
            disabled:currentPage<=1
          },
          {
            type:2,
            style:1,
            label:"Next",
            custom_id:`xx-b39:${currentPage+1}:${buttonSeason}:${buttonHandle}`,
            disabled:currentPage>=pageCount
          }
        ]
      }
    ]:[];

    await updateMessage({
      content:`## **${rankingText(data.name||data.handle,60)} · ${data.season?.label||season||"Current season"} #${data.rank} · !NDEX ${Number(data.totalPP).toFixed(1)}**`,
      embeds,
      components,
      allowed_mentions:{parse:[]}
    });

  }catch(error){
    const message="B39 error: "+String(error?.message||error).slice(0,1500);

    console.error("Best performances command failed:",error);

    try{
      await updateMessage({
        content:message,
        embeds:[],
        components:[],
        allowed_mentions:{parse:[]}
      });
    }catch(updateError){
      console.error("Could not send B39 error to Discord:",updateError);
    }
  }
}

// ---------- XX! public catalog ----------
// Keep only public search rows between keystrokes, never request credentials,
// pending Workers I/O or detail responses. Recheck the selected chart on XX!.
const sources={official:"Project SEKAI",custom:"Custom",hololive:"Hololive"};
const regions=["jp","en","tc","kr","cn"];
const searchCache=new Map();
const modes=DIFFICULTIES.filter(d=>d!=="GIMMICK");
const titleField=/title|alias/i;
const songKey=s=>s.kind+":"+s.id;
// XX! verifies the ID and resolves a moved row. Keep both in menu values so
// a button click on another Worker instance doesn't need the entire index.
const selectionKey=s=>songKey(s)+":"+s.row;
const songPage=(s,c)=>RANKING_URL+(c?"/#":"/")+"songs/"+s.kind+"/"+encodeURIComponent(s.id)+(c?"?difficulty="+c.prefix:"");
const songAPI=s=>RANKING_URL+"/api/songs?v=5&kind="+s.kind+"&row="+s.row+"&id="+encodeURIComponent(s.id);
const chartAPI=(s,c)=>songAPI(s)+"&chart="+c.prefix;
const yes=v=>/^(true|1)$/i.test(clean(v));
const labelFor=c=>c.difficulty+" Lv."+c.level+(c.plus?"+":"");
const siteTitle=s=>[s.displayTitle,s.romanizedTitle,s.title_en,s.title_jp,s.translatedTitle,s.title_kr,s.title_cn,s.title_tc,s.title].find(validValue);
function safeLink(value){
  if(!validValue(value))return "";
  try{
    const url=new URL(value);
    if(url.protocol==="https:"&&!url.username&&!url.password&&url.href.length<=1200)return url.href;
  }catch{}
  return "";
}

function fold(value){
  const text=clean(value).normalize("NFKC").toLowerCase().normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu,"$1").normalize("NFC");
  return text.replace(/[\s\p{P}\p{S}]/gu,"")||text;
}
function indexValue(target,value,memo){
  if(!value)return;
  if(typeof value==="object"){
    for(const entry of Object.values(value))indexValue(target,entry,memo);
    return;
  }
  if(!memo.has(value))memo.set(value,validValue(value)?fold(value):"");
  const key=memo.get(value);
  if(key&&!target.includes(key))target.push(key);
}
function visibleChart(song,p){
  if(!(Number(song[p+"PlayLevel"])>0)||/^private$/i.test(clean(song[p+"Privacy"])))return false;
  const source=song[p+"SourceId"]||song.id;
  return !/^X/i.test(source)||yes(song[p+"RankedEligible"]);
}
function catalogRow(raw,source,memo){
  if(!raw||!validValue(raw.id)||!Number.isSafeInteger(Number(raw.row))||Number(raw.row)<2)return null;
  const kind=source==="official"&&yes(raw.hololive)?"hololive":source;
  const row={id:clean(raw.id),kind,row:Number(raw.row),displayTitle:clean(siteTitle(raw))};
  // Keep the search record small. Difficulty availability follows the website
  // even where note counts are still being measured.
  if(!row.displayTitle||selectionKey(row).length>85)return null;
  row.titles=[];
  row.other=[row.id.toLowerCase(),sources[kind].toLowerCase().replace(" ","")];
  if(kind==="official")row.other.push("pjsk");
  for(const key of ["displayCreatorArtist","unit","characterNames","characterGroupNames","singerDisplayName"]){
    indexValue(row.other,raw[key],memo);
  }
  let total=0;
  for(const name of modes){
    const p=PREFIXES[name];
    if(!visibleChart(raw,p))continue;
    total++;
    for(const k of ["PlayLevel","IsPlus","TotalNoteCount","LevelLink","LevelLinkSbuga","LvlId","RankedEligible"]){
      if(raw[p+k])row[p+k]=raw[p+k];
    }
    indexValue(row.other,raw[p+"Charters"],memo);
  }
  if(!total)return null;
  for(const key in raw)if(titleField.test(key)&&!/(url|link|image|jacket|slug|count)$/i.test(key)){
    indexValue(row.titles,raw[key],memo);
  }
  return row;
}
async function siteJSON(url,timeout=9000,options={}){
  const result=await fetch(url,{...options,redirect:"error",signal:AbortSignal.timeout(timeout)});
  if(!result.ok)throw new Error(result.status===404?"This song is no longer available on XX!.":"XX! is temporarily unavailable. Try again shortly.");
  return result.json();
}
async function loadSource(source,timeout){
  const cached=searchCache.get(source);
  if(cached?.expires>Date.now())return cached.rows;
  const data=await siteJSON(RANKING_URL+"/api/songs?v=5&kind="+source,timeout);
  if(!Array.isArray(data))throw new Error("Invalid XX! catalog response.");
  const memo=new Map();
  const rows=data.map(raw=>catalogRow(raw,source,memo)).filter(Boolean);
  searchCache.set(source,{rows,expires:Date.now()+(source==="custom"?30000:300000)});
  return rows;
}
async function getSongs(timeout=9000,kind=""){
  const requested=kind?[kind==="hololive"?"official":kind]:["official","custom"];
  const results=await Promise.allSettled(requested.map(k=>loadSource(k,timeout)));
  if(results.every(x=>x.status==="rejected"))throw new Error("Cannot load the XX! song list. Try again shortly.");
  const songs=results.flatMap(x=>x.status==="fulfilled"?x.value:[]);
  return kind?songs.filter(s=>s.kind===kind):songs;
}
function selections(songs,value,limit=25){
  const raw=clean(value),key=raw.toLowerCase(),q=fold(raw);
  if(/^(official|custom|hololive):/i.test(raw))return songs.filter(s=>songKey(s).toLowerCase()===key||selectionKey(s).toLowerCase()===key);
  const terms=raw.split(/\s+/).map(fold).filter(Boolean);
  const buckets=Array.from({length:6},()=>[]);
  for(const s of songs){
    const rank=!q?5:s.id.toLowerCase()===key?0:s.titles.includes(q)?1:
      s.titles.some(t=>t.startsWith(q))?2:s.titles.some(t=>t.includes(q))?3:
      s.other.some(t=>t.includes(q))?4:terms.length>1&&terms.every(w=>s.titles.some(t=>t.includes(w))||s.other.some(t=>t.includes(w)))?5:-1;
    if(rank>=0)buckets[rank].push(s);
  }
  // Interleave equal matches so all sources are accessible in Discord's 25 slots.
  const list=[];
  for(const bucket of buckets){
    if(!bucket.length)continue;
    const groups=Object.keys(sources).map(kind=>bucket.filter(s=>s.kind===kind));
    for(let i=0;i<bucket.length;i++){
      for(const group of groups)if(group[i]){
        list.push(group[i]);
        if(list.length===limit)return list;
      }
    }
  }
  return list;
}
function findSong(songs,value){
  if(!clean(value))return null;
  const [first,second]=selections(songs,value,2);
  if(first&&second&&(first.id===second.id&&first.id===clean(value)||
      first.titles.includes(fold(value))&&second.titles.includes(fold(value)))){
    throw new Error("Multiple songs match. Select the source and ID from autocomplete.");
  }
  return first||null;
}
function parseSelection(raw){
  const value=clean(raw).replace(/^<(.+)>$/,"$1");
  const pick=value.match(/^(official|custom|hololive):([\w.-]+):(\d{1,6})$/);
  if(pick&&Number(pick[3])>=2)return {row:{kind:pick[1],id:pick[2],row:Number(pick[3])}};
  const typed=value.match(/^(official|custom|hololive):(.+)$/i);
  if(typed)return {kind:typed[1].toLowerCase(),value};
  if(!isChartReference(value))return {value};
  let url;
  try{url=new URL(value.replace(/^sonolus:/i,"https:"))}catch{return {value}}
  if(url.origin===RANKING_URL){
    const path=(url.hash.startsWith("#songs/")?"/"+url.hash.slice(1).split("?")[0]:url.pathname).match(/^\/songs\/(official|custom|hololive)\/([\w.-]+)\/?$/);
    const kind=path?.[1]||url.searchParams.get("kind"),id=path?.[2]||url.searchParams.get("id");
    const mode=url.searchParams.get("chart")||url.searchParams.get("difficulty")||new URLSearchParams(url.hash.split("?")[1]).get("difficulty");
    if((path||url.pathname==="/api/songs")&&Object.hasOwn(sources,kind)&&id){
      return {value:kind+":"+id,kind,difficulty:modes.find(d=>PREFIXES[d]===mode||d===mode?.toUpperCase())};
    }
  }
  if(url.hostname==="sbugaisthemostsbuga.sbuga.com"){
    const match=url.pathname.match(/^\/pjsk_data\/(?:jp|en|tw|kr|cn)\/music\/music_score\/(\d+)_01\/(easy|normal|hard|expert|master|append)\.png$/i);
    if(match)return {kind:"official",value:"official:"+Number(match[1]),difficulty:match[2].toUpperCase()};
  }
  return {value,url};
}
function levelKey(input){
  return clean(input).replace(/^sonolus:/i,"https:").replace("/sonolus/levels/","/levels/").replace(/\/+$/,"");
}
function byLevelURL(songs,input){
  const key=levelKey(input);
  if(!key)return null;
  for(const song of songs)for(const d of modes){
    const p=PREFIXES[d];
    for(const link of [song[p+"LevelLink"],song[p+"LevelLinkSbuga"]]){
      if(link&&(link===key||levelKey(link)===key))return {song,difficulty:d};
    }
  }
  return null;
}
async function chooseSong(input,timeout=9000){
  const ref=parseSelection(input);
  if(ref.row)return {song:await songDetail(ref.row,timeout),fresh:true};
  if(ref.url){
    const url=trustedChartUrl(ref.url.href);
    if(url.search||url.hash||!parseSonolusLevelUrl(url.href))throw new Error("Use a public Sonolus level URL or select a song from XX!.");
    const source=url.hostname==="sonolus.holodori.best"?"hololive":url.hostname.startsWith("sonolus.")?"official":"custom";
    const songs=await getSongs(timeout,source);
    return byLevelURL(songs,url.href)||{external:url.href};
  }
  const songs=await getSongs(timeout,ref.kind);
  return {song:findSong(songs,ref.value),difficulty:ref.difficulty};
}
async function songDetail(row,timeout=9000){
  // Fetch data from the public endpoint on every command. Never merge removed
  // difficulties back from a cached autocomplete row.
  const data=await siteJSON(songAPI(row),timeout);
  if(!data||Array.isArray(data)||clean(data.id)!==row.id||!siteTitle(data)||
     (row.kind==="hololive")!==yes(data.hololive))throw new Error("Song changed. Select it again in XX!.");
  const song={...data,id:row.id,row:row.row,kind:row.kind,displayTitle:clean(siteTitle(data))};
  if(!getAvailableCharts(song).length)throw new Error("No available charts on XX! for this song.");
  return song;
}
async function resolveChoice(options,allowExternal=false){
  const choice=await chooseSong(options.song);
  if(choice.external&&allowExternal)return choice;
  if(!choice.song)throw new Error("Song not found in XX!. Select a song from autocomplete.");
  const song=choice.fresh?choice.song:await songDetail(choice.song);
  const requested=clean(options.difficulty||choice.difficulty).toUpperCase();
  const chart=requested?getChart(song,requested):getDefaultChart(song);
  if(!chart)throw new Error("This difficulty is unavailable for the selected song on XX!.");
  return {song,chart};
}

// ---------- GENERAL HELPERS ----------

function clean(value){
  return String(value??"").replace(/\r/g,"").trim();
}

function validValue(value){
  const v=clean(value);
  return !/^(?:-|n\/?a|null|undefined|#(?:N\/A|REF!|VALUE!|ERROR!|DIV\/0!))?$/i.test(v);
}

function numberValue(value,fallback=0){
  const n=Number(String(value??"").replace(/,/g,"").trim());
  return Number.isFinite(n)?n:fallback;
}

function discordTimestamp(value){
  if(!validValue(value)){
    return "-";
  }

  let n=Number(value);

  if(!Number.isFinite(n)){
    n=Date.parse(value)/1000;
  }else if(n>100000000000){
    n=Math.floor(n/1000);
  }

  return Number.isFinite(n)?`<t:${Math.floor(n)}:D>`:"-";
}

function formatLength(value){
  if(!validValue(value)){
    return "-";
  }

  if(/^\d+:\d{2}$/.test(value)){
    return value;
  }

  const seconds=Number(value);

  if(!Number.isFinite(seconds)){
    return value;
  }

  return `${Math.floor(seconds/60)}:${String(
    Math.floor(seconds%60)
  ).padStart(2,"0")}`;
}

function truncate(value,max){
  if(max<=0)return "";
  const text=clean(value);
  return text.length<=max?text:text.slice(0,Math.max(0,max-1)).replace(/[\uD800-\uDBFF]$/,"")+"…";
}
function getAvailableCharts(song){
  return modes.flatMap(d=>{
    const p=PREFIXES[d];
    if(!visibleChart(song,p))return [];
    const level=Number(song[p+"PlayLevel"]),plus=yes(song[p+"IsPlus"]);
    const ranked=Number(clean(song[p+"Ranked"]).replace(",","."));
    return [{difficulty:d,prefix:p,level,plus,
      constant:ranked>0?ranked:level+(plus?0.5:0),
      nc:numberValue(song[p+"TotalNoteCount"])||numberValue(clean(song[p+"Description"]).match(/combo\s*[•:]?\s*(\d+)/i)?.[1]),
      link:safeLink(song[p+"LevelLinkSbuga"])||safeLink(song[p+"LevelLink"]),
      charter:getCharterValue(song[p+"Charters"])}];
  });
}
function getDefaultChart(song){
  const charts=getAvailableCharts(song);
  return charts.find(c=>c.difficulty==="MASTER")||charts[0];
}
function getChart(song,difficulty){
  return getAvailableCharts(song).find(c=>c.difficulty===difficulty||c.prefix===difficulty.toLowerCase());
}
function getChartTitle(song,chart){
  return truncate(song.displayTitle,220)+" • "+labelFor(chart);
}
function getJacketUrl(song){
  return safeLink(song.jacketUrl)||songAPI(song)+"&cover=1";
}
function link(label,value){
  const href=safeLink(value);
  return href?"["+label+"]("+href.replace(/\(/g,"%28").replace(/\)/g,"%29")+")":"";
}
function addLine(lines,name,value,max=210){
  if(validValue(value))lines.push("**"+name+"** • "+truncate(value,max));
}
function releaseDates(song){
  return regions.flatMap(r=>{
    const value=[song["game_"+r],song["publishedAt_"+r],song["releasedAt_"+r]].find(validValue);
    if(!value)return [];
    return [r.toUpperCase()+" "+(/^\d{4}-\d{2}-\d{2}$/.test(value)?value:discordTimestamp(value))];
  });
}
function songEmbed(song,title,color){
  return {title:truncate(title,256),url:songPage(song),color,
    footer:{text:sources[song.kind]+" • "+song.id},thumbnail:{url:getJacketUrl(song)}};
}
function difficultyMenu(song,action){
  const entries=getAvailableCharts(song).map(c=>({
    label:labelFor(c),value:c.difficulty,
    ...(c.nc?{description:c.nc+" notes"}:{})
  }));
  const custom_id="xx-"+action+":"+selectionKey(song);
  if(!entries.length||custom_id.length>100)return [];
  return [{type:1,components:[{type:3,custom_id,placeholder:action==="preview"?"Open chart preview":"View a difficulty",options:entries}]}];
}
function chartLinks(song,c,preview=""){
  const links=[link("Open in XX!",songPage(song,c)),link("Full image",preview)];
  const p=c.prefix;
  if(song.kind==="official"){
    links.push(link("Sbuga",song[p+"LevelLinkSbuga"]),link("Sekai.best",song[p+"LevelLink"]));
  }else links.push(link("Play",c.link));
  if(c.link)links.push(link("Download chart",chartAPI(song,c)+"&downloadChart=1"));
  return links.filter(Boolean).join("  |  ");
}
function displayRating(chart){
  const base=chart.constant;
  return chart.prefix==="ap"?(base*Math.pow(1+((39-base)/13)**2,1/13.06)).toFixed(2):base.toFixed(1);
}
function chartServers(song,charts){
  const servers=new Set();
  for(const c of charts){
    for(const key of ["LevelLink","LevelLinkSbuga"]){
      const link=safeLink(song[c.prefix+key]);
      if(!link)continue;
      const host=new URL(link).hostname;
      const names={"untitledcharts.com":"Untitled Charts","coconut.sonolus.com":"NextSekai",
        "cc.milkbun.org":"Chart Cyanvas","ptlv.sevenc7c.com":"PotatoLeaves",
        "sonolus.sbuga.com":"Sbuga","sonolus.sekai.best":"Sekai.best","sonolus.holodori.best":"Hololive"};
      servers.add(names[host]||host);
    }
  }
  return [...servers].join(" · ");
}
function chartSummary(song,c){
  const val=k=>song[c.prefix+k];
  const tier=clean(val("Judgment_en")||val("Judgment")).replace(/\*+$/,"");
  const parts=[link(labelFor(c),c.link)||labelFor(c)];
  if(c.nc)parts.push(c.nc+" notes");
  if(validValue(tier)&&tier!=="None")parts.push(truncate(tier,45));
  if(val("Ranked"))parts.push("XX! "+displayRating(c));
  return parts.join(" · ");
}
function description(lines,tail=""){
  // Preserve the main links even if a chart has very long notes or history.
  const text=lines.filter(Boolean).join("\n");
  if(!tail)return truncate(text,4096);
  if(tail.length>=4094)return truncate(tail,4096);
  return truncate(text,4094-tail.length)+"\n\n"+tail;
}
async function handleSongInfo(options){
  const {song}=await resolveChoice(options);
  const charts=getAvailableCharts(song);
  const embed=songEmbed(song,song.displayTitle,SONG_INFO_COLOR);
  const lines=[];
  addLine(lines,"Artist",song.displayCreatorArtist);
  addLine(lines,"Unit",song.characterGroupNames||song.unit);
  addLine(lines,"Vocals",song.characterNames||song.singerDisplayName||song.vocalists);
  addLine(lines,"Charters",[...new Set(charts.map(c=>c.charter).filter(validValue))].join(" · "));
  addLine(lines,"Servers",chartServers(song,charts));
  const time=[validValue(song.bpm)?song.bpm+" BPM":"",validValue(song.gameLength)?formatLength(song.gameLength):"",validValue(song.fullLength)?"Full "+formatLength(song.fullLength):""].filter(Boolean);
  if(time.length)lines.push(time.join(" · "));
  const dates=releaseDates(song);
  addLine(lines,"Release",dates.join(" · ")||discordTimestamp(song.releasedAt||song.publishedAt));
  for(const [label,key] of [["Composer","displayComposer"],["Arranger","displayArranger"],["Lyricist","displayLyricist"],["Type","type"],["Collaboration","musicCollaboration"],["Exclusive to","exclusivity"]]){
    addLine(lines,label,song[key]);
  }
  const names=new Set([song.displayTitle]);
  for(const [label,k] of [["Japanese","title_jp"],["Romaji","romanizedTitle"],["English","title_en"],["Translated","translatedTitle"],["Korean","title_kr"],["Chinese","title_cn"],["Traditional Chinese","title_tc"]]){
    if(validValue(song[k])&&!names.has(song[k])){addLine(lines,label,song[k],110);names.add(song[k])}
  }
  const links=[link("Open in XX!",songPage(song)),link("MV",song.mvUrl||song.mv),link("Sekai Viewer",song.sekaiViewerUrl),link("Fandom",song.fandomUrl),link("Hololive",song.pageUrl)].filter(Boolean);
  const chartList=charts.map(c=>chartSummary(song,c)).join("\n");
  addLine(lines,"About",song.intro,430);
  addLine(lines,"Trivia",song.trivia,280);
  embed.description=description(lines,chartList+"\n\n"+links.join("  |  "));
  return {embeds:[embed],components:[...difficultyMenu(song,"chart"),...difficultyMenu(song,"preview")]};
}

function chartStats(song,c){
  const p=c.prefix,read=k=>song[p+k],lines=[];
  const tier=clean(read("Judgment_en")||read("Judgment")).replace(/\*+$/,"");
  addLine(lines,"Artist",song.displayCreatorArtist);
  addLine(lines,"Charter",c.charter);
  addLine(lines,"Servers",chartServers(song,[c]));
  const length=[validValue(song.bpm)?song.bpm+" BPM":"",validValue(song.gameLength)?formatLength(song.gameLength):"",c.nc?c.nc+" notes":""].filter(Boolean);
  if(length.length)lines.push(length.join(" · "));
  if(tier!=="None")addLine(lines,"Tier",tier);
  if(read("Ranked"))addLine(lines,"XX!",displayRating(c));
  if(song.kind==="official"&&Number(clean(read("Constant")).replace(",","."))>0)addLine(lines,"39S",read("Constant"));
  if(song.kind==="custom"){
    if(validValue(read("RankedEligible")))addLine(lines,"Ranked",yes(read("RankedEligible"))?"On":"Off");
    addLine(lines,"Visibility",read("Privacy"));
    if(yes(read("StaffPick")))lines.push("★ Staff Pick");
    addLine(lines,"Likes",read("Likes"));
    addLine(lines,"Comments",read("Comments"));
  }
  addLine(lines,"Published",discordTimestamp(read("PublishedAt")));
  addLine(lines,"Comments",read("Comments_en")||(song.kind!=="custom"?read("Comments"):""),300);
  addLine(lines,"Elements",read("Elements_en")||read("Elements"),480);
  addLine(lines,"History",read("History_en")||read("History"),390);
  addLine(lines,"Patterns",read("PatternNotes_en")||read("PatternNotes"),300);
  try{
    const metrics=JSON.parse(read("Measurements")||"{}");
    const breakdown=[["Taps","tap"],["Flicks","flick"],["Traces","trace"],["Holds","holdStart"],["Ends","holdEnd"],["Ticks","holdTick"],["Hidden","hiddenTick"]]
      .filter(([,k])=>Number.isFinite(metrics[k])).map(([text,k])=>text+" "+metrics[k]);
    if(breakdown.length)lines.push(breakdown.join(" · "));
    if(metrics.feverSeconds>0)addLine(lines,"Fever",metrics.feverSeconds+" s");
  }catch{}
  addLine(lines,"Description",read("Description"),540);
  return lines;
}
async function handleChartInfo(options){
  const {song,chart}=await resolveChoice(options);
  const embed=songEmbed(song,getChartTitle(song,chart),COLORS[chart.difficulty]);
  embed.url=songPage(song,chart);
  embed.description=description(chartStats(song,chart),chartLinks(song,chart));
  const controls=difficultyMenu(song,"chart");
  controls.unshift({type:1,components:[{type:2,style:1,label:"Preview "+chart.difficulty,
    custom_id:"xx-preview:"+selectionKey(song)+":"+chart.prefix}]});
  return {embeds:[embed],components:controls};
}

// Keep previously posted custom chart download links working where a public
// XX! level still matches. New embeds point at the website download endpoint.
async function downloadChart(lvlId){
  if(!validValue(lvlId))return new Response(null,{status:400});
  const rows=await getSongs(9000,"custom");
  for(const row of rows)for(const d of modes){
    const p=PREFIXES[d],input=row[p+"LevelLink"];
    if(!input||![row[p+"LvlId"],input.split("/").pop(),extractLevelId(input)?.slice(5)].some(v=>v&&v===lvlId))continue;
    const song=await songDetail(row),chart=getChart(song,d);
    if(chart&&levelKey(chart.link)===levelKey(input))return Response.redirect(chartAPI(song,chart)+"&downloadChart=1",302);
  }
  return new Response("This chart is unavailable. Use /chart_info for an updated link.",{status:404});
}

function getCharterValue(value){
  if(!validValue(value)){
    return "";
  }

  if(typeof value==="string"||typeof value==="number"){
    return clean(value);
  }

  if(Array.isArray(value)){
    return value.map(getCharterValue).filter(Boolean).join(", ");
  }

  if(typeof value==="object"){
    return clean(
      value.name||
      value.title||
      value.displayName||
      value.username||
      value.handle||
      ""
    );
  }

  return "";
}

function json(data,status=200){
  return new Response(JSON.stringify(data),{
    status,
    headers:{"Content-Type":"application/json"}
  });
}

// ---------- SONOLUS URL RESOLUTION ----------

const DEFAULT_CHART_HOSTS=[
  "untitledcharts.com",
  "coconut.sonolus.com",
  "sonolus.sekai.best",
  "sonolus.sbuga.com",
  "sonolus.holodori.best",
  "cc.milkbun.org",
  "ptlv.sevenc7c.com"
];

function extractLevelId(value){
  const match=clean(value).match(/UnCh-[0-9a-f]+/i);

  return match
    ?"UnCh-"+match[0].slice(5).toLowerCase()
    :null;
}

function isChartReference(value){
  return /^(https?:\/\/|sonolus:\/\/)/i.test(clean(value).replace(/^<(.+)>$/,"$1"));
}

function trustedChartUrl(input){
  const url=new URL(input);

  const extras=clean(globalThis.CHART_ALLOWED_HOSTS)
    .toLowerCase()
    .split(/[,\s]+/)
    .filter(Boolean);

  const host=url.hostname.toLowerCase();

  if(
    url.protocol!=="https:"||
    url.username||
    url.password||
    (url.port&&url.port!=="443")||
    ![...DEFAULT_CHART_HOSTS,...extras].includes(host)
  ){
    throw new Error(
      "Untrusted chart host: "+host+
      ". Ask an admin to configure CHART_ALLOWED_HOSTS."
    );
  }

  return url;
}

function parseSonolusLevelUrl(input){
  if(!isChartReference(input))return null;
  const url=trustedChartUrl(clean(input).replace(/^<(.+)>$/,"$1").replace(/^sonolus:/i,"https:"));
  if(url.search||url.hash||!DEFAULT_CHART_HOSTS.includes(url.hostname))return null;
  const match=url.pathname
    .replace(/\/+$/,"")
    .match(/^(.*?)\/(?:sonolus\/)?levels\/([^/]+)$/);

  if(!match){
    return null;
  }

  const prefix=match[1];
  const levelId=decodeURIComponent(match[2]);
  if(!/^[a-zA-Z0-9._-]+$/.test(levelId)||levelId==="."||levelId==="..")return null;

  const apiUrl=new URL(
    `${prefix}/sonolus/levels/${encodeURIComponent(levelId)}`,
    url.origin
  );

  apiUrl.search=url.search;

  return {
    apiUrl:apiUrl.href,
    dataBase:`${url.origin}${prefix}/`
  };
}

function resolveResource(resource,base){
  const value=typeof resource==="string"
    ?resource
    :resource?.url;

  if(!validValue(value)){
    return null;
  }

  const absolute=/^https?:\/\//i.test(value)
    ?value
    :new URL(
      String(value).replace(/^\/+/,""),
      base
    ).href;

  return trustedChartUrl(absolute).href;
}

function getLevelCharter(item){
  return getCharterValue(
    item.author||
    item.charter||
    item.creator||
    item.credit||
    item.owner||
    ""
  );
}

async function fetchTrusted(url){
  let current=trustedChartUrl(url);

  for(let i=0;i<5;i++){
    const response=await fetch(current.href,{
      headers:{Accept:"application/json"},
      redirect:"manual",
      signal:AbortSignal.timeout(10000)
    });

    if(![301,302,303,307,308].includes(response.status)){
      return response;
    }

    const location=response.headers.get("location");

    if(!location){
      throw new Error("Chart API redirect has no destination.");
    }

    current=trustedChartUrl(
      new URL(location,current).href
    );
  }

  throw new Error("Too many chart API redirects.");
}

async function fetchLevelInfo(input){
  const parsed=parseSonolusLevelUrl(input);

  if(!parsed)throw new Error("Provide a public level URL from a supported chart server.");

  const {apiUrl,dataBase}=parsed;

  const response=await fetchTrusted(apiUrl);

  if(!response.ok){
    throw new Error(
      `Sonolus API returned HTTP ${response.status}.`
    );
  }

  const payload=await response.json();

  const item=payload.item??payload.level??payload;
  if(!await publicLevel(payload,item,apiUrl)){
    throw new Error("Only verified public level URLs can be rendered.");
  }
  const difficulty=modes.find(name=>name===clean(item.difficulty).toUpperCase()||
    (Array.isArray(item.tags)&&item.tags.some(t=>clean(t?.title).replace(/^#/,"").toUpperCase()===name)));

  const chartUrl=resolveResource(
    item.data??item.chartData??item.chart_url,
    dataBase
  );

  let jacketUrl=null;

  try{
    jacketUrl=resolveResource(
      item.cover??item.jacket,
      dataBase
    );
  }catch(error){
    console.warn("Skipping chart cover",error.message);
  }

  if(!chartUrl){
    throw new Error(
      "The Sonolus level response contains no chart data URL (item.data.url)."
    );
  }

  return {
    title:clean(item.title)||"Chart",
    chartUrl,
    jacketUrl,
    rating:validValue(item.rating)?item.rating:null,
    difficulty,
    charter:getLevelCharter(item)
  };
}

// ---------- CHART PREVIEW ----------

function previewImages(song,c){
  if(song.kind==="custom")return [chartAPI(song,c)+"&preview=1"];
  const difficulty=c.difficulty.toLowerCase();
  if(song.kind==="hololive"){
    if(!/^m\d{4,}$/.test(song.id))return [];
    const stem="chart_"+song.id+"_"+difficulty;
    return ["https://cdn.holodori.dev/assets/resources/"+stem+".sus/"+stem+"_eng.png",
      "https://holodori.best/api/chart?music_id="+song.id+"&difficulty="+difficulty];
  }
  if(!/^\d+$/.test(song.id))return [];
  const available=regions.filter(r=>validValue(song["game_"+r])||validValue(song["publishedAt_"+r])||validValue(song["releasedAt_"+r]));
  const folder=String(song.id).padStart(4,"0")+"_01/";
  const png=r=>"https://sbugaisthemostsbuga.sbuga.com/pjsk_data/"+(r==="tc"?"tw":r)+"/music/music_score/"+folder+difficulty+".png";
  const declared=safeLink(song[c.prefix+"ChartPng"]);
  const known=declared&&["storage.sekai.best","sbugaisthemostsbuga.sbuga.com","asset3.pjsekai.moe"].includes(new URL(declared).hostname);
  return [...new Set([...(available.length?available:["jp"]).map(png),...(known?[declared]:[]),...regions.map(png)])];
}

async function firstImage(urls){
  const deadline=Date.now()+10500;
  for(const url of urls){
    if(Date.now()>=deadline)break;
    try{
      // Some image origins and /api/songs accept GET only. Stop after headers.
      const res=await fetch(url,{headers:{Accept:"image/png,image/*"},redirect:"error",signal:AbortSignal.timeout(Math.max(1,Math.min(4500,deadline-Date.now())))});
      const image=res.ok&&/^image\/(png|webp|jpeg)(;|$)/i.test(res.headers.get("content-type")||"");
      await res.body?.cancel().catch(()=>{});
      if(image)return url;
    }catch{}
  }
  return "";
}

async function handleChartPreview(interaction,options){
  const {song,chart,external}=await resolveChoice(options,true);
  if(external)return generatePublicPreview(interaction,external,options.difficulty);
  const image=await firstImage(previewImages(song,chart));
  const embed=songEmbed(song,getChartTitle(song,chart),COLORS[chart.difficulty]);
  embed.url=songPage(song,chart);
  const lines=[];
  if(chart.charter)addLine(lines,"Charter",chart.charter);
  if(chart.nc)lines.push(chart.nc+" notes");
  if(image)embed.image={url:image};
  else lines.push(song.kind==="custom"?"This preview is not cached on XX! yet. Try again after the next preview refresh.":"This chart image is currently unavailable. Open the song on XX! to view it.");
  embed.description=description(lines,chartLinks(song,chart,image));
  return {embeds:[embed],components:difficultyMenu(song,"preview")};
}

// A raw data link or ID alone cannot establish that the level is public.
// Follow the same UnCh convention as custom.py (public charts omit the lock tag).
async function publicLevel(payload,item,apiUrl){
  if(!item||typeof item!=="object")return false;
  const url=new URL(apiUrl);
  if(item.name&&item.name!==decodeURIComponent(url.pathname.split("/").pop()))return false;
  let declared=false;
  for(const object of [payload,item]){
    if(yes(object.private)||yes(object.unlisted)||yes(object.isPrivate)||yes(object.isUnlisted)||
       yes(object.hidden)||yes(object.isHidden)||[object.isPublic,object.public].some(v=>/^(false|0)$/i.test(clean(v))))return false;
    if(yes(object.isPublic)||yes(object.public))declared=true;
    for(const k of ["privacy","visibility","status"]){
      const value=clean(object[k]).toLowerCase();
      if(!value)continue;
      if(!["public","published","active"].includes(value))return false;
      declared ||= value==="public"||value==="published";
    }
    for(const tag of Array.isArray(object.tags)?object.tags:[]){
      const text=clean(tag?.title??tag).replace(/^#/,"");
      if(/^(private|unlisted|hidden|draft|restricted)$/i.test(text))return false;
      if(["lock","unlock"].includes(tag?.icon)&&!/^public$/i.test(text))return false;
      if(/^public$/i.test(text))declared=true;
    }
  }
  if(declared)return true;
  if(url.hostname==="untitledcharts.com"&&payload.item&&Array.isArray(item.tags))return true;
  // Some Sonolus servers have no visibility field. Require an exact match
  // in the unauthenticated public search, never just a successful direct GET.
  if(!item.name||!item.title)return false;
  const list=new URL("list",url);
  list.searchParams.set("keywords",item.title);
  const response=await fetchTrusted(list.href);
  if(!response.ok)return false;
  const {items}=await response.json();
  return Array.isArray(items)&&items.some(entry=>entry?.name===item.name);
}
async function generatePublicPreview(interaction,url,requested){
  const info=await fetchLevelInfo(url);
  if(!globalThis.RENDER_URL||!globalThis.RENDER_SECRET)throw new Error("Public URL rendering is not configured.");
  const name=clean(requested||info.difficulty).toUpperCase();
  const difficulty=DIFFICULTIES.includes(name)?name:"";
  const label=[info.title,difficulty,validValue(info.rating)?"Lv."+info.rating:""].filter(Boolean).join(" • ");
  const response=await fetch(globalThis.RENDER_URL,{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(25000),
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+globalThis.RENDER_SECRET},
    body:JSON.stringify({token:interaction.token,chart_url:info.chartUrl,title:info.title,
      embed_title:truncate(label,256),jacket_url:info.jacketUrl,difficulty,level:info.rating,
      embed_color:COLORS[difficulty]||UNKNOWN_DIFFICULTY_COLOR,charter:info.charter,embed_footer:info.charter})
  });
  if(!response.ok)throw new Error("The public chart renderer is unavailable. Try again shortly.");
  // The renderer edits the deferred response once the PNG is ready.
  return null;
}

// ---------- CO-OP ROOM MANAGEMENT ----------

const ROOM_DEFAULT="coop";
const ROOM_CODE=/^\d{5}$/;

function readRoomName(name){
  // Also recognize old room names for migration.
  const m=clean(name).match(
    /^(EN|JP|CN|KR|TC)(?:-|[\s-]*•[\s-]*)(\d{5})(?:_[1-4F])?$/i
  );

  return m?{
    server:m[1].toUpperCase(),
    code:m[2]
  }:null;
}

function roomName(code,server="EN"){
  return `${server.toLowerCase()}-${code}`;
}

// %rm 12345     -> en-12345
// %rm 12345 jp  -> jp-12345
// %rm 12345 cn  -> cn-12345
// %rm 12345 kr  -> kr-12345
// %rm 12345 tc  -> tc-12345
// %rm anything  -> coop
// %rm           -> coop

function parseRoomShortcut(content){
  const match=clean(content).match(
    /^%rm(?:\s+(.*))?$/is
  );

  if(!match){
    return null;
  }

  const args=clean(match[1])
    .split(/\s+/)
    .filter(Boolean);

  if(
    args.length>=1&&
    args.length<=2&&
    ROOM_CODE.test(args[0])
  ){
    const server=(args[1]||"EN").toUpperCase();

    if(ROOM_SERVERS.includes(server)){
      return {
        room_code:args[0],
        server
      };
    }
  }

  return {reset:true};
}

function nextRoomName(currentName,options){
  if(options.reset===true){
    return ROOM_DEFAULT;
  }

  const code=clean(options.room_code);
  const server=clean(options.server||"EN").toUpperCase();

  if(!ROOM_CODE.test(code)){
    throw new Error(
      "Room code must contain exactly five digits."
    );
  }

  if(!ROOM_SERVERS.includes(server)){
    throw new Error(
      "Server must be EN, JP, CN, KR or TC."
    );
  }

  return roomName(code,server);
}

// ---------- DISCORD CHANNEL API ----------

async function discordBotRequest(path,method="GET",body){
  if(!globalThis.BOT_TOKEN){
    throw new Error("BOT_TOKEN is not configured.");
  }

  const response=await fetch(
    "https://discord.com/api/v10"+path,
    {
      method,
      headers:{
        Authorization:"Bot "+globalThis.BOT_TOKEN,
        "Content-Type":"application/json"
      },
      ...(body===undefined?{}:{
        body:JSON.stringify(body)
      }),
      signal:AbortSignal.timeout(10000)
    }
  );

  const result=await response.json().catch(()=>({}));

  if(!response.ok){
    if(response.status===429){
      throw new Error(
        `Discord rename rate limit. Retry in ${Math.ceil(result.retry_after||1)} seconds.`
      );
    }

    if(response.status===403){
      throw new Error(
        "The bot needs Manage Channels permission in this channel."
      );
    }

    throw new Error(
      `Discord API error ${response.status}: ${clean(result.message)||"request failed"}`
    );
  }

  return result;
}

async function renameRoom(channelId,guildId,options){
  if(
    !/^\d{16,22}$/.test(clean(channelId))||
    !/^\d{16,22}$/.test(clean(guildId))
  ){
    throw new Error(
      "Room commands only work in a server channel."
    );
  }

  const channel=await discordBotRequest(
    `/channels/${channelId}`
  );

  if(
    channel.guild_id!==guildId||
    ![0,2,5,13,15,16].includes(channel.type)
  ){
    throw new Error("Unsupported server channel.");
  }

  const ids=clean(globalThis.ROOM_CHANNEL_IDS)
    .split(/[,\s]+/)
    .filter(Boolean);

  if(
    ids.length
      ?!ids.includes(channelId)
      :!(
        clean(channel.name).toLowerCase()===ROOM_DEFAULT||
        readRoomName(channel.name)
      )
  ){
    throw new Error(
      "This is not a configured co-op channel."
    );
  }

  const name=nextRoomName(channel.name,options);

  if(channel.name===name){
    return {
      name:channel.name,
      changed:false
    };
  }

  const updated=await discordBotRequest(
    `/channels/${channelId}`,
    "PATCH",
    {name}
  );

  return {
    name:updated.name||name,
    changed:true
  };
}

// ---------- ROOM SLASH COMMAND ----------

async function runRoomSlash(interaction,options){
  let content;

  try{
    const result=await renameRoom(
      interaction.channel_id||interaction.channel?.id,
      interaction.guild_id,
      {
        room_code:options.room_code,
        server:options.server||"EN"
      }
    );

    content=`Room ${result.changed?"renamed to":"already named"} **${result.name}**.`;

  }catch(error){
    content=String(error.message||error);
  }

  const hook=`https://discord.com/api/v10/webhooks/${APP_ID}/${interaction.token}/messages/@original`;

  const response=await fetch(hook,{
    method:"PATCH",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({
      content,
      allowed_mentions:{parse:[]}
    })
  });

  if(!response.ok){
    console.error("Room slash reply failed",response.status);
  }
}

// ---------- ROOM MESSAGE RELAY ----------

async function handleRoomRelay(request){
  if(request.method!=="POST"){
    return json({error:"Method not allowed"},405);
  }

  const secret=globalThis.ROOM_RELAY_SECRET;

  if(
    !secret||
    request.headers.get("authorization")!=="Bearer "+secret
  ){
    return json({error:"Unauthorized"},401);
  }

  try{
    const data=await request.json();
    const options=parseRoomShortcut(data.content);

    if(!options){
      return json({error:"Not a room shortcut"},400);
    }

    return json(
      await renameRoom(
        data.channel_id,
        data.guild_id,
        options
      )
    );

  }catch(error){
    return json({
      error:String(error.message||error)
    },400);
  }
}

// ---------- PERFORMANCE POINTS ----------

async function handlePerformancePoints(options){
  const customMode=!validValue(options.song);

  let song=null;
  let chart=null;
  let difficulty=clean(options.difficulty||"MASTER").toUpperCase();
  let rating=0;
  let nc=0;
  let title="Custom Chart";
  let jacket=null;


  if(customMode){
    rating=numberValue(options.constant,0);
    nc=numberValue(options.nc,0);

    if(rating<=0||nc<=0){
      return {
        content:"Custom mode requires both constant and NC.",
        flags:64
      };
    }

  }else{
    ({song,chart}=await resolveChoice(options));
    difficulty=chart.difficulty;
    rating=chart.constant;
    nc=chart.nc;
    if(!Number.isSafeInteger(nc)||nc<=0)return {content:"XX! has no verified note count for this chart yet.",flags:64};
    title=getChartTitle(song,chart);
    jacket=getJacketUrl(song);
  }

  if(!DIFFICULTIES.includes(difficulty)){
    difficulty="MASTER";
  }

  const great=numberValue(options.great,0);
  const good=numberValue(options.good,0);
  const bad=numberValue(options.bad,0);
  const miss=numberValue(options.miss,0);

  const combo=options.combo===undefined
    ?nc
    :numberValue(options.combo,-1);

  const speed=options.speed===undefined
    ?1
    :numberValue(options.speed,1);

  if(
    [great,good,bad,miss,combo].some(
      value=>!Number.isInteger(value)||value<0
    )
  ){
    return {
      content:"Judgments and combo must be non-negative integers.",
      flags:64
    };
  }

  if(great+good+bad+miss>nc){
    return {
      content:"The total judgments cannot exceed NC.",
      flags:64
    };
  }

  if(combo>nc){
    return {
      content:"Combo cannot exceed NC.",
      flags:64
    };
  }

  if(speed<0.5||speed>2){
    return {
      content:"Speed must be between 0.50 and 2.00.",
      flags:64
    };
  }

  const perfect=nc-great-good-bad-miss;
  const resultData=await performanceResult({rating,noteCount:nc,difficulty,speed,perfect,great,good,bad,miss,combo});
  const {pp,arc,aim,skill,chartRating,chartWeight}=resultData;
  const ranked=3*perfect+2*great+good;

  const result=perfect===nc
    ?"ALL PERFECT"
    :good===0&&bad===0&&miss===0&&combo===nc
      ?"FULL COMBO"
      :bad+miss>13
        ?"FAILED"
        :"SHOW CLEAR";

  const lines=[];

  if(speed!==1){
    lines.push(`**Speed** • \`${speed.toFixed(2)}\``,"");
  }

  lines.push(`**Constant** • \`${rating}\``);
  lines.push(`**Constant Value** • \`${chartRating.toFixed(2)}\``);
  lines.push(`**Chart Weight** • \`${chartWeight.toFixed(1)}pp\``);

  lines.push("");
  lines.push(`# PP • ${pp.toFixed(2)}`);
  lines.push(`## ${result}`);
  lines.push(`### Combo • ${combo}`);

  lines.push(`> Perfect • ${perfect}`);
  lines.push(`> Great • ${great}`);
  lines.push(`> Good • ${good}`);
  lines.push(`> Bad • ${bad}`);
  lines.push(`> Miss • ${miss}`);

  lines.push("");
  lines.push(FENCE);
  lines.push(`AIM • ${(aim*100).toFixed(1)}%`);
  lines.push(`ARC • ${(arc*100).toFixed(1)}%`);
  lines.push(`SKILL • ${(skill*100).toFixed(1)}%`);
  lines.push(FENCE);
  lines.push(`Ranked Match • \`${ranked}\``);

  const embed={
    title,
    description:lines.join("\n"),
    color:COLORS[difficulty]||COLORS.MASTER
  };

  if(jacket)embed.thumbnail={url:jacket};
  if(song){embed.url=songPage(song,chart);embed.footer={text:sources[song.kind]+" • "+song.id}}
  return {embeds:[embed]};
}

// ---------- PERFORMANCE CALCULATIONS

async function performanceResult(input){
  const {rating,noteCount:nc,difficulty,speed,perfect,great,good,bad,miss,combo}=input;
  // The website endpoint currently calculates at 1x. Keep the existing
  // local calculator for other speeds and API outages.
  if(speed===1){
    try{
      const data=await siteJSON(RANKING_URL+"/api/pp/calculate",5000,{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...input,bad:0,miss:bad+miss})
      });
      if(["pp","arc","aim","skill","chartRating","chartWeight"].every(k=>Number.isFinite(data?.[k])))return data;
    }catch{}
  }
  const appendMultiplier=difficulty==="APPEND"?1+Math.pow((39-rating)/13,2):1;
  const speedMultiplier=Math.exp(1.69852*(Math.pow(speed,1.77)-1));
  const chartRating=rating*Math.pow(Math.max(0,speedMultiplier*appendMultiplier),1/13.06);
  const chartWeight=2.3335e-17*Math.pow(chartRating,13.06);
  const arc=calculateArc(chartRating,perfect,great,good,bad,miss,nc);
  const aim=calculateAim(combo,nc);
  const skill=calculateSkill(chartRating,great,combo,bad+miss,nc);
  return {pp:chartWeight*arc*aim*aim*skill,chartWeight,chartRating,arc,aim,skill};
}

function calculateArc(rating,perfect,great,good,bad,miss,nc){
  if(!nc||rating<=0)return 0;
  const grV=-27000/Math.pow(rating,3);
  const gdV=-21952/Math.pow(rating,3);
  const brV=-20000/Math.pow(rating,3);
  const grR=Math.max(0,great)/nc;
  const gdR=Math.max(0,good)/nc;
  const brR=Math.max(0,bad+miss)/nc;
  const value=(perfect+nc*grV*Math.pow(grR,0.45)+nc*gdV*Math.pow(gdR,0.35)+nc*brV*Math.pow(brR,0.2))/nc;
  return Number.isFinite(value)?Math.max(0,value):0;
}

function calculateAim(combo,nc){
  if(!nc)return 0;
  const ratio=Math.max(0,Math.min(1,combo/nc));
  const value=Math.pow(ratio,1.16)*(2-ratio);
  return Number.isFinite(value)?Math.max(0,value):0;
}

function calculateSkill(rating,great,combo,miss,nc){
  if(great===0)return 1;
  let base;
  let exponent;
  if(combo===nc){
    base=Math.max(0,(rating-17.9)/21.2);
    exponent=0.45;
  }else if(miss<=13){
    base=Math.max(0,(rating-21.9)/17.2);
    exponent=0.55;
  }else{
    base=Math.max(0,(rating-28.9)/10.2);
    exponent=0.65;
  }
  const value=Math.pow(base,exponent);
  return Number.isFinite(value)?value:0;
}
