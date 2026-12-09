  if(result.wa){result.wa=result.wa.replace(/\D/g,'');if(!/^55\d{10,11}$/.test(result.wa))throw new Error('WhatsApp: use 55 + DDD + número.');}
  result.featured=data.featured===true;
 }
 if(result.validUntil&&!/^\d{4}-\d{2}-\d{2}$/.test(result.validUntil))throw new Error('Data inválida.');
 result.active=data.active!==false;return result;
}
export default {async fetch(request,env){
 const url=new URL(request.url),path=url.pathname;
 try{
 if(path==='/admin'||path==='/admin/')return new Response(ADMIN_HTML,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src https:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});
 if(!path.startsWith('/api/'))return await env.ASSETS.fetch(request);
 if(!env.DB)return json({error:'Vinculação DB não configurada.'},503);
 if(path==='/api/guide'&&request.method==='GET'){
  const {results}=await env.DB.prepare('SELECT id, kind, document FROM vp_guide_records ORDER BY updated_at DESC, id').all();
  const data=Object.fromEntries(kinds.map(k=>[k,[]]));const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  for(const row of results){const doc=JSON.parse(row.document);if(doc.active===false||doc.validUntil&&doc.validUntil<today)continue;data[row.kind]?.push({...doc,id:row.id});}return json(data);
 }
 if(!path.startsWith('/api/admin/'))return json({error:'Rota não encontrada.'},404);
 if(!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<16)return json({error:'Configure o segredo ADMIN_PASSWORD com pelo menos 16 caracteres.'},503);
 if(!['GET','POST','PUT','DELETE'].includes(request.method))return json({error:'Método não permitido.'},405);
 if(request.method!=='GET'&&(request.headers.get('Origin')!==url.origin||request.headers.get('X-VP-Admin')!=='1'))return json({error:'Origem não autorizada.'},403);
 if(path==='/api/admin/login'&&request.method==='POST'){
  const ip=request.headers.get('CF-Connecting-IP')||'local';const ipHash=await sign(ip,env.ADMIN_PASSWORD);const now=Date.now();
  await env.DB.prepare('DELETE FROM vp_admin_attempts WHERE started_at < ?').bind(now-900000).run();
  await env.DB.prepare('INSERT INTO vp_admin_attempts(ip_hash,started_at,attempts) VALUES(?,?,1) ON CONFLICT(ip_hash) DO UPDATE SET attempts=attempts+1').bind(ipHash,now).run();
  const rate=await env.DB.prepare('SELECT attempts FROM vp_admin_attempts WHERE ip_hash=?').bind(ipHash).first();
  if(rate.attempts>10)return json({error:'Muitas tentativas. Aguarde 15 minutos.'},429);
  const data=await body(request);
  if(typeof data.password!=='string'||!await equal(data.password,env.ADMIN_PASSWORD,env.ADMIN_PASSWORD))return json({error:'Senha incorreta.'},401);
  const expires=now+8*3600000,nonce=crypto.randomUUID().replaceAll('-',''),payload=`${expires}.${nonce}`;
  return json({ok:true},200,{'Set-Cookie':`__Host-vp_admin=${payload}.${await sign(payload,env.ADMIN_PASSWORD)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800`});
 }
 if(!await authenticated(request,env))return json({error:'Entre no painel para continuar.'},401);
 if(path==='/api/admin/logout'&&request.method==='POST')return json({ok:true},200,{'Set-Cookie':'__Host-vp_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'});
 if(path==='/api/admin/records'&&request.method==='GET'){
  const {results}=await env.DB.prepare('SELECT id, kind, document FROM vp_guide_records ORDER BY updated_at DESC, id').all();return json(results.map(r=>({...JSON.parse(r.document),id:r.id,kind:r.kind})));
 }
 const match=path.match(/^\/api\/admin\/records\/(companies|offers|coupons|infos)(?:\/([a-f0-9-]{36}))?$/);
 if(!match)return json({error:'Rota não encontrada.'},404);
 const [,kind,id]=match;
 if(!id&&request.method==='POST'){let data;try{data=clean(kind,await body(request))}catch(e){return json({error:e.message},400)}const newId=crypto.randomUUID();await env.DB.prepare('INSERT INTO vp_guide_records(id,kind,document,updated_at) VALUES(?,?,?,?)').bind(newId,kind,JSON.stringify(data),Date.now()).run();return json({id:newId,...data},201)}
 if(id&&['PUT','DELETE'].includes(request.method)){
  const exists=await env.DB.prepare('SELECT id FROM vp_guide_records WHERE id=? AND kind=?').bind(id,kind).first();if(!exists)return json({error:'Cadastro não encontrado.'},404);
  if(request.method==='DELETE'){await env.DB.prepare('DELETE FROM vp_guide_records WHERE id=? AND kind=?').bind(id,kind).run();return json({ok:true})}
  let data;try{data=clean(kind,await body(request))}catch(e){return json({error:e.message},400)}await env.DB.prepare('UPDATE vp_guide_records SET document=?,updated_at=? WHERE id=? AND kind=?').bind(JSON.stringify(data),Date.now(),id,kind).run();return json({id,...data});
 }
 return json({error:'Método não permitido.'},405);
 }catch(error){console.error('VP Compras:',error.message);return json({error:'Não foi possível concluir. Confira se as tabelas do guia foram criadas e tente novamente.'},500)}
}};


        
