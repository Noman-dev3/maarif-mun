// Exercise pass generation without a live DB or delivery credentials.
// NODE_PATH must include pdf-lib, uqr, fflate, jsqr and pngjs.
const assert=require("node:assert/strict"),ts=require("typescript"),fs=require("fs"),Module=require("module");
const original=Module._load;
Module._load=function(id,...args){
  if(id.startsWith("jsr:"))return {};
  return original.call(this,id.replace(/^npm:([^@]+)@.+$/,"$1"),...args);
};
require.extensions[".ts"]=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,p);
const {preparePasses,inspectPass}=require("../supabase/functions/_shared/passes.ts");
const {mimeBody}=require("../supabase/functions/_shared/core.ts");
const {PNG}=require("pngjs"),decode=require("jsqr");
const reg={id:crypto.randomUUID(),status:"paid",ref:"MMUN-123456",full_name:"Sara Khan",institution:"Pak-Turk Maarif - Hayatabad Campus",committee:"UNSC",seat:"Pakistan"};
const tables={registrations:[reg],site_content:[{id:"main",data:require("../supabase/seed-content.json")}],event_passes:[],event_entries:[]};
const db={from(t){
 let rows=tables[t],error=null;
 const api={
  select(){return api;},
  eq(k,v){rows=rows.filter(x=>x[k]===v);return api;},
  insert(row){
   if(t==="event_entries"&&rows.some(x=>x.code===row.code))error={code:"23505"};
   else {const record={code:crypto.randomUUID(),event_day:new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Karachi"}).format(new Date()),...row};rows.push(record);rows=[record];}
   return api;
  },
  get error(){return error;},
  single(){return {data:rows[0],error};},maybeSingle(){return api.single();}
 };
 return api;
}};
(async()=>{
 await assert.rejects(()=>preparePasses(db,{...reg,status:"pending_payment"}));
 const pack=await preparePasses(db,reg);
 const card=pack.cards[0],png=PNG.sync.read(Buffer.from(card.qr,"base64"));
 const url=decode(new Uint8ClampedArray(png.data),png.width,png.height).data;
 assert.equal(url,"https://maarifmun.org/admin/#/checkin/"+tables.event_passes[0].code);
 const code=url.split("/").pop();
 assert.equal(card.qr,(await preparePasses(db,reg)).cards[0].qr);
 assert.equal((await inspectPass(db,code,"staff",false)).state,"valid");
 assert.equal((await inspectPass(db,code,"staff",true)).state,"admitted");
 assert.equal((await inspectPass(db,code,"staff",true)).state,"used");
 assert.equal(tables.event_entries.length,1);
 reg.status="cancelled";assert.equal(await inspectPass(db,code,"staff",false),null);reg.status="paid";
 assert.match(pack.html,/Sara Khan/);assert.doesNotMatch(pack.html,/Preview/);
 const message=mimeBody({files:pack.files,heading:"Confirmed",text:"Welcome",passHtml:pack.html},['MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="test"'],"test");
 assert.match(message,/Content-Type: application\/pdf/);
 if(process.env.MOCK_PASS_DIR){
  fs.writeFileSync(process.env.MOCK_PASS_DIR+"/sample.pdf",Buffer.from(card.pdf,"base64"));
  fs.writeFileSync(process.env.MOCK_PASS_DIR+"/sample.eml",message);
 }
 const observer=await preparePasses(db,{...reg,committee:"Observer"});
 assert.equal(observer.cards[0].seat,"General access");
 reg.delegation={members:["UNSC","WHO","PNA","CC","UNHRC","UNW","FIFA"].map((committee,i)=>({name:"Student "+i,committee,seat:"Pakistan"}))};
 const team=await preparePasses(db,reg);
 assert.equal(new Set(team.cards.map(x=>x.qr)).size,7);
 assert.equal(new Set(team.cards.map(x=>x.accent)).size,7);
 assert.equal(team.files.filter(f=>f.filename.endsWith(".pdf")).length,7);
 assert.equal(await inspectPass(db,code,"staff",false),null);
 console.log("Passed individual, observer, delegation, stable QR, duplicate entry, revocation and MIME checks.");
})().catch(e=>{console.error(e);process.exitCode=1;});
