// Tira as capturas de tela no tamanho de celular usando o Edge/Chrome sem janela.
// Uso: node ferramentas/capturas.mjs  (com a loja servida em http://localhost:8080)
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL_LOJA = process.env.LOJA || 'http://localhost:8080/';
const NAVEGADORES = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const exe = process.env.NAVEGADOR || NAVEGADORES.find(existsSync);
const largura = Number(process.env.LARGURA || 390), altura = Number(process.env.ALTURA || 844);
const saida = process.env.SAIDA || 'capturas';
mkdirSync(saida, { recursive: true });

const porta = 9333;
const nav = spawn(exe, ['--headless=new', `--remote-debugging-port=${porta}`, `--user-data-dir=${join(tmpdir(), 'capturas-loja')}`, '--no-first-run', '--hide-scrollbars', 'about:blank']);
const espera = ms => new Promise(r => setTimeout(r, ms));

let alvo;
for (let i = 0; i < 40 && !alvo; i++) {
  await espera(250);
  try { alvo = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(t => t.type === 'page'); } catch {}
}
const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let seq = 0; const pend = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const cdp = (method, params = {}) => new Promise(r => { const id = ++seq; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async expr => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;

async function foto(nome) {
  await espera(500);
  const r = await cdp('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(saida, `${nome}.png`), Buffer.from(r.result.data, 'base64'));
  console.log('ok', nome);
}

await cdp('Emulation.setDeviceMetricsOverride', { width: largura, height: altura, deviceScaleFactor: 2, mobile: largura < 700 });
await cdp('Emulation.setTouchEmulationEnabled', { enabled: largura < 700 });
await cdp('Page.navigate', { url: URL_LOJA });
await espera(1500);
await js(`localStorage.clear(); location.reload()`);
await espera(1500);
await foto('1-loja');

await js(`document.querySelector('[data-id="p1"]').click()`);
await foto('2-produto');
await js(`document.querySelector('#obs').value = 'Cartão: Feliz Natal, vó!'; document.querySelector('[data-acao=mais]').click(); document.querySelector('#form-produto button[type=submit]').click()`);
await espera(300);
await js(`document.querySelector('[data-id="p6"]').click()`); await espera(300);
await js(`document.querySelector('#form-produto button[type=submit]').click()`); await espera(2500);
await foto('3-loja-com-pedido');

await js(`window.open = () => null; document.querySelector('#comanda-barra').click()`);
await foto('4-comanda');
await js(`document.querySelector('[data-acao=finalizar]').click()`);
await js(`(() => { const f = document.querySelector('#form-final');
  f.nome.value = 'Marina Souza'; f.telefone.value = '(11) 98765-4321';
  const e = f.querySelector('[name=entrega][value=entrega]'); e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await espera(200);
await js(`(() => { const f = document.querySelector('#form-final'); f.bairro.value = 'Moema'; f.bairro.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await espera(200);
await js(`(() => { const f = document.querySelector('#form-final'); f.endereco.value = 'Rua Azul, 45, ap 12';
  const s = f.querySelector('[name=agora][value=sinal]'); s.checked = true; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await espera(200);
await js(`document.querySelector('#folha').scrollTop = 0`);
await foto('5-finalizacao');
await js(`document.querySelector('#folha').scrollTop = 99999`);
await foto('6-finalizacao-fim');
await js(`document.querySelector('#form-final button[type=submit]').click()`);
await foto('7-pix');
console.log(await js(`document.querySelector('#pix-codigo')?.value`));

ws.close(); nav.kill();
