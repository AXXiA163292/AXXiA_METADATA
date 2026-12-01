const VERSION="XX!-PP-V15.1";
const APP_ID="1456950637248905392";
const PUBLIC_KEY="4fa37685ee01cc00bc6fa83d6052b3de70471413adc5d97e072adcf836744338";
const SHEET_ID="1Fpp_sJbGjuKxUAcWhZOM1YqHJJrUHTWE56lO4dthhak";
const RAW_SHEET="custom_metadata_raw";
const CUSTOM_SHEET="custom";
const BASE_URL="https://axxia163292.axxia163292.workers.dev/";

const DIFFICULTIES=["APPEND","MASTER","EXPERT","HARD","NORMAL","EASY","GIMMICK"];

const PREFIXES={
APPEND:"ap",
MASTER:"ms",
EXPERT:"ex",
HARD:"hr",
NORMAL:"nm",
EASY:"ez",
GIMMICK:"gm"
};

const COLORS={
APPEND:0xF4B6D2,
MASTER:0xC5B4F3,
EXPERT:0xF2A6A6,
HARD:0xF3C28E,
NORMAL:0xA9D9B5,
EASY:0xA9CFF0,
GIMMICK:0x808080
};

const SONG_INFO_COLOR=0xF4B6D2;
const UNKNOWN_DIFFICULTY_COLOR=0x808080;
const FENCE="\x60\x60\x60";

// Worker variables:
// ADMIN_KEY
// BOT_TOKEN
// RENDER_URL
// RENDER_SECRET

const DIFF_CHOICES=DIFFICULTIES.map(x=>({name:x,value:x}));

