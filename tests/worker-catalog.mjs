import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

// Run the actual Service Worker handlers with fixture responses. No Discord,
// Sonolus or Cloudflare credentials or live messages are needed.
const worker=readFileSync(new URL("../worker/worker.js",import.meta.url),"utf8");
const site="https://xx.axxia163292.workers.dev";
const customURL=site+"/api/songs?v=5&kind=custom&row=6&id=60245&chart=ms&preview=1";
const officialURL="https://sbugaisthemostsbuga.sbuga.com/pjsk_data/tw/music/music_score/11013_01/master.png";
const unch="https://untitledcharts.com/levels/UnCh-79c35c9d1ed7408096c2b99f636b9a09";
const render="https://renderer.invalid/render";
const external="https://untitledcharts.com/levels/UnCh-abcdef";
const commands=["song_info","chart_info","performance_points","chart_preview"];

function setup(){
  const official={id:"11013",row:15,displayTitle:"HIMAN=HIDAI Shousoukyoku",
    title_jp:"試験",aliases:["Épreuve"],displayCreatorArtist:"Test Artist",game_tc:"2026-10-06",
    game_cn:"2026-10-06",game_kr:"2026-10-06",msPlayLevel:"31",msTotalNoteCount:"1198",
    msRanked:"31.4",msConstant:"31.2",msJudgment_en:"High**",msMeasurements:'{"tap":440,"feverSeconds":8}',
    msLevelLink:"https://sonolus.sekai.best/levels/sekai-best-11013-110013-master",
    msLevelLinkSbuga:"https://sonolus.sbuga.com/levels/sss-11013-110013-master",
    msChartPng:"https://storage.sekai.best/sekai-music-charts/cn;tc;kr/11013/master.png",
    exPlayLevel:"26",exTotalNoteCount:"977",hrPlayLevel:"19",nmPlayLevel:"13",ezPlayLevel:"8"};
  const custom={id:"60245",row:6,displayTitle:"SOUVENIR",msPlayLevel:"29",msTotalNoteCount:"830",
    msRanked:"28.6",msRankedEligible:"true",msPrivacy:"-",msLevelLink:unch,msCharters:"Charter",
    msDescription:"Description",trivia:"Trivia",msLikes:"39",msStaffPick:"true"};
  const holo={id:"m0121",row:1002,hololive:"true",displayTitle:"Hololive example",
    exPlayLevel:"27",exTotalNoteCount:"701",exRanked:"28.8",
    exLevelLink:"https://sonolus.holodori.best/levels/holodori-m0121-expert"};
  const linked={id:"60111",row:7,displayTitle:"Aides",exPlayLevel:"26",exRankedEligible:"true",
    msSourceId:"XW27F3_60111",msPlayLevel:"32",msRankedEligible:"false",msPrivacy:"Public"};
  const data={official:[official,holo],custom:[custom,linked]};
  const requests=[],renders=[],edits=[],pp=[];
  const opts={images:new Set([customURL,officialURL]),level:{name:"UnCh-abcdef",title:"Example",
    tags:[{title:"EXPERT"}],data:{url:"https://cdn.untitledcharts.com/levels/data.gz"}},
    listed:[],down:"",ppDown:false};
  const json=Response.json.bind(Response);
  const fakeFetch=async (input,init={})=>{
    const url=new URL(input),q=url.searchParams;
    requests.push(url.href);
    if(url.href===render){
      assert.equal(init.headers.Authorization,"Bearer test-only");
      renders.push(JSON.parse(init.body));
      return json({ok:true},{status:202});
    }
    if(url.hostname==="discord.com"){
      assert.equal(init.method,"PATCH");
      assert.ok(url.pathname.endsWith("/test-token/messages/@original"));
      edits.push(JSON.parse(init.body));
      return json({ok:true});
    }
    if(url.origin===site&&url.pathname==="/api/pp/calculate"){
      pp.push(JSON.parse(init.body));
      return opts.ppDown?new Response(null,{status:503}):json({pp:912.34,chartWeight:933,chartRating:31.4,aim:1,arc:.98,skill:.99});
    }
    if(opts.images.has(url.href))return new Response("png",{headers:{"Content-Type":"image/png"}});
    if(q.has("preview")||url.pathname.endsWith(".png"))return new Response(null,{status:404});
    if(url.origin===site&&url.pathname==="/api/songs"){
      const kind=q.get("kind"),rows=data[kind==="hololive"?"official":kind];
      if(kind===opts.down)return new Response(null,{status:503});
      if(!q.has("id"))return json(rows);
      const song=rows.find(s=>s.id===q.get("id"));
      if(!song)return new Response(null,{status:404});
      const {row,...detail}=song;
      assert.equal(q.get("row"),String(row));
      return json(detail);
    }
    if(url.pathname.endsWith("/sonolus/levels/list"))return json({items:opts.listed});
    if(url.pathname.includes("/sonolus/levels/"))return json({item:opts.level});
    throw new Error("Unexpected request "+url.href);
  };
  const bot=runInNewContext(worker+"\n;({COMMANDS,handleAutocomplete,handleCommand,handleSongComponent,handleSongInfo,handleChartInfo,handleChartPreview,handlePerformancePoints,previewImages,downloadChart,searchCache})",
    {fetch:fakeFetch,addEventListener(){},Request,Response,Headers,URL,URLSearchParams,AbortSignal,console,
      CHART_ALLOWED_HOSTS:"cdn.untitledcharts.com",RENDER_URL:render,RENDER_SECRET:"test-only"});
  async function complete(name,value,song){
    const options=song?[{name:"song",value:song},{name:"difficulty",focused:true,value}]:[{name:"song",focused:true,value}];
    const result=await (await bot.handleAutocomplete({data:{name,options}})).json();
    assert.equal(result.type,8);
    return result.data.choices;
  }
  const preview=(song,difficulty)=>bot.handleChartPreview({token:"test-token"},{song,difficulty});
  return {bot,complete,preview,official,custom,holo,linked,data,opts,requests,renders,edits,pp};
}

