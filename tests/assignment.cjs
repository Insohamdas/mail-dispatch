const assert = require('node:assert/strict');
const net = require('node:net');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { resolve } = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const env = {
  ...process.env, NODE_ENV:'development', PORT:'14000',
  DATABASE_URL:'postgresql://postgres:audit@127.0.0.1:15432/audit',
  REDIS_URL:'redis://127.0.0.1:16379', ELASTICSEARCH_URL:'http://127.0.0.1:19200',
  JWT_SECRET:'isolated-audit-secret', FRONTEND_URL:'http://127.0.0.1:13000', QUEUE_OPERATOR_EMAILS:'operator@example.test',
  RECONCILE_STALE_MS:'1000', WORKER_CONCURRENCY:'8'
};
Object.assign(process.env, env);
const load = (file) => require(resolve(file));
const { prisma } = load('src/config/prisma.ts');
const { redisClient } = load('src/config/redis.ts');
const { emailQueue } = load('src/queue/emailQueue.ts');
const { signAuthToken } = load('src/auth/jwt.ts');
const { getHourWindow } = load('src/rateLimiter/index.ts');
const receipts = [];
const children = [];
const sockets = new Set();
let sinkLag = 0;
let rejectRetry = true;
const smtp = net.createServer(socket => {
  sockets.add(socket);
  socket.on('close', () => sockets.delete(socket));
  socket.on('error', () => {});
  const reply = (line) => socket.write(line + '\r\n');
  let buf='', data=null, from='', to='', began=0;
  reply('220 local.audit ESMTP');
  socket.on('data', chunk => {
    buf += chunk;
    let end;
    while ((end=buf.indexOf('\r\n')) >= 0) {
      const line=buf.slice(0,end);
      buf=buf.slice(end+2);
      if (data !== null) {
        if (line === '.') {
          receipts.push({ from,to,began,mime:data });
          data=null;
          const lag=sinkLag;
          if (lag) setTimeout(() => { if (!socket.destroyed) reply('250 accepted'); },lag);
          else reply('250 accepted');
        } else data+=line+'\n';
      } else if (/^EHLO/i.test(line)) reply('250-local.audit\r\n250 AUTH PLAIN');
      else if (/^AUTH PLAIN/i.test(line)) reply('235 authenticated');
      else if (/^MAIL FROM:/i.test(line)) { from=line; began=Date.now(); reply('250 ok'); }
      else if (/^RCPT TO:/i.test(line)) { to=line; reply(rejectRetry && /retry0@/.test(line) ? '550 Mailbox unavailable' : '250 ok'); }
      else if (line==='DATA') { data=''; reply('354 send'); }
      else if (line==='QUIT') { reply('221 bye'); socket.end(); }
      else reply('250 ok');
    }
  });
});
const start = (script, label) => {
  const child=spawn(process.execPath,['--import','tsx',script],{env,stdio:['ignore','pipe','pipe']});
  children.push(child);
  for (const stream of [child.stdout,child.stderr]) {
    stream.on('data', b => {
      const str=b.toString();
      if (/reconcil|error|listen/i.test(str)) process.stdout.write('['+label+'] '+str.slice(0,1200));
    });
  }
  return child;
};
const wait = async (check, timeout=60000) => {
  const until=Date.now()+timeout;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now()>until) throw Error('condition timed out');
    await sleep(80);
  }
};
const stop = async (child, signal='SIGTERM') => {
  if (child.exitCode!==null || child.signalCode!==null) return;
  const stopped=once(child,'exit');
  child.kill(signal);
  await stopped;
};
const api = async (route, token, method='GET', body, key) => {
  const response=await fetch('http://127.0.0.1:14000'+route,{method,headers:{
    ...(token ? {Authorization:'Bearer '+token}:{}),
    ...(body ? {'Content-Type':'application/json'}:{}),
    ...(key ? {'Idempotency-Key':key}:{})
  },body:body ? JSON.stringify(body):undefined});
  return {status:response.status, response};
};
const body = (label,n,options={}) => ({
  subject:label+' {{firstName}}',bodyTemplate:'Hello {{firstName}}',
  bodyHtmlTemplate:'<p><strong>Hello {{firstName}}</strong></p>',
  recipients:Array.from({length:n},(_,i)=>({email:label+i+'@example.test',variables:{firstName:'Audit'}})),
  hourlyLimit:10000,delayBetweenMs:0,...options
});
const counts = async (id) => Object.fromEntries((await prisma.email.groupBy({by:['status'],where:{campaignId:id},_count:true})).map(r=>[r.status,r._count]));
(async () => {
  smtp.listen(15870,'127.0.0.1');
  await once(smtp,'listening');
  assert.equal(await prisma.user.count(), 0, 'Use the empty database from the dedicated assignment stack');
  assert.equal(await emailQueue.count(), 0, 'Use the empty queue from the dedicated assignment stack');
  let app=start('src/index.ts','api');
  await wait(async () => { try { return (await api('/health')).status===200; } catch {} });
  const owner=await prisma.user.create({data:{googleId:'audit-owner',email:'operator@example.test',name:'Operator'}});
  const outsider=await prisma.user.create({data:{googleId:'audit-outsider',email:'viewer@example.test',name:'Viewer'}});
  const token=signAuthToken({userId:owner.id,email:owner.email}), other=signAuthToken({userId:outsider.id,email:outsider.email});
  const senders=await Promise.all(Array.from({length:8},(_,i)=>prisma.sender.create({data:{
    email:'sender'+i+'@example.test',displayName:'Sink sender '+i,smtpHost:'127.0.0.1',smtpPort:15870,
    smtpUser:'audit',smtpPass:'audit',hourlyLimit:10000,minDelayMs:0
  }})));
  const schedule=async (payload,key)=> {
    const {status,response}=await api('/api/emails/schedule',token,'POST',payload,key);
    const result=await response.json();
    assert.equal(status,201,JSON.stringify(result));
    return result;
  };
  assert.equal((await api('/api/auth/dev-login',null,'POST',{email:owner.email})).status,404);
  assert.equal((await api('/api/queue/jobs')).status,401);
  assert.equal((await api('/api/queue/jobs',other)).status,403);
  assert.equal((await api('/api/queue/stats',token)).status,200);
  assert.equal((await api('/admin/queues')).status,401);
  assert.equal((await api('/admin/queues',token)).status,200);
  assert.equal((await api('/api/emails/schedule',token,'POST',body('invalid',1,{startTime:'bad'}))).status,400);
  assert.equal((await api('/api/emails/schedule',token,'POST',body('invalid',1,{hourlyLimit:1.5}))).status,400);
  const auth = await api('/api/auth/me',token);
  assert.equal((await auth.response.json()).user.email,owner.email);
  assert.equal((await api('/api/senders',token)).status,200);
  assert.equal((await api('/api/senders/quotas',token)).status,200);
  assert.equal((await api('/api/slack/status',token)).status,200);
  console.log('PASS access controls, session API, sender API, Slack status, input validation');
  const fixture=body('fixture',1,{startTime:new Date(Date.now()+300000).toISOString(),attachments:[{filename:'proof.txt',contentType:'text/plain',content:Buffer.from('exact test attachment').toString('base64')}]});
  const calls=await Promise.all(Array.from({length:16},()=>api('/api/emails/schedule',token,'POST',fixture,'same-key')));
  for (const call of calls) assert.ok([201,409].includes(call.status));
  const {campaignId}=await schedule(fixture,'same-key');
  assert.equal(await prisma.campaign.count({where:{userId:owner.id}}),1);
  const email=await prisma.email.findFirstOrThrow({where:{campaignId}});
  const attach=await prisma.campaignAttachment.findFirstOrThrow({where:{campaignId}});
  const url='/api/emails/'+email.id;
  assert.equal((await api(url,other)).status,404);
  assert.equal((await api(url+'/attachments/'+attach.id,other)).status,404);
  const file=await api(url+'/attachments/'+attach.id,token);
  assert.equal(file.status,200);
  assert.equal(await file.response.text(),'exact test attachment');
  assert.equal((await api(url,token,'PATCH',{starred:true})).status,200);
  const updatedTime=new Date(Date.now()+10000).toISOString();
  assert.equal((await api(url,token,'PATCH',{recipient:email.recipient,subject:'Updated fixture',scheduledAt:updatedTime})).status,200);
  const deleteId=(await schedule(body('remove',1,{startTime:new Date(Date.now()+120000).toISOString()}))).campaignId;
  const removed=await prisma.email.findFirstOrThrow({where:{campaignId:deleteId}});
  assert.equal((await api('/api/emails/'+removed.id,token,'DELETE',{status:'SCHEDULED'})).status,200);
  assert.equal((await api('/api/emails/'+removed.id,token)).status,404);
  assert.equal((await api('/api/emails?tab=scheduled',token)).status,200);
  await wait(async () => {
    const result=await api('/api/emails/search?q=Updated',token);
    return (await result.response.json()).total>0;
  },18000);
  console.log('PASS 16 concurrent idempotent requests created one campaign; ownership, attachment bytes, search, edit time, star, delete');
  await stop(app);
  await sleep(1200);
  execFileSync('docker', ['compose', '-f', resolve('../tests/assignment.compose.yml'), '-p', process.env.ASSIGNMENT_PROJECT || 'mail-dispatch-audit', 'restart', 'redis'], { stdio: 'inherit' });
  await wait(async () => (await emailQueue.getJob('email:'+email.id))?.isDelayed());
  app=start('src/index.ts','api-restarted');
  await wait(async () => { try { return (await api('/health')).status===200; } catch {} });
  console.log('PASS API and Redis restart retained the delayed job');
  const run1=start('src/worker.ts','worker1');
  const run2=start('src/worker.ts','worker2');
  await wait(async()=> (await prisma.email.findUnique({where:{id:email.id}})).status==='SENT');
  const mime=receipts.find(r=>r.to.includes('fixture0@'));
  assert.ok(mime.began >= Date.parse(updatedTime));
  assert.match(mime.mime,/filename=proof.txt/);
  assert.match(mime.mime,/ZXhhY3QgdGVzdCBhdHRhY2htZW50/);
  assert.match(mime.mime,/<strong>Hello Audit<\/strong>/);
  assert.equal((await api('/api/emails?tab=sent',token)).status,200);
  console.log('PASS job honored edited schedule; rich HTML and exact attachment reached SMTP');
  const retryCampaign=await schedule(body('retry',1));
  const toRetry=await prisma.email.findFirstOrThrow({where:{campaignId:retryCampaign.campaignId}});
  const t=Date.now(), due=t+3000;
  const bulk=await schedule(body('bulk',2000,{startTime:new Date(due).toISOString()}));
  const accepted=Date.now()-t;
  await wait(async()=>(await counts(bulk.campaignId)).SENT===2000);
  const bulkResults=receipts.filter(r=>r.to.includes('bulk'));
  assert.equal(bulkResults.length,2000);
  assert.equal(new Set(bulkResults.map(r=>r.to)).size,2000);
  assert.equal(new Set(bulkResults.map(r=>r.from)).size,8);
  assert.ok(bulkResults.every(r=>r.began>=due));
  console.log(JSON.stringify({test:'bulk',scheduled:2000,acceptedMs:accepted,completedMsAfterDue:Date.now()-due,smtpAccepted:bulkResults.length,duplicates:0,senders:8,workers:2,concurrencyEach:8}));
  const quotaSender=senders[0].id;
  const untilNextHour = 3600000 - (Date.now() % 3600000);
  if (untilNextHour < 10000) await sleep(untilNextHour + 500);
  const quotaStart = new Date(Date.now() + 1200).toISOString();
  const previousReservations = Number(await redisClient.get(`rl:${quotaSender}:${getHourWindow()}`));
  const quotas=await Promise.all(Array.from({length:3},(_,i)=>schedule(body('quota'+i,3,{senderId:quotaSender,startTime:quotaStart,hourlyLimit:previousReservations+3,delayBetweenMs:350}))));
  await wait(async()=>await prisma.email.count({where:{campaignId:{in:quotas.map(c=>c.campaignId)},status:'RATE_LIMITED'}})===6);
  const q=receipts.filter(r=>r.to.includes('quota')).sort((a,b)=>a.began-b.began);
  assert.equal(q.length,3);
  const gaps=q.slice(1).map((r,i)=>r.began-q[i].began);
  assert.ok(Math.min(...gaps)>=340, JSON.stringify(gaps));
  const limited=await prisma.email.findMany({where:{campaignId:{in:quotas.map(c=>c.campaignId)},status:'RATE_LIMITED'}});
  assert.ok(limited.every(e=>e.scheduledAt.getTime()>=Date.parse(quotaStart)-Date.parse(quotaStart)%3600000+3600000));
  console.log(JSON.stringify({test:'shared-quota',smtpAccepted:q.length,rateLimited:limited.length,observedSmtpGapsMs:gaps}));
  await wait(async()=> (await emailQueue.getJob('email:'+toRetry.id))?.isFailed());
  assert.equal((await counts(retryCampaign.campaignId)).FAILED,1);
  rejectRetry=false;
  const retryCalls=await Promise.all(Array.from({length:4},()=>api('/api/queue/retry/'+encodeURIComponent('email:'+toRetry.id),token,'POST')));
  assert.equal(retryCalls.filter(r=>r.status===200).length,1);
  await wait(async()=> (await counts(retryCampaign.campaignId)).SENT===1);
  assert.equal(receipts.filter(r=>r.to.includes('retry0@')).length,1);
  console.log('PASS SMTP failure reached FAILED after retries; one operator retry delivered exactly once');
  await stop(run1);
  await stop(run2);
  sinkLag=250;
  const recovery=await schedule(body('crash',160,{startTime:new Date(Date.now()+1800).toISOString()}));
  const pending=await prisma.email.findFirstOrThrow({where:{campaignId:recovery.campaignId}});
  await emailQueue.remove('email:'+pending.id);
  const crashing=start('src/worker.ts','crashing');
  await wait(async()=>receipts.filter(r=>r.to.includes('crash')).length>=16);
  await stop(crashing,'SIGKILL');
  const interrupted = await prisma.email.count({where:{campaignId:recovery.campaignId,status:"SENDING"}});
  assert.ok(interrupted > 0, "Crash must interrupt an in-flight delivery");
  sinkLag=0;
  const recovered=start('src/worker.ts','recovered');
  await wait(async()=> {
    const state=await counts(recovery.campaignId);
    return (state.SENT||0)+(state.FAILED||0)===160;
  });
  assert.ok((await counts(recovery.campaignId)).FAILED >= interrupted);
  const cap=receipts.filter(r=>r.to.includes('crash'));
  const duplicates=cap.length-new Set(cap.map(r=>r.to)).size;
  assert.equal(duplicates,0);
  assert.ok(cap.some(r=>r.to.includes(pending.recipient)));
  console.log(JSON.stringify({test:'worker-sigkill',scheduled:160,db:await counts(recovery.campaignId),smtpAccepted:cap.length,smtpDuplicates:duplicates,missingJobRestored:true}));
  await stop(recovered);
  if (process.env.ASSIGNMENT_UI_SMOKE === '1') {
    const http = require('node:http');
    const ui = http.createServer((req, res) => {
      if (req.url !== '/session') { res.writeHead(404).end(); return; }
      res.writeHead(302, { 'Set-Cookie': 'mail_dispatch_token='+token+'; Path=/; HttpOnly; SameSite=Lax', Location:'http://127.0.0.1:13000/dashboard' }).end();
    });
    ui.listen(14001,'127.0.0.1');
    console.log('UI ready at http://127.0.0.1:14001/session');
    await sleep(180000);
    ui.close();
  }
  await stop(app);
})().catch(e=>{ console.error(e); process.exitCode=1; }).finally(async () => {
  await Promise.all(children.map(c=>stop(c).catch(()=>{})));
  for (const socket of sockets) socket.destroy();
  smtp.close();
  await emailQueue.close();
  redisClient.disconnect();
  await prisma.$disconnect();
});