const COMMANDS=[
    {
        name:"performance_points",
            description:"Calculate performance points",
                options:[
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
                                                                        name:"song_info",
                                                                            description:"Get song information",
                                                                                options:[
                                                                                    {type:3,name:"song",description:"Song title",required:true,autocomplete:true}
                                                                                        ]
                                                                                            },
                                                                                                {
                                                                                                    name:"chart_info",
                                                                                                        description:"Get chart information",
                                                                                                            options:[
                                                                                                                {type:3,name:"song",description:"Song title",required:true,autocomplete:true},
                                                                                                                    {type:3,name:"difficulty",description:"Chart difficulty",required:false,choices:DIFF_CHOICES}
                                                                                                                        ]
                                                                                                                            },
                                                                                                                                {
                                                                                                                                name:"chart_preview",
                                                                                                                                description:"Render a chart as an image",
                                                                                                                                options:[
                                                                                                                                {type:3,name:"song",description:"Song title or url",required:true,autocomplete:true},
                                                                                                                                {type:3,name:"difficulty",description:"Chart difficulty",required:false,autocomplete:true}
                                                                                                                                ]
                                                                                                                                }
                                                                                                                                ].map(c=>({...c,integration_types:[0],contexts:[0,1]}));

                                                                                                                                    addEventListener("fetch",event=>{
                                                                                                                                        event.respondWith(
                                                                                                                                            handleRequest(event.request,event).catch(error=>
                                                                                                                                                new Response(String(error&&error.stack||error),{status:500})
                                                                                                                                                    )
                                                                                                                                                        );
                                                                                                                                                            });
                                                                                                                                                                
                                                                                                                                                                    // Keep the free rendering service awake.
                                                                                                                                                                    addEventListener("scheduled",event=>{
                                                                                                                                                                    if(globalThis.RENDER_URL){
                                                                                                                                                                    event.waitUntil(
                                                                                                                                                                    fetch(globalThis.RENDER_URL.replace(/\/render\/?$/,"/")).catch(()=>{})
                                                                                                                                                                    );
                                                                                                                                                                    }
                                                                                                                                                                    });

                                                                                                                                                                    async function handleRequest(request,event){
                                                                                                                                                                    try{
                                                                                                                                                                    const url=new URL(request.url);

                                                                                                                                                                    if(url.pathname==="/register"){
                                                                                                                                                                    return await registerCommands(request);
                                                                                                                                                                    }

                                                                                                                                                                    if(url.pathname.startsWith("/download/")){
                                                                                                                                                                    return await downloadChart(url.pathname.split("/").pop());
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

                                                                                                                                                                    return json({
                                                                                                                                                                    type:4,
                                                                                                                                                                    data:{content:"Unsupported interaction.",flags:64}
                                                                                                                                                                    });

                                                                                                                                                                    }catch(error){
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

                                                                                                                                                                    async function registerCommands(request){
                                                                                                                                                                    if(request.method!=="POST"){
                                                                                                                                                                    return new Response("Method not allowed",{status:405});
                                                                                                                                                                    }

                                                                                                                                                                    const auth=request.headers.get("authorization")||"";

                                                                                                                                                                    if(!globalThis.ADMIN_KEY||auth!=="Bearer "+globalThis.ADMIN_KEY){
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
                                                                                                                                                                    body: JSON.stringify(COMMANDS.map(command => ({
                                                                                                                                                                            ...command,
                                                                                                                                                                                        integration_types: [0],
                                                                                                                                                                                                        contexts: [0, 1, 2]
                                                                                                                                                                                                                        })))
                                                                                                                                                                                                                        }
                                                                                                                                                                                                                        );

                                                                                                                                                                                                                        const result=await response.text();

                                                                                                                                                                                                                        return new Response(result,{
                                                                                                                                                                                                                        status:response.status,
                                                                                                                                                                                                                        headers:{"Content-Type":"application/json"}
                                                                                                                                                                                                                        });
                                                                                                                                                                                                                        }

                                                                                                                                                                                                                        async function handleAutocomplete(interaction){
                                                                                                                                                                                                                        const command=interaction.data.name;

                                                                                                                                                                                                                        if(!["performance_points","song_info","chart_info","chart_preview"].includes(command)){
                                                                                                                                                                                                                        return json({type:8,data:{choices:[]}});
                                                                                                                                                                                                                        }

                                                                                                                                                                                                                        const opts=interaction.data.options||[];
                                                                                                                                                                                                                        const focused=opts.find(x=>x.focused);

                                                                                                                                                                                                                        if(!focused){
                                                                                                                                                                                                                        return json({type:8,data:{choices:[]}});
                                                                                                                                                                                                                        }

                                                                                                                                                                                                                        const query=String(focused.value||"").toLowerCase();

                                                                                                                                                                                                                        const songs=await getSongs();

                                                                                                                                                                                                                        // Chart preview difficulty autocomplete.
                                                                                                                                                                                                                        if(command==="chart_preview"&&focused.name==="difficulty"){
                                                                                                                                                                                                                        const songValue=clean((opts.find(x=>x.name==="song")||{}).value);
                                                                                                                                                                                                                        const levelId=extractLevelId(songValue);

                                                                                                                                                                                                                        let available=[];

                                                                                                                                                                                                                        // UntitledCharts levels have unknown difficulty.
                                                                                                                                                                                                                        // Therefore, no difficulty choices are returned.
                                                                                                                                                                                                                        if(!levelId){
                                                                                                                                                                                                                        const song=findSong(songs,songValue);

                                                                                                                                                                                                                        if(song){
                                                                                                                                                                                                                        available=getAvailableCharts(song)
                                                                                                                                                                                                                        .sort((a,b)=>DIFFICULTIES.indexOf(a.difficulty)-DIFFICULTIES.indexOf(b.difficulty))
                                                                                                                                                                                                                        .map(chart=>({
                                                                                                                                                                                                                        difficulty:chart.difficulty,
                                                                                                                                                                                                                        label:`${chart.difficulty} • Lvl.${clean(chart.level)}`
                                                                                                                                                                                                                        }));
                                                                                                                                                                                                                        }
                                                                                                                                                                                                                        }

                                                                                                                                                                                                                        const choices=available
                                                                                                                                                                                                                        .filter(chart=>chart.difficulty.toLowerCase().includes(query))
                                                                                                                                                                                                                        .slice(0,25)
                                                                                                                                                                                                                        .map(chart=>({
                                                                                                                                                                                                                        name:chart.label,
                                                                                                                                                                                                                        value:chart.difficulty
                                                                                                                                                                                                                        }));

                                                                                                                                                                                                                        return json({type:8,data:{choices}});
                                                                                                                                                                                                                        }

                                                                                                                                                                                                                        // Song autocomplete.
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

                                                                                                                                                                                                                        async function handleCommand(interaction,event){
                                                                                                                                                                                                                        const name=interaction.data.name;

                                                                                                                                                                                                                        const options=Object.fromEntries(
                                                                                                                                                                                                                        (interaction.data.options||[]).map(x=>[x.name,x.value])
                                                                                                                                                                                                                        );

                                                                                                                                                                                                                        if(name==="chart_preview"){
                                                                                                                                                                                                                        event.waitUntil(runChartPreview(interaction,options));
                                                                                                                                                                                                                        return json({type:5});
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

                                                                                                                                                                                                                        // ---------- GOOGLE SHEETS ----------

                                                                                                                                                                                                                        async function getCSV(sheet){
                                                                                                                                                                                                                        const url=`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheet)}`;

                                                                                                                                                                                                                        const response=await fetch(url,{
                                                                                                                                                                                                                        cf:{cacheTtl:60,cacheEverything:true}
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

                                                                                                                                                                                                                        async function getSongs(){
                                                                                                                                                                                                                        return getCSV(RAW_SHEET);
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

                                                                                                                                                                                                                        return `${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,"0")}`;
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

                                                                                                                                                                                                                        return available.find(c=>c.difficulty==="MASTER")||available[0]||null;
                                                                                                                                                                                                                        }

                                                                                                                                                                                                                        function getChart(song,difficulty){
                                                                                                                                                                                                                        return getAvailableCharts(song).find(c=>c.difficulty===difficulty);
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

                                                                                                                                                                                                                        const charters=[...new Set(
                                                                                                                                                                                                                        (rows||[])
                                                                                                                                                                                                                        .map(row=>getCharterValue(row.charter))
                                                                                                                                                                                                                        .filter(validValue)
                                                                                                                                                                                                                        )];

                                                                                                                                                                                                                        return charters.join(", ");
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

                                                                                                                                                                                                                        return customRows.filter(row=>ids.includes(clean(row.lvlId)));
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
                                                                                                                                                                                                                        const values=[...new Set(
                                                                                                                                                                                                                        rows.map(row=>clean(row.artist)).filter(validValue)
                                                                                                                                                                                                                        )];

                                                                                                                                                                                                                        return values.join(", ");
                                                                                                                                                                                                                        }

                                                                                                                                                                                                                        // ---------- CHART INFORMATION ----------

                                                                                                                                                                                                                        function getPrivacyText(metadata){
                                                                                                                                                                                                                        const privacy=validValue(metadata.privacy)?clean(metadata.privacy):"Public";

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

                                                                                                                                                                                                                        async function handleChartInfo(options){
                                                                                                                                                                                                                        const songs=await getSongs();
                                                                                                                                                                                                                        const song=findSong(songs,options.song);

                                                                                                                                                                                                                        if(!song){
                                                                                                                                                                                                                        return {content:"Song not found.",flags:64};
                                                                                                                                                                                                                        }

                                                                                                                                                                                                                        const requestedDifficulty=clean(options.difficulty||"").toUpperCase();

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

                                                                                                                                                                                                                        const high=["HARD","EXPERT","MASTER","APPEND"].includes(difficulty);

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
                                                                                                                                                                                                                        new URL("download/"+encodeURIComponent(metadata.lvlId),BASE_URL).href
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

                                                                                                                                                                                                                            if(/^https?:\/\//i.test(clean(chartData))){
                                                                                                                                                                                                                            const response=await fetch(clean(chartData));

                                                                                                                                                                                                                            if(!response.ok){
                                                                                                                                                                                                                            return new Response("Unable to retrieve chart data",{status:502});
                                                                                                                                                                                                                            }

                                                                                                                                                                                                                            return new Response(response.body,{
                                                                                                                                                                                                                            status:200,
                                                                                                                                                                                                                            headers:{
                                                                                                                                                                                                                            "Content-Type":response.headers.get("Content-Type")||"application/octet-stream",
                                                                                                                                                                                                                            "Content-Disposition":`attachment; filename="${filename}"`,
                                                                                                                                                                                                                            "Cache-Control":"no-store"
                                                                                                                                                                                                                            }
                                                                                                                                                                                                                            });
                                                                                                                                                                                                                            }

                                                                                                                                                                                                                            return new Response(clean(chartData),{
                                                                                                                                                                                                                            status:200,
                                                                                                                                                                                                                            headers:{
                                                                                                                                                                                                                            "Content-Type":"text/plain;charset=utf-8",
                                                                                                                                                                                                                            "Content-Disposition":`attachment; filename="${filename}"`,
                                                                                                                                                                                                                            "Cache-Control":"no-store"
                                                                                                                                                                                                                            }
                                                                                                                                                                                                                            });
                                                                                                                                                                                                                            }

                                                                                                                                                                                                                            function safeFilename(value){
                                                                                                                                                                                                                            return clean(value)
                                                                                                                                                                                                                            .replace(/[^a-z0-9_-]+/gi,"_")
                                                                                                                                                                                                                            .slice(0,80)||"chart";
                                                                                                                                                                                                                            }

                                                                                                                                                                                                                            // ---------- UNTITLEDCHARTS ----------

                                                                                                                                                                                                                            function extractLevelId(value){
                                                                                                                                                                                                                            const match=clean(value).match(/UnCh-[0-9a-f]+/i);

                                                                                                                                                                                                                            return match
                                                                                                                                                                                                                            ?"UnCh-"+match[0].slice(5).toLowerCase()
                                                                                                                                                                                                                            :null;
                                                                                                                                                                                                                            }

                                                                                                                                                                                                                            function absUrl(url){
                                                                                                                                                                                                                            url=clean(url);

                                                                                                                                                                                                                            if(!url){
                                                                                                                                                                                                                            return "";
                                                                                                                                                                                                                            }

                                                                                                                                                                                                                            try{
                                                                                                                                                                                                                            return new URL(url,"https://untitledcharts.com").href;
                                                                                                                                                                                                                            }catch{
                                                                                                                                                                                                                            return "";
                                                                                                                                                                                                                            }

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

                                                                                                                                                                                                                            
function parseSonolusLevelUrl(input){
const url=new URL(String(input).trim());
if(!["https:","http:"].includes(url.protocol))throw new Error("Invalid URL protocol.");
const pathname=url.pathname.replace(/\/+$/,"");
const match=pathname.match(/^(.*)\/(sonolus\/)?levels\/([^/]+)$/);
if(!match)throw new Error("Invalid Sonolus level URL.");
const prefix=match[1]||"";
const levelId=decodeURIComponent(match[3]);
return{
apiUrl:`${url.origin}${prefix}/sonolus/levels/${encodeURIComponent(levelId)}`,
dataBase:`${url.origin}${prefix}/`
};
}

async function fetchLevelInfo(input){
const {apiUrl,dataBase}=parseSonolusLevelUrl(input);
const response=await fetch(apiUrl,{headers:{Accept:"application/json"}});
if(!response.ok)throw new Error(`Sonolus API returned HTTP ${response.status}.`);
const item=await response.json();
return{
title:clean(item.title)||"Chart",
chartUrl:item.data?.url?new URL(item.data.url,dataBase).href:null,
jacketUrl:item.cover?.url?new URL(item.cover.url,dataBase).href:null,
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
                                                                                                                                                                                                                                                                                                                                                    body:JSON.stringify({content:String(message).slice(0,1900),embeds:[]})
                                                                                                                                                                                                                                                                                                                                                    });

                                                                                                                                                                                                                                                                                                                                                    try{
                                                                                                                                                                                                                                                                                                                                                    if(!globalThis.RENDER_URL||!globalThis.RENDER_SECRET){
                                                                                                                                                                                                                                                                                                                                                    return await fail("Renderer is not configured.");
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    let title;
                                                                                                                                                                                                                                                                                                                                                    let chartUrl;
                                                                                                                                                                                                                                                                                                                                                    let jacket;
                                                                                                                                                                                                                                                                                                                                                    let difficulty=null;
                                                                                                                                                                                                                                                                                                                                                    let level=null;
                                                                                                                                                                                                                                                                                                                                                    let charter="";

                                                                                                                                                                                                                                                                                                                                                    const songInput=clean(options.song||"");
const requested=clean(options.difficulty||"").toUpperCase();
const isDirectUrl=/^https?:\/\//i.test(songInput);
const levelId=isDirectUrl?null:extractLevelId(songInput);

if(isDirectUrl||levelId){
const info=await fetchLevelInfo(songInput);

title=info.title;
chartUrl=info.chartUrl;
jacket=info.jacketUrl;
level=info.rating;
difficulty=null;
charter=info.charter;

if(!chartUrl||!/^https?:\/\//i.test(chartUrl)){
return await fail("This level has no chart data link.");
}

}else{
                                                                                                                                                                                                                                                                                                                                                    const songs=await getSongs();
                                                                                                                                                                                                                                                                                                                                                    const song=findSong(songs,options.song);

                                                                                                                                                                                                                                                                                                                                                    if(!song){
                                                                                                                                                                                                                                                                                                                                                    return await fail("Song not found.");
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    const chart=requested?getChart(song,requested):getDefaultChart(song);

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
                                                                                                                                                                                                                                                                                                                                                    return await fail("This chart has no downloadable chart data link.");
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    const customRows=await getCustomRows();

                                                                                                                                                                                                                                                                                                                                                    jacket=await getJacketUrl(song,customRows);
                                                                                                                                                                                                                                                                                                                                                    title=clean(song.displayTitle);
                                                                                                                                                                                                                                                                                                                                                    difficulty=chart.difficulty;
                                                                                                                                                                                                                                                                                                                                                    level=chart.level;

                                                                                                                                                                                                                                                                                                                                                    const chartRows=getChartCustomRows(song,chart,customRows);
                                                                                                                                                                                                                                                                                                                                                    charter=getCharter(song,chartRows);
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    const knownDifficulty=DIFFICULTIES.includes(difficulty);

                                                                                                                                                                                                                                                                                                                                                    const embedTitle=knownDifficulty
                                                                                                                                                                                                                                                                                                                                                    ?`${title} • ${difficulty} Lvl.${clean(level)}`
                                                                                                                                                                                                                                                                                                                                                    :`${title}${validValue(level)?` • Lvl.${clean(level)}`:""}`;

                                                                                                                                                                                                                                                                                                                                                    const embedColor=knownDifficulty
                                                                                                                                                                                                                                                                                                                                                    ?COLORS[difficulty]
                                                                                                                                                                                                                                                                                                                                                    :UNKNOWN_DIFFICULTY_COLOR;

                                                                                                                                                                                                                                                                                                                                                    const embedFooter=validValue(charter)?clean(charter):"";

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
                                                                                                                                                                                                                                                                                                                                                    const waking=error&&(error.name==="TimeoutError"||error.name==="AbortError");

                                                                                                                                                                                                                                                                                                                                                    await fail(
                                                                                                                                                                                                                                                                                                                                                    waking
                                                                                                                                                                                                                                                                                                                                                    ?"Renderer is waking up. Try again in a minute."
                                                                                                                                                                                                                                                                                                                                                    :"Error: "+String(error&&error.message||error)
                                                                                                                                                                                                                                                                                                                                                    );
                                                                                                                                                                                                                                                                                                                                                    }    
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    // ---------- PERFORMANCE POINTS ----------

                                                                                                                                                                                                                                                                                                                                                    async function handlePerformancePoints(options){
                                                                                                                                                                                                                                                                                                                                                    const songs=await getSongs();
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
                                                                                                                                                                                                                                                                                                                                                    return {content:"Custom mode requires both constant and NC.",flags:64};
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    }else{
                                                                                                                                                                                                                                                                                                                                                    song=findSong(songs,options.song);

                                                                                                                                                                                                                                                                                                                                                    if(!song){
                                                                                                                                                                                                                                                                                                                                                    return {content:"Song not found.",flags:64};
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    const available=getAvailableCharts(song);

                                                                                                                                                                                                                                                                                                                                                    if(!available.length){
                                                                                                                                                                                                                                                                                                                                                    return {content:"No charts available for this song.",flags:64};
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    if(!options.difficulty){
                                                                                                                                                                                                                                                                                                                                                    chart=available.find(c=>c.difficulty==="MASTER")||available[0];
                                                                                                                                                                                                                                                                                                                                                    }else{
                                                                                                                                                                                                                                                                                                                                                    chart=available.find(c=>c.difficulty===difficulty);
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    if(!chart){
                                                                                                                                                                                                                                                                                                                                                    return {content:`No ${difficulty} chart found for this song.`,flags:64};
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    difficulty=chart.difficulty;
                                                                                                                                                                                                                                                                                                                                                    rating=numberValue(chart.constant,numberValue(chart.level,0));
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
                                                                                                                                                                                                                                                                                                                                                    const combo=options.combo===undefined?nc:numberValue(options.combo,-1);
                                                                                                                                                                                                                                                                                                                                                    const speed=options.speed===undefined?1:numberValue(options.speed,1);

                                                                                                                                                                                                                                                                                                                                                    if([great,good,bad,miss,combo].some(value=>!Number.isInteger(value)||value<0)){
                                                                                                                                                                                                                                                                                                                                                    return {content:"Judgments and combo must be non-negative integers.",flags:64};
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    if(great+good+bad+miss>nc){
                                                                                                                                                                                                                                                                                                                                                    return {content:"The total judgments cannot exceed NC.",flags:64};
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    if(combo>nc){
                                                                                                                                                                                                                                                                                                                                                    return {content:"Combo cannot exceed NC.",flags:64};
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    if(speed<0.5||speed>2){
                                                                                                                                                                                                                                                                                                                                                    return {content:"Speed must be between 0.50 and 2.00.",flags:64};
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    const perfect=nc-great-good-bad-miss;
                                                                                                                                                                                                                                                                                                                                                    const chartWeight=2.3335e-17*Math.pow(rating,13.06);

                                                                                                                                                                                                                                                                                                                                                    const chartRating=rating*Math.pow(
                                                                                                                                                                                                                                                                                                                                                    Math.exp(1.69852*(Math.pow(speed,1.77)-1))*
                                                                                                                                                                                                                                                                                                                                                    (difficulty==="APPEND"?1+Math.pow((39-rating)/13,2):1),
                                                                                                                                                                                                                                                                                                                                                    1/13.01
                                                                                                                                                                                                                                                                                                                                                    );

                                                                                                                                                                                                                                                                                                                                                    const arc=calculateArc(rating,perfect,great,good,bad,miss,nc);
                                                                                                                                                                                                                                                                                                                                                    const aim=calculateAim(combo,nc);
                                                                                                                                                                                                                                                                                                                                                    const skill=calculateSkill(rating,great,combo,miss,nc);
                                                                                                                                                                                                                                                                                                                                                    const pp=chartWeight*(arc*aim*skill);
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
                                                                                                                                                                                                                                                                                                                                                    if(!nc){
                                                                                                                                                                                                                                                                                                                                                    return 0;
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    try{
                                                                                                                                                                                                                                                                                                                                                    const grV=-27000/Math.pow(rating,3);
                                                                                                                                                                                                                                                                                                                                                    const gdV=-21952/Math.pow(rating,3);
                                                                                                                                                                                                                                                                                                                                                    const brV=-20000/Math.pow(rating,3);

                                                                                                                                                                                                                                                                                                                                                    const grR=great/nc;
                                                                                                                                                                                                                                                                                                                                                    const gdR=good/nc;
                                                                                                                                                                                                                                                                                                                                                    const brR=(bad+miss)/nc;

                                                                                                                                                                                                                                                                                                                                                    return Math.max(
                                                                                                                                                                                                                                                                                                                                                    0,
                                                                                                                                                                                                                                                                                                                                                    (
                                                                                                                                                                                                                                                                                                                                                    perfect+
                                                                                                                                                                                                                                                                                                                                                    nc*grV*Math.pow(grR,0.45)+
                                                                                                                                                                                                                                                                                                                                                    nc*gdV*Math.pow(gdR,0.35)+
                                                                                                                                                                                                                                                                                                                                                    nc*brV*Math.pow(brR,0.2)
                                                                                                                                                                                                                                                                                                                                                    )/nc
                                                                                                                                                                                                                                                                                                                                                    );

                                                                                                                                                                                                                                                                                                                                                    }catch{
                                                                                                                                                                                                                                                                                                                                                    return 0;
                                                                                                                                                                                                                                                                                                                                                    }
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    function calculateAim(combo,nc){
                                                                                                                                                                                                                                                                                                                                                    if(!nc){
                                                                                                                                                                                                                                                                                                                                                    return 0;
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    const ratio=combo/nc;
                                                                                                                                                                                                                                                                                                                                                    return Math.pow(ratio,1.16)*(2-ratio);
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    function calculateSkill(rating,great,combo,miss,nc){
                                                                                                                                                                                                                                                                                                                                                    if(great===0){
                                                                                                                                                                                                                                                                                                                                                    return 1;
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    if(combo===nc){
                                                                                                                                                                                                                                                                                                                                                    return Math.pow((rating-17.9)/21.2,0.45);
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    if(miss<=13){
                                                                                                                                                                                                                                                                                                                                                    return Math.pow((rating-21.9)/17.2,0.55);
                                                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                                                    return Math.pow((rating-28.9)/10,0.65);
                                                                                                                                                                                                                                                                                                                                                    }