test("all four commands share autocomplete, alternate titles, artist and the three XX! sources",async()=>{
  const {bot,complete,requests}=setup();
  for(const name of commands){
    const command=bot.COMMANDS.find(c=>c.name===name);
    assert.ok(command.options.find(o=>o.name==="song").autocomplete);
    const list=await complete(name,"");
    assert.deepEqual(list.slice(0,3).map(c=>c.value),["official:11013:15","custom:60245:6","hololive:m0121:1002"]);
    assert.match(list[0].name,/Project SEKAI/);
    for(const term of ["11013","試験","epreuve","test artist","pjsk","himan hidai"]){
      assert.equal((await complete(name,term))[0].value,"official:11013:15");
    }
    assert.equal((await complete(name,"Charter"))[0].value,"custom:60245:6");
  }
  assert.equal(requests.length,2);
  assert.deepEqual((await complete("chart_info","","official:11013")).map(c=>c.value),["MASTER","EXPERT","HARD","NORMAL","EASY"]);
  assert.deepEqual((await complete("chart_preview","ex","hololive:m0121")).map(c=>c.value),["EXPERT"]);
});

test("duplicate titles stay distinct, empty charts are excluded and Discord limits are respected",async()=>{
  const {bot,complete,data}=setup();
  data.official.push({id:"54",row:8,displayTitle:"SOUVENIR",exPlayLevel:27},{id:"33",row:9,displayTitle:"TBA"});
  for(let i=0;i<30;i++)data.official.push({id:String(i+100),row:100+i,displayTitle:"Example "+"🎵".repeat(90)+i,hrPlayLevel:18});
  assert.equal((await complete("song_info","TBA")).length,0);
  const choices=await complete("song_info","example");
  assert.equal(choices.length,25);
  assert.ok(choices.every(c=>c.name.length<=100&&c.value.length<=100));
  await assert.rejects(bot.handleSongInfo({song:"SOUVENIR"}),/Multiple songs/);
  assert.match((await bot.handleSongInfo({song:"custom:60245"})).embeds[0].footer.text,/Custom/);
});

