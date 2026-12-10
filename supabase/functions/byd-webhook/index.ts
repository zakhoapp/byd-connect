// BYDMate webhook: custom bearer authentication, no JWT gateway verification.
const reply=(status:number,body:object)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function equal(a:string,b:string){const e=new TextEncoder();const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',e.encode(a)),crypto.subtle.digest('SHA-256',e.encode(b))]);let d=0;const xx=new Uint8Array(x),yy=new Uint8Array(y);for(let i=0;i<xx.length;i++)d|=xx[i]^yy[i];return d===0;}
Deno.serve(async(req)=>{
 if(req.method!=='POST')return reply(405,{error:'POST only'});
 const secret=Deno.env.get('BYD_WEBHOOK_SECRET')||'',owner=Deno.env.get('BYD_OWNER_ID')||'',url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(secret.length<32||!owner||!url||!key)return reply(503,{error:'Not configured'});
 if(!await equal(req.headers.get('authorization')||'','Bearer '+secret))return reply(401,{error:'Unauthorized'});
 if(!req.headers.get('content-type')?.toLowerCase().includes('application/json'))return reply(415,{error:'JSON required'});
 try{
 const reader=req.body?.getReader();if(!reader)return reply(400,{error:'Missing body'});
 const chunks:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();return reply(413,{error:'Body too large'});}chunks.push(value);}
 const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
 const raw=JSON.parse(new TextDecoder().decode(bytes));if(!raw||typeof raw!=='object'||Array.isArray(raw))return reply(400,{error:'Invalid object'});
 const now=Date.now()/1000,utc=raw.utc;if(typeof utc!=='number'||!Number.isFinite(utc)||utc<now-86400*7||utc>now+300)return reply(400,{error:'Invalid utc timestamp'});
 const data:Record<string,number|string|boolean>={};
 const ranges:Record<string,[number,number]>={soc:[0,100],soh:[0,150],speed:[0,400],power:[-1000,1000],batt_temp:[-80,150],ext_temp:[-80,100],cabin_temp:[-80,100],capacity:[0,300],odometer:[0,3000000],tire_pressure_fl:[0,10],tire_pressure_fr:[0,10],tire_pressure_rl:[0,10],tire_pressure_rr:[0,10],kwh_charged:[0,500],lat:[-90,90],lon:[-180,180],heading:[0,360]};
 for(const [k,[lo,hi]] of Object.entries(ranges)){const v=raw[k];if(typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi)data[k]=v;}
 for(const k of ['is_charging','is_parked']){const v=raw[k];if(v===true||v===false||v===0||v===1)data[k]=Boolean(v);}
 if(typeof raw.car_model==='string')data.car_model=raw.car_model.slice(0,100);
 if(!Object.keys(data).length)return reply(400,{error:'No telemetry fields'});
 const r=await fetch(url+'/rest/v1/rpc/byd_ingest',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_owner:owner,p_sample:new Date(utc*1000).toISOString(),p_data:data})});
 if(!r.ok){console.error('Ingest failed',r.status);return reply(502,{error:'Database error'});}return reply(200,{ok:true});
 }catch{return reply(400,{error:'Invalid request'});}
});