
const VERSION = "XX!-PP-V16.2";
const APP_ID = "1456950637248905392";
const PUBLIC_KEY = "4fa37685ee01cc00bc6fa83d6052b3de70471413adc5d97e072adcf836744338";
const SHEET_ID = "1Fpp_sJbGjuKxUAcWhZOM1YqHJJrUHTWE56lO4dthhak";
const RAW_SHEET = "custom_metadata_raw";
const CUSTOM_SHEET = "custom";
const BASE_URL = "https://axxia163292.axxia163292.workers.dev/";

const DIFFICULTIES = [
  "APPEND", "MASTER", "EXPERT",
  "HARD", "NORMAL", "EASY", "GIMMICK"
];

const ROOM_SERVERS = ["EN", "JP", "CN", "KR", "TC"];
const RANKING_URL = "https://xx-multiplayer.axxia163292.workers.dev";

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
      {type:3,name:"song",description:"Song title",autocomplete:true},
      {type:4,name:"great",description:"Great judgments",min_value:0},
      {type:4,name:"good",description:"Good judgments",min_value:0},
      {type:4,name:"bad",description:"Bad judgments",min_value:0},
      {type:4,name:"miss",description:"Miss judgments",min_value:0},
      {type:4,name:"combo",description:"Maximum combo",min_value:0},
      {type:3,name:"difficulty",description:"Chart difficulty",choices:DIFF_CHOICES},
      {type:10,name:"constant",description:"Chart constant",min_value:1,max_value:50},
      {type:4,name:"nc",description:"Chart total note count",min_value:1},
      {type:10,name:"speed",description:"Playback speed",min_value:0.5,max_value:2}
    ]
  },
  {
    name: "song_info",
    description: "Get song information",
    options: [
      {type:3,name:"song",description:"Song title",required:true,autocomplete:true}
    ]
  },
  {
    name: "chart_info",
    description: "Get chart information",
    options: [
      {type:3,name:"song",description:"Song title",required:true,autocomplete:true},
      {type:3,name:"difficulty",description:"Chart difficulty",required:false,choices:DIFF_CHOICES}
    ]
  },
  {
    name: "chart_preview",
    description: "Render a chart as an image",
    options: [
      {
        type:3,
        name:"song",
        description:"Song title, level URL, chart data URL or UnCh ID",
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
  const command=interaction.data.name;

  if(
    !["performance_points","song_info","chart_info","chart_preview"]
      .includes(command)
  ){
    return json({type:8,data:{choices:[]}});
  }

  const opts=interaction.data.options||[];
  const focused=opts.find(x=>x.focused);

  if(!focused){
    return json({type:8,data:{choices:[]}});
  }

  const query=String(focused.value||"").toLowerCase();
  const songValue=clean(
    (opts.find(x=>x.name==="song")||{}).value
  );

  if(command==="chart_preview"){
    if(focused.name==="song"&&isChartReference(query)){
      const raw=clean(focused.value);

      return json({
        type:8,
        data:{
          choices:raw.length<=100
            ?[{name:raw,value:raw}]
            :[]
        }
      });
    }

    if(
      focused.name==="difficulty"&&
      isChartReference(songValue)
    ){
      return json({type:8,data:{choices:[]}});
    }
  }

  let songs;

  try{
    songs=await getSongs(1800);
  }catch{
    return json({type:8,data:{choices:[]}});
  }

  if(command==="chart_preview"&&focused.name==="difficulty"){
    const song=findSong(songs,songValue);

    const available=song
      ?getAvailableCharts(song).sort(
        (a,b)=>DIFFICULTIES.indexOf(a.difficulty)-
        DIFFICULTIES.indexOf(b.difficulty)
      )
      :[];

    return json({
      type:8,
      data:{
        choices:available
          .filter(c=>c.difficulty.toLowerCase().includes(query))
          .slice(0,25)
          .map(c=>({
            name:`${c.difficulty} • Lvl.${clean(c.level)}`,
            value:c.difficulty
          }))
      }
    });
  }

  const matches=songs.filter(song=>
    validValue(song.displayTitle)&&
    getAvailableCharts(song).length>0&&
    (
      (song.displayTitle||"").toLowerCase().includes(query)||
      String(song.id)===query
    )
  ).slice(0,25);

  return json({
    type:8,
    data:{
      choices:matches.map(song=>({
        name:String(song.displayTitle||song.id).slice(0,100),
        value:String(song.displayTitle||song.id).slice(0,100)
      }))
    }
  });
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

  if(name==="chart_preview"){
    event.waitUntil(runChartPreview(interaction,options));
    return json({type:5});
  }

  if(name==="rm"){
    event.waitUntil(runRoomSlash(interaction,options));
    return json({type:5,data:{flags:64}});
  }

  let result;

  if(name==="performance_points"){
    result=await handlePerformancePoints(options);
  }else if(name==="song_info"){
    result=await handleSongInfo(options);
  }else if(name==="chart_info"){
    result=await handleChartInfo(options);
  }else{
    result={content:"Unknown command.",flags:64};
  }

  return json({type:4,data:result});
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
        p.constantSource==="judgment"&&Number.isFinite(playLevel)&&Number.isFinite(constant)
          ?judgmentOffsets.find(([,offset])=>
              Math.abs(Math.round((playLevel+offset)*10)/10-constant)<0.051
            )?.[0]||"Unavailable"
          :null;

      const judgment=p.constantSource==="judgment"
        ?clean(p.judgment)||inferredJudgment||"Unavailable"
        :null;

      const combo=statsAvailable&&p.combo!=null
        ?String(p.combo)
        :"Unavailable";

      const rankedPoints=statsAvailable&&p.rankedPoints!=null
        ?String(p.rankedPoints)
        :"Unavailable";

      const judgmentLine=value=>
        value==null?"Unavailable":String(value);

      const percentage=value=>
        value==null
          ?"Unavailable"
          :`${(Number(value)*100).toFixed(1)}%`;

      const description=[
        `${p.rank} • ${rankingText(p.title,180)} • ${difficulty} Lvl.${playLevelText}`,
        "",
        `## ${gradeName(p.grade)}`,
        `# ${Number(p.pp).toFixed(2)}pp`,
        "",
        ...(judgment!==null?[`Judgement • ${judgment}`]:[]),
        `**Constant** • \`${constantText}\``,
        `**Constant Value** • \`${chartRatingText}\``,
        "",
        `### Combo • ${combo}`,
        `> Perfect • ${statsAvailable?judgmentLine(p.perfect):"Unavailable"}`,
        `> Great • ${statsAvailable?judgmentLine(p.great):"Unavailable"}`,
        `> Good • ${statsAvailable?judgmentLine(p.good):"Unavailable"}`,
        `> Bad • ${statsAvailable?"0":"Unavailable"}`,
        `> Miss • ${statsAvailable?judgmentLine(p.miss):"Unavailable"}`,
        "",
        "```",
        `AIM • ${statsAvailable?percentage(p.aim):"Unavailable"}`,
        `ARC • ${statsAvailable?percentage(p.arc):"Unavailable"}`,
        `SKILL • ${statsAvailable?percentage(p.skill):"Unavailable"}`,
        "```",
        `Ranked Match • \`${rankedPoints}\``
      ].join("\n");

      const embed={
        title:"XX! · B39",
        description,
        color,
        author:{
          name:`${rankingText(data.name||data.handle,60)} · #${data.rank} · ${Number(data.totalPP).toFixed(1)}pp`
        },
        footer:{
          text:`${data.season?.label||season||"Current season"} · B39 ${currentPage}/${pageCount} · ${start+1}-${start+visible.length}/${data.performances.length}`
        }
      };

      if(typeof p.jacketUrl==="string"&&/^https?:\/\//i.test(p.jacketUrl)){
        embed.thumbnail={url:p.jacketUrl};
      }

      return embed;
    });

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
      content:"",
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

// ---------- GOOGLE SHEETS ----------

async function getCSV(sheet,timeout=10000){
  const url=`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheet)}`;

  const response=await fetch(url,{
    cf:{
      cacheTtl:60,
      cacheEverything:true
    },
    signal:AbortSignal.timeout(timeout)
  });

  if(!response.ok){
    throw new Error("Google Sheets request failed: "+sheet);
  }

  return parseCSV(await response.text());
}

function parseCSV(text){
  const rows=[];
  let row=[];
  let cell="";
  let quoted=false;

  for(let i=0;i<text.length;i++){
    const c=text[i];

    if(quoted){
      if(c==='"'&&text[i+1]==='"'){
        cell+='"';
        i++;
      }else if(c==='"'){
        quoted=false;
      }else{
        cell+=c;
      }
    }else if(c==='"'){
      quoted=true;
    }else if(c===","){
      row.push(cell);
      cell="";
    }else if(c==="\n"){
      row.push(cell);
      rows.push(row);
      row=[];
      cell="";
    }else if(c!=="\r"){
      cell+=c;
    }
  }

  if(cell.length||row.length){
    row.push(cell);
    rows.push(row);
  }

  if(!rows.length){
    return [];
  }

  const headers=rows.shift().map(x=>x.trim());

  return rows
    .filter(r=>r.some(x=>x!==""))
    .map(r=>Object.fromEntries(
      headers.map((h,i)=>[h,(r[i]??"").trim()])
    ));
}

async function getSongs(timeout){
  return getCSV(RAW_SHEET,timeout);
}

async function getCustomRows(){
  return getCSV(CUSTOM_SHEET);
}

// ---------- GENERAL HELPERS ----------

function clean(value){
  return String(value??"").replace(/\r/g,"").trim();
}

function validValue(value){
  const v=clean(value);
  return v!==""&&v!=="-"&&v.toLowerCase()!=="n/a";
}

function numberValue(value,fallback=0){
  const n=Number(String(value??"").replace(/,/g,"").trim());
  return Number.isFinite(n)?n:fallback;
}

function displayNumber(value){
  return String(numberValue(value,0));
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

function getSongId(song){
  return clean(song.id);
}

function findSong(songs,value){
  const q=clean(value).toLowerCase();

  return songs.find(s=>clean(s.id)===q)||
    songs.find(s=>clean(s.displayTitle).toLowerCase()===q)||
    songs.find(s=>clean(s.displayTitle).toLowerCase().includes(q));
}

function getAvailableCharts(song){
  return DIFFICULTIES
    .filter(d=>numberValue(song[PREFIXES[d]+"TotalNoteCount"])>0)
    .map(d=>{
      const p=PREFIXES[d];

      return {
        difficulty:d,
        prefix:p,
        level:song[p+"PlayLevel"],
        constant:song[p+"Constant"],
        nc:numberValue(song[p+"TotalNoteCount"]),
        lvlId:song[p+"LvlId"],
        link:song[p+"LevelLink"]
      };
    });
}

function getDefaultChart(song){
  const available=getAvailableCharts(song);

  return available.find(c=>c.difficulty==="MASTER")||
    available[0]||
    null;
}

function getChart(song,difficulty){
  return getAvailableCharts(song).find(
    c=>c.difficulty===difficulty
  );
}

function getChartTitle(song,chart){
  return `${clean(song.displayTitle)} • ${chart.difficulty} Lvl.${clean(chart.level)}`;
}

function getChartMetadata(song,chart){
  const p=chart.prefix;

  return {
    constant:song[p+"Constant"],
    judgment:song[p+"Judgment_en"]||song[p+"Judgement_en"],
    elements:song[p+"Elements_en"],
    history:song[p+"History_en"],
    noteCount:song[p+"TotalNoteCount"],
    likes:song[p+"Likes"],
    comments:song[p+"Comments"],
    privacy:song[p+"Privacy"],
    staffPick:song[p+"StaffPick"],
    description:song[p+"Description"],
    publishedAt:song[p+"PublishedAt"],
    levelLink:song[p+"LevelLink"],
    chartData:song[p+"ChartData"],
    lvlId:song[p+"LvlId"]
  };
}

// ---------- CHARTERS ----------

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

function getCharter(song,rows){
  if(validValue(song.charters)){
    return getCharterValue(song.charters);
  }

  return [...new Set(
    (rows||[])
      .map(row=>getCharterValue(row.charter))
      .filter(validValue)
  )].join(", ");
}

function getChartCustomRows(song,chart,customRows){
  const chartId=clean(chart?.lvlId);

  if(!validValue(chartId)){
    return getSongCustomRows(song,customRows);
  }

  return customRows.filter(row=>clean(row.lvlId)===chartId);
}

function getSongCustomRows(song,customRows){
  const ids=getAvailableCharts(song)
    .map(chart=>clean(chart.lvlId))
    .filter(Boolean);

  return customRows.filter(
    row=>ids.includes(clean(row.lvlId))
  );
}

function getServerAvailabilityText(rows){
  const servers=[
    ["unchUrl","UntitledCharts"],
    ["lvlData","NextSekai"],
    ["chcyUrl","ChartCyanvas"],
    ["ptlyUrl","PotatoLeaves"]
  ];

  return servers
    .filter(([key])=>rows.some(row=>validValue(row[key])))
    .map(([,name])=>name)
    .join(", ");
}

function getVocalist(rows){
  return [...new Set(
    rows.map(row=>clean(row.artist)).filter(validValue)
  )].join(", ");
}

function getPrivacyText(metadata){
  const privacy=validValue(metadata.privacy)
    ?clean(metadata.privacy)
    :"Public";

  const pick=
    String(metadata.staffPick).toLowerCase()==="true"||
    metadata.staffPick==="1";

  return `${privacy}${pick?" `STAFF PICK`":""}`;
}

function quoteLink(label,url){
  return validValue(url)?`[${label}](${url})`:"";
}

function json(data,status=200){
  return new Response(JSON.stringify(data),{
    status,
    headers:{"Content-Type":"application/json"}
  });
}

// ---------- SONG INFORMATION ----------

async function handleSongInfo(options){
  const songs=await getSongs();
  const song=findSong(songs,options.song);

  if(!song){
    return {content:"Song not found.",flags:64};
  }

  const customRows=await getCustomRows();
  const rows=getSongCustomRows(song,customRows);
  const lines=[];

  const charter=getCharter(song,rows);

  if(validValue(charter)){
    lines.push(`**Charter** • ${charter}`);
  }

  const servers=getServerAvailabilityText(rows);

  if(servers){
    lines.push(`**Server Availability** • ${servers}`);
  }

  lines.push(`**ID** • \`${getSongId(song)}\``);
  lines.push(`**BPM** • \`${validValue(song.bpm)?clean(song.bpm):"-"}\``);
  lines.push(`**Length** • \`${formatLength(song.gameLength)}\``);

  for(const [label,key] of [
    ["Composer","displayComposer"],
    ["Arranger","displayArranger"],
    ["Lyricist","displayLyricist"]
  ]){
    if(validValue(song[key])){
      lines.push(`**${label}** • ${clean(song[key])}`);
    }
  }

  if(validValue(song.releasedAt)){
    lines.push(`**Released** • ${discordTimestamp(song.releasedAt)}`);
  }

  if(validValue(song.mv)){
    lines.push(`**Original Song** • [MV](${clean(song.mv)})`);
  }

  const charts=getAvailableCharts(song);

  if(charts.length){
    lines.push("");

    for(const chart of charts){
      const label=`${chart.difficulty} • Lvl.${clean(chart.level)}`;

      const link=validValue(chart.link)
        ?`[**${label}**](${clean(chart.link)})`
        :`**${label}**`;

      lines.push(`${link} (${chart.nc} notes)`);
    }
  }

  const jacket=await getJacketUrl(song,customRows);

  const embed={
    title:clean(song.displayTitle),
    description:lines.join("\n").slice(0,4096),
    color:SONG_INFO_COLOR
  };

  if(jacket){
    embed.thumbnail={url:jacket};
  }

  return {embeds:[embed]};
}

// ---------- CHART INFORMATION ----------

async function handleChartInfo(options){
  const songs=await getSongs();
  const song=findSong(songs,options.song);

  if(!song){
    return {content:"Song not found.",flags:64};
  }

  const requestedDifficulty=clean(
    options.difficulty||""
  ).toUpperCase();

  const chart=requestedDifficulty
    ?getChart(song,requestedDifficulty)
    :getDefaultChart(song);

  if(!chart){
    return {
      content:requestedDifficulty
        ?`No ${requestedDifficulty} chart found for this song.`
        :"No charts available for this song.",
      flags:64
    };
  }

  const difficulty=chart.difficulty;
  const customRows=await getCustomRows();
  const rows=getSongCustomRows(song,customRows);
  const metadata=getChartMetadata(song,chart);
  const lines=[];

  const charter=getCharter(song,rows);

  if(validValue(charter)){
    lines.push(`**Charter** • ${charter}`);
  }

  const servers=getServerAvailabilityText(rows);

  if(servers){
    lines.push(`**Server Availability** • ${servers}`);
  }

  lines.push(`**ID** • \`${getSongId(song)}\``);
  lines.push(`**BPM** • \`${validValue(song.bpm)?clean(song.bpm):"-"}\``);
  lines.push(`**Length** • \`${formatLength(song.gameLength)}\``);
  lines.push(`**Difficulty** • ${chart.difficulty} • Lvl.${clean(chart.level)}`);

  const high=["HARD","EXPERT","MASTER","APPEND"]
    .includes(difficulty);

  if(high&&validValue(metadata.constant)){
    lines.push(`**Constant** • \`${clean(metadata.constant)}\``);
  }

  if(high&&validValue(metadata.judgment)){
    lines.push(`**Judgment** • ${clean(metadata.judgment)}`);
  }

  if(high&&validValue(metadata.elements)){
    lines.push(`**Elements** • ${clean(metadata.elements)}`);
  }

  if(high&&validValue(metadata.history)){
    lines.push(`**History** • ${clean(metadata.history)}`);
  }

  lines.push(`**Note Count** • \`${displayNumber(metadata.noteCount)}\``);
  lines.push("");
  lines.push(`**Likes** • \`${displayNumber(metadata.likes)}\``);
  lines.push(`**Comments** • \`${displayNumber(metadata.comments)}\``);
  lines.push(`**Privacy** • ${getPrivacyText(metadata)}`);

  if(validValue(metadata.description)){
    lines.push("**Description:**");
    lines.push(FENCE);
    lines.push(clean(metadata.description).slice(0,900));
    lines.push(FENCE);
  }

  const listen=quoteLink("LISTEN",song.audioLink);
  const play=quoteLink("PLAY",metadata.levelLink);

  const download=quoteLink(
    "DOWNLOAD",
    new URL(
      "download/"+encodeURIComponent(metadata.lvlId),
      BASE_URL
    ).href
  );

  const links=[play,listen,download].filter(Boolean).join("  |  ");

  if(links){
    lines.push("",links);
  }

  const embed={
    title:getChartTitle(song,chart),
    description:lines.join("\n").slice(0,4096),
    color:COLORS[difficulty]||COLORS.MASTER
  };

  const jacket=await getJacketUrl(song,customRows);

  if(jacket){
    embed.thumbnail={url:jacket};
  }

  return {embeds:[embed]};
}

async function getJacketUrl(song,customRows){
  const row=customRows.find(r=>clean(r.id)===clean(song.id));

  if(row){
    const url=row.jacketUrl||row.jacket||"";

    if(validValue(url)){
      return clean(url);
    }
  }

  return validValue(song.jacket)?clean(song.jacket):null;
}

// ---------- DOWNLOAD ----------

async function downloadChart(lvlId){
  if(!validValue(lvlId)){
    return new Response("Missing chart ID",{status:400});
  }

  const songs=await getSongs();

  let chartData=null;
  let songTitle="chart";
  let difficulty="chart";

  for(const song of songs){
    const chart=getAvailableCharts(song)
      .find(c=>clean(c.lvlId)===clean(lvlId));

    if(chart){
      const metadata=getChartMetadata(song,chart);

      chartData=metadata.chartData;
      songTitle=clean(song.displayTitle)||"chart";
      difficulty=chart.difficulty.toLowerCase();

      break;
    }
  }

  if(!validValue(chartData)){
    return new Response("Chart data not found",{status:404});
  }

  const filename=`${safeFilename(songTitle)}-${difficulty}.txt`;

  const headers={
    "Content-Disposition":`attachment; filename="${filename}"`,
    "Cache-Control":"no-store"
  };

  if(/^https?:\/\//i.test(clean(chartData))){
    const response=await fetch(clean(chartData));

    if(!response.ok){
      return new Response("Unable to retrieve chart data",{status:502});
    }

    return new Response(response.body,{
      status:200,
      headers:{
        ...headers,
        "Content-Type":response.headers.get("Content-Type")||
          "application/octet-stream"
      }
    });
  }

  return new Response(clean(chartData),{
    status:200,
    headers:{
      ...headers,
      "Content-Type":"text/plain;charset=utf-8"
    }
  });
}

function safeFilename(value){
  return clean(value)
    .replace(/[^a-z0-9_-]+/gi,"_")
    .slice(0,80)||"chart";
}

// ---------- SONOLUS URL RESOLUTION ----------

const DEFAULT_CHART_HOSTS=[
  "untitledcharts.com",
  "coconut.sonolus.com",
  "sonolus.sekai.best",
  "sonolus.sbuga.com",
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
  return /^(https?:\/\/|sonolus:\/\/)/i.test(clean(value))||
    /^UnCh-[0-9a-f]+$/i.test(clean(value))||
    /^[0-9a-f]{32}$/i.test(clean(value));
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

function normalizeChartInput(input){
  let value=clean(input).replace(/^<(.+)>$/,"$1");

  if(/^UnCh-[0-9a-f]+$/i.test(value)){
    value="https://untitledcharts.com/levels/"+extractLevelId(value);
  }else if(/^[0-9a-f]{32}$/i.test(value)){
    value="https://untitledcharts.com/levels/UnCh-"+value.toLowerCase();
  }else{
    value=value.replace(/^sonolus:\/\//i,"https://");
  }

  return trustedChartUrl(value);
}

function parseSonolusLevelUrl(input){
  const url=normalizeChartInput(input);

  const match=url.pathname
    .replace(/\/+$/,"")
    .match(/^(.*?)\/(?:sonolus\/)?levels\/([^/]+)$/);

  if(!match){
    return null;
  }

  const prefix=match[1];
  const levelId=decodeURIComponent(match[2]);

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

  if(!parsed){
    const url=normalizeChartInput(input);

    return {
      title:"Chart",
      chartUrl:url.href,
      jacketUrl:null,
      rating:null,
      charter:""
    };
  }

  const {apiUrl,dataBase}=parsed;

  const response=await fetchTrusted(apiUrl);

  if(!response.ok){
    throw new Error(
      `Sonolus API returned HTTP ${response.status}.`
    );
  }

  const payload=await response.json();

  const item=payload.item??payload.level??payload;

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
    charter:getLevelCharter(item)
  };
}

// ---------- CHART PREVIEW ----------

async function runChartPreview(interaction,options){
  const hook=`https://discord.com/api/v10/webhooks/${APP_ID}/${interaction.token}/messages/@original`;

  const fail=message=>fetch(hook,{
    method:"PATCH",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({
      content:String(message).slice(0,1900),
      embeds:[],
      allowed_mentions:{parse:[]}
    })
  });

  try{
    if(!globalThis.RENDER_URL){
      return await fail("Missing RENDER_URL in Cloudflare.");
    }

    if(!globalThis.RENDER_SECRET){
      return await fail("Missing RENDER_SECRET in Cloudflare.");
    }

    let title;
    let chartUrl;
    let jacket;
    let difficulty=null;
    let level=null;
    let charter="";

    const songInput=clean(options.song||"")
      .replace(/^<(.+)>$/,"$1");

    const requested=clean(options.difficulty||"").toUpperCase();

    if(isChartReference(songInput)){
      const info=await fetchLevelInfo(songInput);

      title=info.title;
      chartUrl=info.chartUrl;
      jacket=info.jacketUrl;
      level=info.rating;
      charter=info.charter;

      if(DIFFICULTIES.includes(requested)){
        difficulty=requested;
      }

    }else{
      const songs=await getSongs();
      const song=findSong(songs,options.song);

      if(!song){
        return await fail("Song not found.");
      }

      const chart=requested
        ?getChart(song,requested)
        :getDefaultChart(song);

      if(!chart){
        return await fail(
          requested
            ?`No ${requested} chart found for this song.`
            :"No charts available for this song."
        );
      }

      const metadata=getChartMetadata(song,chart);

      chartUrl=clean(metadata.chartData);

      if(!/^https?:\/\//i.test(chartUrl)){
        return await fail(
          "This chart has no downloadable chart data link."
        );
      }

      const customRows=await getCustomRows();

      jacket=await getJacketUrl(song,customRows);
      title=clean(song.displayTitle);
      difficulty=chart.difficulty;
      level=chart.level;

      charter=getCharter(
        song,
        getChartCustomRows(song,chart,customRows)
      );
    }

    const knownDifficulty=DIFFICULTIES.includes(difficulty);

    const levelLabel=validValue(level)
      ?` Lvl.${clean(level)}`
      :"";

    const embedTitle=knownDifficulty
      ?`${title} • ${difficulty}${levelLabel}`
      :`${title}${levelLabel?` •${levelLabel}`:""}`;

    const embedColor=knownDifficulty
      ?COLORS[difficulty]
      :UNKNOWN_DIFFICULTY_COLOR;

    const embedFooter=validValue(charter)
      ?clean(charter)
      :"";

    const response=await fetch(globalThis.RENDER_URL,{
      method:"POST",
      headers:{
        "Content-Type":"application/json",
        "Authorization":"Bearer "+globalThis.RENDER_SECRET
      },
      body:JSON.stringify({
        token:interaction.token,
        chart_url:chartUrl,
        title,
        embed_title:embedTitle,
        jacket_url:jacket,
        difficulty:knownDifficulty?difficulty:"",
        level,
        embed_color:embedColor,
        charter:embedFooter,
        embed_footer:embedFooter
      }),
      signal:AbortSignal.timeout(25000)
    });

    if(!response.ok){
      const body=await response.text();

      return await fail(
        response.status===502
          ?"Renderer Initialisation • https://axxia-metadata.onrender.com/"
          :"Renderer error "+response.status+": "+body.slice(0,500)
      );
    }

  }catch(error){
    const waking=error&&(
      error.name==="TimeoutError"||
      error.name==="AbortError"
    );

    await fail(
      waking
        ?"Renderer is waking up or the chart server is slow. Try again in a minute."
        :"Error: "+String(error&&error.message||error)
    );
  }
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
  let customRows=[];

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
    const songs=await getSongs();

    song=findSong(songs,options.song);

    if(!song){
      return {content:"Song not found.",flags:64};
    }

    const available=getAvailableCharts(song);

    if(!available.length){
      return {
        content:"No charts available for this song.",
        flags:64
      };
    }

    chart=!options.difficulty
      ?(
        available.find(c=>c.difficulty==="MASTER")||
        available[0]
      )
      :available.find(c=>c.difficulty===difficulty);

    if(!chart){
      return {
        content:`No ${difficulty} chart found for this song.`,
        flags:64
      };
    }

    difficulty=chart.difficulty;
    rating=numberValue(
      chart.constant,
      numberValue(chart.level,0)
    );

    nc=chart.nc;
    title=getChartTitle(song,chart);

    customRows=await getCustomRows();
    jacket=await getJacketUrl(song,customRows);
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
  const constantSource=customMode?"custom":"rating";
  const appendMultiplier=
    difficulty==="APPEND"&&constantSource!=="39s"
      ?1+Math.pow((39-rating)/13,2)
      :1;
  const speedMultiplier=Math.exp(1.69852*(Math.pow(speed,1.77)-1));
  const chartRating=rating*Math.pow(Math.max(0,speedMultiplier*appendMultiplier),1/13.06);
  const chartWeight=2.3335e-17*Math.pow(chartRating,13.06);
  const arc=calculateArc(chartRating,perfect,great,good,bad,miss,nc);
  const aim=calculateAim(combo,nc);
  const skill=calculateSkill(chartRating,great,combo,miss,nc);
  const pp=chartWeight*arc*aim*aim*skill;
  const ranked=3*perfect+2*great+good;

  const result=perfect===nc
    ?"ALL PERFECT"
    :good===0&&bad===0&&miss===0
      ?"FULL COMBO"
      :miss>13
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

  if(jacket){
    embed.thumbnail={url:jacket};
  }

  return {embeds:[embed]};
}

// ---------- PERFORMANCE CALCULATIONS ----------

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