test("song info and chart details use current data, preserve missing note counts and separate 39S from XX!",async()=>{
  const {bot,official}=setup();
  const info=await bot.handleSongInfo({song:"11013"});
  assert.equal(info.components.length,2);
  assert.equal(info.components[0].components[0].options.length,5);
  assert.match(info.embeds[0].description,/EASY Lv\.8/);
  assert.match(info.embeds[0].description,/TC 2026-10-06/);
  assert.ok(info.embeds[0].url.endsWith("/songs/official/11013"));
  official.displayTitle="Revised";
  const {embeds:[chart]}=await bot.handleChartInfo({song:"official:11013"});
  assert.match(chart.title,/Revised/);
  for(const value of ["31.4","31.2","1198 notes","Taps 440","8 s","High","Sbuga","Sekai.best","&downloadChart=1"])assert.ok(chart.description.includes(value),value);
  assert.ok(chart.url.endsWith("#songs/official/11013?difficulty=ms"));
  assert.match((await bot.handlePerformancePoints({song:"11013",difficulty:"EASY"})).content,/note count/);
});

test("custom and official examples, site links and known Sonolus links use only the website images",async()=>{
  const {preview,official,requests,renders}=setup();
  for(const input of ["custom:60245","60245",customURL,unch,unch.replace("https:","sonolus:"),site+"/songs/custom/60245"]){
    assert.equal((await preview(input)).embeds[0].image.url,customURL);
  }
  for(const input of ["official:11013",officialURL,official.msLevelLink,official.msLevelLinkSbuga,site+"/#songs/official/11013?difficulty=ms"]){
    assert.equal((await preview(input)).embeds[0].image.url,officialURL);
  }
  assert.equal(renders.length,0);
  assert.ok(requests.every(x=>x.startsWith(site+"/api/songs?v=5")||x===officialURL));
});

test("missing PNGs never start generation, region images have fallbacks and IDs are padded",async()=>{
  const {preview,opts,official,bot,renders}=setup();
  opts.images.clear();
  const custom=await preview("60245");
  assert.equal(custom.embeds[0].image,undefined);
  assert.match(custom.embeds[0].description,/not cached/);
  opts.images.add(official.msChartPng);
  assert.equal((await preview("11013")).embeds[0].image.url,official.msChartPng);
  const first=bot.previewImages({kind:"official",id:"3"},{difficulty:"EXPERT",prefix:"ex"})[0];
  assert.ok(first.endsWith("/jp/music/music_score/0003_01/expert.png"));
  opts.images.clear();
  assert.match((await preview("11013")).embeds[0].description,/unavailable/);
  assert.equal(renders.length,0);
});

test("Hololive uses the website's image provider, level URL and default EXPERT",async()=>{
  const {preview,opts,holo}=setup();
  const image="https://cdn.holodori.dev/assets/resources/chart_m0121_expert.sus/chart_m0121_expert_eng.png";
  opts.images.add(image);
  assert.equal((await preview(holo.exLevelLink)).embeds[0].image.url,image);
});

test("an X-linked difficulty can disappear without hiding the rest of the song or leaking a stale image",async()=>{
  const {bot,complete,preview,linked,requests,renders}=setup();
  assert.deepEqual((await complete("chart_preview","","custom:60111")).map(c=>c.value),["EXPERT"]);
  linked.msRankedEligible="true";
  assert.match((await bot.handleSongInfo({song:"60111"})).embeds[0].description,/MASTER/);
  bot.searchCache.clear();
  assert.equal((await complete("chart_info","","custom:60111")).length,2);
  delete linked.msPlayLevel;
  await assert.rejects(preview("custom:60111","MASTER"),/unavailable/);
  const updated=await bot.handleSongInfo({song:"60111"});
  assert.doesNotMatch(updated.embeds[0].description,/MASTER/);
  assert.match(updated.embeds[0].description,/EXPERT/);
  assert.ok(!requests.some(url=>url.includes("preview=1")));
  assert.equal(renders.length,0);
});

