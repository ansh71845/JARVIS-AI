'use strict';
const MODEL='gemini-3.8-flash';
const UPSTREAM='https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent';
const ORIGINS=['https://jarvis-ai-five-nu.vercel.app','https://jarvis-ai-ansh-0328.vercel.app','https://jarvis-ai-git-audit-jarvis-mark-vii-hardening-ansh-0328.vercel.app','https://localhost','http://localhost','capacitor://localhost'];
function allowed(){
 const values=[...ORIGINS,...String(process.env.JARVIS_ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)];
 for(const k of ['VERCEL_URL','VERCEL_BRANCH_URL','VERCEL_PROJECT_PRODUCTION_URL']){const h=String(process.env[k]||'').trim();if(h&&!h.includes('/')&&!h.includes('@'))values.push('https://'+h);}
 return new Set(values.map(v=>{if(v==='capacitor://localhost')return v;try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)?u.origin:null;}catch(_){return null;}}).filter(Boolean));
}
function send(res,status,payload){res.status(status);return res.json(payload);}
function setHeaders(res){res.setHeader('Cache-Control','no-store, max-age=0');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Vary','Origin');}
function cors(req,res,required){const o=String(req.headers.origin||'').trim();if(!o)return !required;if(!allowed().has(o))return false;res.setHeader('Access-Control-Allow-Origin',o);res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Max-Age','600');return true;}
function fail(res,status,code,message,retry){if(retry>0)res.setHeader('Retry-After',String(retry));const e={code,message};if(retry>0)e.retryAfterSeconds=retry;return send(res,status,{error:e});}
function bodyOf(req){if(req.body&&typeof req.body==='object'&&!Array.isArray(req.body))return req.body;if(typeof req.body==='string'){try{return JSON.parse(req.body);}catch(_){return null;}}return null;}
function validate(b){
 if(!b||typeof b.prompt!=='string')return {error:'A text prompt is required.'};
 const prompt=b.prompt.trim();if(!prompt||prompt.length>4000)return {error:'The prompt must contain between 1 and 4000 characters.'};
 const history=b.history===undefined?[]:b.history;if(!Array.isArray(history)||history.length>8)return {error:'Conversation history is invalid or too long. Clear the AI session and retry.'};
 let size=prompt.length;const contents=[];
 for(const h of history){if(!h||!['user','model'].includes(h.role)||typeof h.text!=='string')return {error:'Conversation history contains an invalid message.'};const text=h.text.trim();if(!text||text.length>4000)return {error:'A conversation message is too long or empty.'};size+=text.length;contents.push({role:h.role,parts:[{text}]});}
 if(size>12000)return {error:'Conversation context is too large. Clear the AI session and retry.'};
 contents.push({role:'user',parts:[{text:prompt}]});return {contents};
}
function retryDelay(response,data){const n=Number(response.headers&&response.headers.get&&response.headers.get('retry-after'));if(Number.isFinite(n)&&n>0)return Math.min(60,Math.ceil(n));const details=data&&data.error&&Array.isArray(data.error.details)?data.error.details:[];for(const d of details){const m=String(d&&(d.retryDelay||d.retry_delay)||'').match(/^(\d+(?:\.\d+)?)s$/);if(m)return Math.min(60,Math.max(1,Math.ceil(Number(m[1]))));}return 15;}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function callGoogle(key,contents){
 const request={systemInstruction:{parts:[{text:'You are J.A.R.V.I.S., a precise and useful personal assistant. Answer clearly, distinguish verified facts from uncertainty, and never claim to perform actions you have not performed.'}]},contents,generationConfig:{temperature:0.6,maxOutputTokens:900}};
 for(let attempt=0;attempt<2;attempt++){
  let response;
  try{response=await fetch(UPSTREAM,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(request),signal:AbortSignal.timeout(45000)});}
  catch(e){if(e&&['AbortError','TimeoutError'].includes(e.name))return {status:504,code:'UPSTREAM_TIMEOUT',message:'Gemini did not respond before the server timeout. Try again shortly.'};if(attempt===0){await sleep(300);continue;}return {status:503,code:'UPSTREAM_CONNECTION_FAILED',message:'The J.A.R.V.I.S. server could not connect to Google Gemini. Check deployment and try again.'};}
  let data=null;try{data=await response.json();}catch(_){}
  if(response.ok){const c=data&&Array.isArray(data.candidates)?data.candidates[0]:null;const text=c&&c.content&&Array.isArray(c.content.parts)?c.content.parts.map(p=>typeof p.text==='string'?p.text:'').join('').trim():'';if(!text){const blocked=data&&data.promptFeedback&&data.promptFeedback.blockReason;return {status:502,code:blocked?'PROMPT_BLOCKED':'EMPTY_MODEL_RESPONSE',message:blocked?'Gemini could not answer this prompt under its safety rules. Rephrase the request.':'Gemini returned no text. Try a shorter or more specific prompt.'};}return {status:200,text,model:MODEL};}
  if([500,502,503].includes(response.status)&&attempt===0){await sleep(350);continue;}
  if([401,403].includes(response.status))return {status:502,code:'GEMINI_CREDENTIAL_REJECTED',message:'Google rejected the server credential or project permissions. Check key restrictions and project access in Google AI Studio.'};
  if(response.status===429)return {status:429,code:'GEMINI_QUOTA_OR_RATE_LIMIT',message:'Google Gemini reported a quota or rate limit. Check project usage, RPM/TPM limits, billing, and spend caps in Google AI Studio.',retry:retryDelay(response,data)};
  if(response.status>=500)return {status:503,code:'GEMINI_TEMPORARILY_UNAVAILABLE',message:'Google Gemini is temporarily unavailable after a retry. Try again shortly.'};
  return {status:502,code:'GEMINI_REQUEST_REJECTED',message:'Google Gemini rejected this request. Check model availability and project permissions.'};
 }
 return {status:503,code:'GEMINI_TEMPORARILY_UNAVAILABLE',message:'Google Gemini is temporarily unavailable. Try again shortly.'};
}
export default async function handler(req,res){
 setHeaders(res);const method=String(req.method||'GET').toUpperCase();
 if(method==='OPTIONS'){if(!cors(req,res,true))return fail(res,403,'ORIGIN_NOT_ALLOWED','This app origin is not allowed to use the Gemini bridge.');res.status(204);return res.end();}
 if(method==='GET'){if(!cors(req,res,false))return fail(res,403,'ORIGIN_NOT_ALLOWED','This app origin is not allowed to query bridge status.');return send(res,200,{configured:Boolean(process.env.GEMINI_API_KEY),model:MODEL});}
 if(method!=='POST')return fail(res,405,'METHOD_NOT_ALLOWED','Use GET for status or POST to send a question.');
 if(!cors(req,res,true))return fail(res,403,'ORIGIN_NOT_ALLOWED','This app origin is not allowed to use the Gemini bridge.');
 const length=Number(req.headers['content-length']||0);if(Number.isFinite(length)&&length>20000)return fail(res,413,'REQUEST_TOO_LARGE','The Gemini request exceeded the server size limit.');
 const key=process.env.GEMINI_API_KEY;if(!key)return fail(res,503,'AI_NOT_CONFIGURED','Gemini is not configured on the server. Add GEMINI_API_KEY as a Secret in Vercel Project Settings → Environment Variables, then redeploy.');
 const checked=validate(bodyOf(req));if(checked.error)return fail(res,400,'INVALID_REQUEST',checked.error);
 const result=await callGoogle(key,checked.contents);if(result.status!==200)return fail(res,result.status,result.code,result.message,result.retry);
 return send(res,200,{text:result.text,model:result.model});
};
