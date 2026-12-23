const $=id=>document.getElementById(id);
let sessao,pend=0,rodada=0,esp=null;
try{const u=localStorage.getItem('n8n_url');if(u)$('url').value=u}catch{}
$('url').addEventListener('change',()=>{try{localStorage.setItem('n8n_url',$('url').value.trim())}catch{}});
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function põe(e){$('log').append(e);$('log').scrollTop=$('log').scrollHeight;return e}
function lista(id,o){const d=$(id);d.replaceChildren();for(const[k,v]of Object.entries(o)){if(v===''||v==null)continue;d.append(el('dt','',k),el('dd','',String(v)))}}
function aguarda(v){pend=Math.max(0,pend+v);if(esp)esp.remove();esp=pend?põe(el('div','av','Aguardando o bot...')):null}
function nova(){
  rodada++;sessao=Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>b.toString(16).padStart(2,'0')).join('');
  $('log').replaceChildren();põe(el('div','av','Mande "oi" para começar.'));
  lista('con',{Status:'Aguardando a primeira mensagem'});lista('est',{Etapa:'Não iniciado'});$('plan').hidden=true;$('raw').textContent='Nenhuma ainda';pend=0;esp=null;$('txt').focus();
}
function erroHttp(s,corpo){
  if(s===404)return 'O n8n não encontrou este webhook (404). Confira se o workflow está publicado e se a URL é a Production URL.';
  if(s===401||s===403)return 'O n8n recusou o acesso ('+s+'). Veja se o nó Webhook está com autenticação ligada.';
  return 'O fluxo deu erro no n8n ('+s+'). Abra Executions e veja o nó em vermelho.'+(corpo?'\nResposta: '+corpo.slice(0,200):'');
}
async function enviar(texto,payload){
  if(!texto)return;
  let url;try{url=new URL($('url').value.trim());if(!/^https?:$/.test(url.protocol))throw 0}catch{põe(el('div','m er','Cole uma URL de webhook válida no topo da página.'));$('url').focus();return}
  document.querySelectorAll('.ops').forEach(o=>o.remove());
  põe(el('div','m eu',texto));aguarda(1);
  const minha=rodada,t0=performance.now();
  let status='';
  try{
    // formulário simples: evita a checagem CORS prévia do navegador
    const r=await fetch(url,{method:'POST',body:new URLSearchParams({sessionId:sessao,texto,payload:payload||''}),signal:AbortSignal.timeout(90000)});
    const corpo=await r.text();if(minha!==rodada)return;
    status=r.status;let d=null;try{d=JSON.parse(corpo)}catch{}
    $('raw').textContent=d?JSON.stringify(d,null,2):(corpo||'(vazia)');
    if(!r.ok)throw Error(erroHttp(r.status,d?d.message:corpo));
    if(Array.isArray(d))d=d[0];
    if(!d||!Array.isArray(d.mensagens))throw Error('O webhook respondeu, mas não no formato esperado. Confira se a URL é a do workflow "TESTE por interface web".');
    if(d.agrupada)return;
    if(d.silencio)põe(el('div','av','O bot ficaria em silêncio: '+d.motivo+'. Clique em "Nova conversa" para recomeçar.'));
    for(const m of d.mensagens)mostra(m);
    if(d.estado){const e=d.estado;lista('est',{Status:e.status,Fluxo:e.fluxo,Etapa:e.etapa,Tentativas:e.tentativas,...e.respostas})}
    if(d.linhaPlanilha){lista('lin',d.linhaPlanilha);$('plan').hidden=false}
    lista('con',{Status:'Conectado',HTTP:status,Tempo:((performance.now()-t0)/1000).toFixed(1).replace('.',',')+' s','Mensagens juntas':d.quantidade,'Texto lido':d.textoLido});
  }catch(e){
    if(minha!==rodada)return;
    const msg=e.name==='TimeoutError'?'O n8n não respondeu em 90 segundos. Veja a execução em Executions.':e instanceof TypeError?'Não consegui acessar o webhook. Confira a URL, a internet e se o workflow está publicado.':e.message;
    põe(el('div','m er',msg));lista('con',{Status:'Falhou',HTTP:status});
  }finally{if(minha===rodada){aguarda(-1);$('txt').focus()}}
}
function mostra(m){
  const p=m.attachment&&m.attachment.payload,b=el('div','m bot',m.text||(p&&p.text)||'');
  for(const x of (p&&p.buttons)||[]){if(!/^https:\/\//.test(x.url))continue;const a=el('a','',x.title);a.href=x.url;a.target='_blank';a.rel='noopener noreferrer';b.append(a)}
  põe(b);
  if(m.quick_replies){const o=el('div','ops');for(const q of m.quick_replies){const k=el('button','b',q.title);k.type='button';k.onclick=()=>enviar(q.title,q.payload);o.append(k)}põe(o)}
}
$('f').addEventListener('submit',e=>{e.preventDefault();const t=$('txt').value.trim();if(!t)return;$('txt').value='';enviar(t)});
$('nova').addEventListener('click',nova);
nova();