test("generation accepts only verified public level URLs outside the catalog",async()=>{
  const {preview,opts,renders}=setup();
  const level=opts.level;
  for(const input of ["UnCh-abcdef",level.data.url,"https://unknown.invalid/levels/test",external+"?token=abc"]){
    await assert.rejects(preview(input));
  }
  for(const fields of [{visibility:"private"},{isPublic:false},{unlisted:true},{isHidden:true},{tags:[{icon:"lock",title:"Unlisted"}]},{status:"draft"},{tags:null}]){
    opts.level={...level,...fields};
    await assert.rejects(preview(external),/verified public/);
  }
  assert.equal(renders.length,0);
  opts.level=level;
  assert.equal(await preview(external),null);
  assert.equal(renders.length,1);
  assert.equal(renders[0].chart_url,level.data.url);
  assert.equal(renders[0].difficulty,"EXPERT");
  opts.level={...level,name:"another",tags:[]};
  const other="https://cc.milkbun.org/levels/another";
  await assert.rejects(preview(other),/verified public/);
  opts.listed=[{name:"another"}];
  assert.equal(await preview(other),null);
  assert.equal(renders.length,2);
});

test("PP uses the current XX! rating and note count with manual and offline fallback",async()=>{
  const {bot,pp,opts}=setup();
  const result=await bot.handlePerformancePoints({song:"11013",great:10,bad:2,miss:1,combo:490});
  assert.equal(pp[0].rating,31.4);
  assert.equal(pp[0].noteCount,1198);
  assert.equal(pp[0].perfect,1185);
  assert.equal(pp[0].miss,3);
  assert.match(result.embeds[0].description,/912\.34/);
  opts.ppDown=true;
  const custom=await bot.handlePerformancePoints({song:"custom:60245"});
  assert.equal(pp[1].rating,28.6);
  assert.match(custom.embeds[0].description,/ALL PERFECT/);
  const manual=await bot.handlePerformancePoints({constant:30,nc:888,speed:1.2});
  assert.match(manual.embeds[0].description,/1\.20/);
  assert.equal(pp.length,2);
});

test("Discord defers and edits, then menu and button open private follow-ups",async()=>{
  const {bot,edits}=setup();
  let pending;
  const event={waitUntil(job){pending=job}};
  const command={token:"test-token",data:{name:"song_info",options:[{name:"song",value:"official:11013"}]}};
  assert.equal((await (await bot.handleCommand(command,event)).json()).type,5);
  await pending;
  assert.deepEqual(edits[0].allowed_mentions,{parse:[]});
  for(let i=0;i<2;i++){
    const custom_id=edits[i].components[0].components[0].custom_id;
    const message={token:"test-token",data:{custom_id,values:i?undefined:["MASTER"]}};
    const ack=await bot.handleSongComponent(message,event).json();
    assert.deepEqual(ack,{type:5,data:{flags:64}});
    await pending;
  }
  assert.equal(edits[2].embeds[0].image.url,officialURL);
});

test("a failed catalog doesn't block the other and a removed song never gets a fallback preview",async()=>{
  const {opts,complete,data,preview,renders}=setup();
  opts.down="official";
  assert.equal((await complete("chart_preview","souvenir"))[0].value,"custom:60245:6");
  data.custom.length=0;
  await assert.rejects(preview(unch),/no longer available/);
  assert.equal(renders.length,0);
});

test("selected songs and components need only public detail on a cold Worker and verify the returned ID",async()=>{
  const {bot,complete,requests,preview,official}=setup();
  const key=(await complete("chart_info","11013"))[0].value;
  bot.searchCache.clear();
  requests.length=0;
  const choices=await complete("chart_info","ex",key);
  assert.equal(choices[0].value,"EXPERT");
  const song=await bot.handleSongInfo({song:key});
  assert.equal(song.components[0].components[0].custom_id,"xx-chart:"+key);
  assert.equal((await preview(key)).embeds[0].image.url,officialURL);
  assert.equal(requests.filter(x=>x===site+"/api/songs?v=5&kind=official&row=15&id=11013").length,3);
  assert.equal(requests.length,4);
  official.id="11014";
  await assert.rejects(preview(key),/no longer available/);
});
