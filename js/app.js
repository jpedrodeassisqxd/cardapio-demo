import { carregarProdutos } from './csv.js';
import { reais, dataCurta, apenasDigitos } from './formato.js';
import { datasDisponiveis, horariosDoDia } from './agenda.js';
import { gerarPix } from './pix.js';
import { montarMensagem, linkWhatsApp } from './whatsapp.js';

const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const ICONE_FECHAR = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const ICONE_VOLTAR = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let config, produtos = [], carrinho = [], chaveCarrinho;
let form = { entrega: 'retirada', pagamento: 'pix', agora: 'total' };
let ultimoPedido = null;

// ---------- inicio ----------

async function iniciar() {
  try {
    config = await (await fetch('config.json', { cache: 'no-cache' })).json();
  } catch {
    $('#estado').textContent = 'Não foi possível abrir o config.json. Abra a loja por um servidor (veja o README).';
    return;
  }
  aplicarLoja();
  chaveCarrinho = `comanda:${slug(config.nome)}`;
  try { carrinho = JSON.parse(localStorage.getItem(chaveCarrinho)) || []; } catch { carrinho = []; }

  try {
    ({ produtos } = await carregarProdutos(config.planilhaCsvUrl));
  } catch {
    $('#estado').textContent = 'O cardápio não carregou. Confira sua internet e recarregue a página.';
    return;
  }
  // tira do carrinho o que saiu do cardapio ou esgotou
  carrinho = carrinho.filter(i => produtos.some(p => p.id === i.id && p.nome === i.nome && p.disponivel));
  desenharCardapio();
  desenharComanda();
}

function aplicarLoja() {
  const raiz = document.documentElement.style;
  for (const [k, v] of Object.entries(config.cores || {})) raiz.setProperty(`--${k}`, v);
  if (config.cores?.marca) {
    raiz.setProperty('--sobre-marca', luminancia(config.cores.marca) > 0.45 ? '#1A1A1A' : '#FFFFFF');
    document.querySelector('meta[name=theme-color]').content = config.cores.marca;
  }
  document.title = `${config.nome} | Cardápio e encomendas`;
  $('#nome-loja').textContent = config.nome;
  $('#frase').textContent = config.frase || '';
  if (config.logo) { $('#logo').src = config.logo; $('#logo').alt = `Logo da ${config.nome}`; }
  if (config.aviso) { $('#aviso').textContent = config.aviso; $('#aviso').hidden = false; }
  $('#rodape').innerHTML =
    (config.endereco ? `<p>${esc(config.endereco)}</p>` : '') +
    `<p>Pedidos confirmados pelo WhatsApp da loja. Nenhum dado fica guardado neste site.</p>` +
    (config.demo ? `<p class="demo">Modo demonstração: loja fictícia e chave Pix de exemplo. Os pedidos chegam no WhatsApp do responsável pela demonstração.</p>` : '');
}

function luminancia(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
}

const fotoDe = p => p.foto || `img/${slug(p.categoria)}.svg`;
// fotos locais em img/fotos/ tem miniatura quadrada em img/fotos/mini/ para a lista
const miniDe = p => /^img\/fotos\/[^/]+$/.test(p.foto) ? p.foto.replace('img/fotos/', 'img/fotos/mini/') : fotoDe(p);

// imagens quebradas viram a logo da loja
document.addEventListener('error', e => {
  const img = e.target;
  if (img.tagName === 'IMG' && !img.dataset.reserva) { img.dataset.reserva = '1'; img.src = config?.logo || 'img/logo.svg'; }
}, true);

// ---------- cardapio ----------

function desenharCardapio(filtro = '') {
  const termo = slug(filtro).replace(/-/g, ' ');
  const visiveis = termo
    ? produtos.filter(p => slug(`${p.nome} ${p.descricao} ${p.categoria}`).replace(/-/g, ' ').includes(termo))
    : produtos;
  const categorias = [...new Set(produtos.map(p => p.categoria))];

  $('#categorias').innerHTML = categorias.map(c =>
    `<li><a href="#cat-${slug(c)}">${esc(c)}</a></li>`).join('');

  const secoes = categorias.map(c => {
    const itens = visiveis.filter(p => p.categoria === c)
      .sort((a, b) => (b.disponivel - a.disponivel) || (b.destaque - a.destaque));
    if (!itens.length) return '';
    const n = itens.filter(p => p.disponivel).length;
    return `<section class="secao" id="cat-${slug(c)}" aria-labelledby="t-${slug(c)}">
      <header class="secao-topo">
        <img class="secao-icone" src="img/${slug(c)}.svg" alt="" width="48" height="48">
        <h2 id="t-${slug(c)}">${esc(c)}</h2>
        <span class="secao-conta">${n} ${n === 1 ? 'opção' : 'opções'}</span>
      </header>
      <ul class="lista">${itens.map(cartao).join('')}</ul>
    </section>`;
  }).join('');

  $('#cardapio').innerHTML = secoes || `<div class="vazio">
    <p><strong>Nada encontrado para “${esc(filtro)}”.</strong></p>
    <p>Tente outro nome, como “panetone” ou “torta”, ou <button class="botao-texto" data-acao="limpar-busca">veja o cardápio inteiro</button>.</p>
  </div>`;
  observarCategorias();
}

function cartao(p) {
  const preco = p.variacoes.length > 1 ? `<small>a partir de</small> ${reais(p.preco)}` : reais(p.preco);
  return `<li><button class="produto" type="button" data-acao="produto" data-id="${p.id}" ${p.disponivel ? '' : 'aria-disabled="true"'}>
    <span>
      <h3 class="produto-nome">${esc(p.nome)}${p.destaque && p.disponivel ? '<span class="selo">Mais pedido</span>' : ''}</h3>
      <p class="produto-desc">${esc(p.descricao)}</p>
      <span class="produto-preco">${p.disponivel ? preco : 'Esgotado'}</span>
    </span>
    <img class="produto-foto" src="${esc(miniDe(p))}" alt="" loading="lazy" decoding="async" width="96" height="96">
  </button></li>`;
}

// Aba ativa: a ultima secao cujo topo ja passou da barra fixa.
// Uma aba clicada vale ate a pessoa rolar de novo (as ultimas secoes nao chegam ao topo).
let abaClicada = null, abaMarcada = null, quadroPendente = false;

function marcarAba(id) {
  if (id === abaMarcada) return;
  abaMarcada = id;
  let ativo = null;
  document.querySelectorAll('#categorias a').forEach(a => {
    const sim = a.hash === `#${id}`;
    a.setAttribute('aria-current', sim ? 'true' : 'false');
    if (sim) ativo = a;
  });
  // rola so a faixa de abas; scrollIntoView interromperia a rolagem da pagina
  if (ativo) {
    const faixa = ativo.closest('.categorias'), li = ativo.parentElement;
    faixa.scrollTo({ left: li.offsetLeft - (faixa.clientWidth - li.offsetWidth) / 2 });
  }
}

function atualizarAba() {
  quadroPendente = false;
  if (abaClicada) { marcarAba(abaClicada); return; }
  const secoes = document.querySelectorAll('.secao');
  if (!secoes.length) return;
  const limite = $('.barra').getBoundingClientRect().bottom + 40;
  let atual = secoes[0];
  for (const s of secoes) { if (s.getBoundingClientRect().top <= limite) atual = s; else break; }
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) atual = secoes[secoes.length - 1];
  marcarAba(atual.id);
}

function observarCategorias() { abaMarcada = null; atualizarAba(); }

addEventListener('scroll', () => {
  if (!quadroPendente) { quadroPendente = true; requestAnimationFrame(atualizarAba); }
}, { passive: true });
for (const ev of ['wheel', 'touchstart', 'keydown', 'mousedown']) {
  addEventListener(ev, e => { if (!e.target.closest?.('#categorias')) abaClicada = null; }, { passive: true });
}
$('#categorias').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (a) { abaClicada = a.hash.slice(1); marcarAba(abaClicada); }
});

$('#busca').addEventListener('input', e => desenharCardapio(e.target.value));

// ---------- folha (dialog) ----------

const folha = $('#folha');
function abrirFolha(html, manterRolagem = false) {
  const rolagem = folha.scrollTop;
  $('#folha-corpo').innerHTML = html;
  if (!folha.open) folha.showModal();
  folha.scrollTop = manterRolagem ? rolagem : 0;
  folha.querySelector('[autofocus]')?.focus();
}
function fecharFolha() { folha.close(); }
folha.addEventListener('click', e => { if (e.target === folha) fecharFolha(); });

function topo(titulo, voltar) {
  return `<div class="folha-topo">
    ${voltar ? `<button class="voltar" type="button" data-acao="${voltar}" aria-label="Voltar">${ICONE_VOLTAR}</button>` : ''}
    <h2 id="folha-titulo">${esc(titulo)}</h2>
    <button class="fechar" type="button" data-acao="fechar" aria-label="Fechar">${ICONE_FECHAR}</button>
  </div>`;
}

// ---------- produto ----------

function abrirProduto(id) {
  const p = produtos.find(x => x.id === id);
  if (!p || !p.disponivel) return;
  const vars = p.variacoes.length
    ? `<fieldset><legend>Escolha o tamanho</legend>${p.variacoes.map((v, i) => `
        <label class="opcao"><input type="radio" name="variacao" value="${i}" ${i === 0 ? 'checked' : ''}>
          <span>${esc(v.nome)}</span><b>${reais(v.preco)}</b></label>`).join('')}</fieldset>`
    : '';
  abrirFolha(`${topo(p.nome)}
    <form id="form-produto" data-id="${p.id}">
      <img class="folha-foto" src="${esc(fotoDe(p))}" alt="${esc(p.nome)}" width="560" height="420">
      ${p.credito ? `<p class="credito">Foto: ${esc(p.credito)}</p>` : ''}
      <p class="folha-desc">${esc(p.descricao)}</p>
      ${vars}
      <div class="campo">
        <label class="rotulo" for="obs">Observação <span style="font-weight:400;color:var(--suave)">(opcional)</span></label>
        <textarea id="obs" name="obs" maxlength="140" placeholder="Ex.: escrever “Feliz Natal, vó!” no cartão"></textarea>
      </div>
      <div class="acoes-fixas">
        <div class="qtd" role="group" aria-label="Quantidade">
          <button type="button" data-acao="menos" aria-label="Diminuir">−</button>
          <output id="qtd" aria-live="polite">1</output>
          <button type="button" data-acao="mais" aria-label="Aumentar">+</button>
        </div>
        <button class="botao" type="submit">Adicionar <span id="preco-add">${reais(p.variacoes[0]?.preco ?? p.preco)}</span></button>
      </div>
    </form>`);
  atualizarPrecoProduto();
}

function atualizarPrecoProduto() {
  const f = $('#form-produto');
  if (!f) return;
  const p = produtos.find(x => x.id === f.dataset.id);
  const i = f.variacao ? Number(new FormData(f).get('variacao')) : -1;
  const unit = i >= 0 ? p.variacoes[i].preco : p.preco;
  $('#preco-add').textContent = reais(unit * Number($('#qtd').value));
}

function adicionar(f) {
  const p = produtos.find(x => x.id === f.dataset.id);
  const i = f.variacao ? Number(new FormData(f).get('variacao')) : -1;
  const variacao = i >= 0 ? p.variacoes[i].nome : '';
  const preco = i >= 0 ? p.variacoes[i].preco : p.preco;
  const obs = f.obs.value.trim();
  const qtd = Number($('#qtd').value);
  const chave = `${p.id}|${variacao}|${obs}`;
  const existente = carrinho.find(x => x.chave === chave);
  if (existente) existente.qtd += qtd;
  else carrinho.push({ chave, id: p.id, nome: p.nome, variacao, preco, qtd, obs });
  salvar();
  fecharFolha();
  avisar(`${p.nome} na comanda`);
  const barra = $('#comanda-barra');
  barra.classList.remove('pulou'); void barra.offsetWidth; barra.classList.add('pulou');
}

// ---------- comanda ----------

function salvar() {
  try { localStorage.setItem(chaveCarrinho, JSON.stringify(carrinho)); } catch {}
  desenharComanda();
}

const subtotal = () => carrinho.reduce((s, i) => s + i.preco * i.qtd, 0);
const quantos = () => carrinho.reduce((s, i) => s + i.qtd, 0);

function comandaHTML(comTitulo = true) {
  if (!carrinho.length) return `<div class="comanda"><h2>Seu pedido</h2>
    <p class="comanda-vazia">Escolha um produto do cardápio para começar a encomenda.</p></div>`;
  return `<div class="comanda">
    ${comTitulo ? '<h2>Seu pedido</h2>' : ''}
    <p class="comanda-sub">${quantos()} ${quantos() === 1 ? 'item' : 'itens'}</p>
    <ul class="linhas">${carrinho.map((i, n) => `
      <li class="linha-item">
        <span class="linha-qtd">${i.qtd}×</span>
        <span class="linha-nome">${esc(i.nome)}
          ${i.variacao ? `<span class="linha-var">${esc(i.variacao)}</span>` : ''}
          ${i.obs ? `<span class="linha-obs">“${esc(i.obs)}”</span>` : ''}</span>
        <span class="linha-valor">${reais(i.preco * i.qtd)}</span>
        <span class="linha-acoes">
          <span class="qtd pequena" role="group" aria-label="Quantidade de ${esc(i.nome)}">
            <button type="button" data-acao="item-menos" data-n="${n}" aria-label="Tirar um">−</button>
            <output>${i.qtd}</output>
            <button type="button" data-acao="item-mais" data-n="${n}" aria-label="Pôr mais um">+</button>
          </span>
          <button class="botao-texto" type="button" data-acao="item-tirar" data-n="${n}">Remover</button>
        </span>
      </li>`).join('')}
    </ul>
    <dl class="contas"><div class="total" style="display:contents"><dt>Subtotal</dt><dd>${reais(subtotal())}</dd></div></dl>
  </div>`;
}

function desenharComanda() {
  const n = quantos();
  $('#comanda-barra').hidden = n === 0;
  $('#cb-itens').textContent = n;
  $('#cb-total').textContent = reais(subtotal());
  $('#comanda-barra').setAttribute('aria-label', `Ver pedido: ${n} ${n === 1 ? 'item' : 'itens'}, ${reais(subtotal())}`);
  $('#comanda-lateral').innerHTML = comandaHTML() +
    (n ? `<div class="acoes-fixas" style="position:static"><button class="botao" type="button" data-acao="finalizar">Finalizar encomenda</button></div>` : '');
  // se a comanda estiver aberta na folha, redesenha
  if (folha.open && $('#folha-corpo [data-tela="comanda"]')) abrirComanda(true);
}

function abrirComanda(manterRolagem = false) {
  if (!carrinho.length) { fecharFolha(); return; }
  abrirFolha(`<div data-tela="comanda">${topo('Seu pedido')}
    ${comandaHTML(false)}
    <div class="acoes-fixas">
      <button class="botao secundario" type="button" data-acao="fechar">Continuar comprando</button>
      <button class="botao" type="button" data-acao="finalizar">Finalizar</button>
    </div></div>`, manterRolagem);
}

// ---------- finalizacao ----------

function taxaEntrega() {
  if (form.entrega !== 'entrega') return 0;
  return config.entrega?.bairros?.find(b => b.nome === form.bairro)?.taxa || 0;
}
const total = () => subtotal() + taxaEntrega();
const modoSinal = () => config.sinal?.modo || 'desligado';
const pct = () => config.sinal?.percentual || 50;

function opcoesAgora() {
  const m = modoSinal();
  if (form.pagamento === 'pix') return m === 'desligado' ? ['total'] : m === 'obrigatorio' ? ['sinal', 'total'] : ['total', 'sinal'];
  return m === 'obrigatorio' ? ['sinal'] : m === 'opcional' ? ['nada', 'sinal'] : ['nada'];
}

function valorAgora() {
  if (form.agora === 'total') return total();
  if (form.agora === 'sinal') return Math.round(total() * pct()) / 100;
  return 0;
}

function abrirFinalizar(erros = {}, manterRolagem = false) {
  const datas = datasDisponiveis(config.agenda || {});
  if (!form.data || !datas.includes(form.data)) form.data = datas[0] || '';
  const horas = form.data ? horariosDoDia(config.agenda, form.data) : [];
  if (!horas.includes(form.horario)) form.horario = horas[0] || '';
  const ops = opcoesAgora();
  if (!ops.includes(form.agora)) form.agora = ops[0];
  const pag = config.pagamentos || ['pix'];
  if (!pag.includes(form.pagamento)) form.pagamento = pag[0];
  const entregaAtiva = config.entrega?.ativa && config.entrega.bairros?.length;
  if (!entregaAtiva) form.entrega = 'retirada';

  const erro = k => erros[k] ? `<p class="erro" id="e-${k}">${esc(erros[k])}</p>` : '';
  const inv = k => erros[k] ? `aria-invalid="true" aria-describedby="e-${k}"` : '';
  const radio = (nome, valor, titulo, extra = '') =>
    `<label class="opcao"><input type="radio" name="${nome}" value="${valor}" ${form[nome] === valor ? 'checked' : ''}><span>${titulo}${extra ? `<small>${extra}</small>` : ''}</span></label>`;
  const nomesPag = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' };
  const rotAgora = {
    total: ['Pagar tudo agora no Pix', reais(total())],
    sinal: [`Pagar sinal de ${pct()}% no Pix`, `${reais(Math.round(total() * pct()) / 100)} agora, o resto na ${form.entrega}`],
    nada: [`Pagar tudo na ${form.entrega}`, reais(total())],
  };

  abrirFolha(`${topo('Finalizar encomenda', 'comanda')}
  <form id="form-final" novalidate>
    ${!datas.length ? `<p class="aviso-demo">As encomendas estão encerradas no momento. Fale com a loja pelo WhatsApp.</p>` : ''}
    <div class="campo"><label class="rotulo" for="f-nome">Seu nome</label>
      <input id="f-nome" name="nome" autocomplete="name" value="${esc(form.nome)}" ${inv('nome')}>${erro('nome')}</div>
    <div class="campo"><label class="rotulo" for="f-tel">WhatsApp</label>
      <input id="f-tel" name="telefone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(11) 91234-5678" value="${esc(form.telefone)}" ${inv('telefone')}>${erro('telefone')}</div>

    <fieldset><legend>Como vai receber</legend>
      ${radio('entrega', 'retirada', 'Retirar na loja', esc(config.endereco || ''))}
      ${entregaAtiva ? radio('entrega', 'entrega', 'Receber em casa', 'Taxa conforme o bairro') : ''}
    </fieldset>
    ${form.entrega === 'entrega' ? `
      <div class="campo"><label class="rotulo" for="f-bairro">Bairro</label>
        <select id="f-bairro" name="bairro" ${inv('bairro')}>
          <option value="">Escolha o bairro</option>
          ${config.entrega.bairros.map(b => `<option value="${esc(b.nome)}" ${form.bairro === b.nome ? 'selected' : ''}>${esc(b.nome)} (${reais(b.taxa)})</option>`).join('')}
        </select>${erro('bairro')}
        <p class="dica">Seu bairro não está na lista? Fale com a loja pelo WhatsApp.</p></div>
      <div class="campo"><label class="rotulo" for="f-end">Endereço com número e complemento</label>
        <input id="f-end" name="endereco" autocomplete="street-address" value="${esc(form.endereco)}" ${inv('endereco')}>${erro('endereco')}</div>` : ''}

    <div class="duas">
      <div class="campo"><label class="rotulo" for="f-data">Dia</label>
        <select id="f-data" name="data" ${datas.length ? '' : 'disabled'}>
          ${datas.map(d => `<option value="${d}" ${form.data === d ? 'selected' : ''}>${dataCurta(d)}</option>`).join('')}
        </select></div>
      <div class="campo"><label class="rotulo" for="f-hora">Horário</label>
        <select id="f-hora" name="horario" ${horas.length ? '' : 'disabled'}>
          ${horas.map(h => `<option ${form.horario === h ? 'selected' : ''}>${h}</option>`).join('')}
        </select></div>
    </div>
    ${config.agenda?.antecedenciaHoras ? `<p class="dica">Pedidos com pelo menos ${config.agenda.antecedenciaHoras} horas de antecedência.</p>` : ''}

    <fieldset><legend>Forma de pagamento</legend>
      ${pag.map(p => radio('pagamento', p, nomesPag[p], p === 'pix' ? 'QR Code e copia e cola na próxima tela' : `Na ${form.entrega}`)).join('')}
    </fieldset>
    ${ops.length > 1 || ops[0] === 'sinal' ? `<fieldset><legend>Quanto pagar agora</legend>
      ${ops.map(o => radio('agora', o, rotAgora[o][0], rotAgora[o][1])).join('')}
    </fieldset>` : ''}

    <dl class="contas">
      <dt>Produtos</dt><dd>${reais(subtotal())}</dd>
      ${form.entrega === 'entrega' ? `<dt>Entrega${form.bairro ? ` (${esc(form.bairro)})` : ''}</dt><dd>${form.bairro ? reais(taxaEntrega()) : 'escolha o bairro'}</dd>` : ''}
      <div class="total" style="display:contents"><dt>Total</dt><dd>${reais(total())}</dd></div>
    </dl>

    <div class="acoes-fixas">
      <button class="botao" type="submit" ${datas.length ? '' : 'disabled'}>${valorAgora() > 0 ? 'Ver Pix e enviar pedido' : 'Enviar pedido no WhatsApp'}</button>
    </div>
  </form>`, manterRolagem);
  const primeiroErro = Object.keys(erros)[0];
  if (primeiroErro) folha.querySelector(`[name=${primeiroErro}]`)?.focus();
}

function lerForm() {
  const f = $('#form-final');
  if (!f) return;
  for (const [k, v] of new FormData(f)) form[k] = v;
}

function mascaraTelefone(v) {
  const d = apenasDigitos(v).slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function validar() {
  const e = {};
  if ((form.nome || '').trim().length < 2) e.nome = 'Escreva seu nome para a loja saber de quem é o pedido.';
  const tel = apenasDigitos(form.telefone);
  if (tel.length < 10 || tel.length > 11) e.telefone = 'Use o WhatsApp com DDD, por exemplo (11) 91234-5678.';
  if (form.entrega === 'entrega') {
    if (!form.bairro) e.bairro = 'Escolha o bairro para calcular a entrega.';
    if ((form.endereco || '').trim().length < 6) e.endereco = 'Escreva rua, número e complemento.';
  }
  return e;
}

function confirmar() {
  lerForm();
  const erros = validar();
  if (Object.keys(erros).length) { abrirFinalizar(erros); return; }

  const iniciais = config.nome.split(/\s+/).filter(w => w.length > 2).map(w => w[0]).join('').slice(0, 3).toUpperCase();
  const pedido = {
    id: `${iniciais}-${Date.now().toString(36).slice(-5).toUpperCase()}`,
    itens: carrinho.map(i => ({ ...i })),
    cliente: { nome: form.nome.trim(), telefone: form.telefone },
    entrega: { tipo: form.entrega, endereco: form.endereco?.trim(), bairro: form.bairro, taxa: taxaEntrega() },
    data: form.data, horario: form.horario,
    pagamento: form.pagamento,
    sinal: form.agora === 'sinal' ? valorAgora() : 0,
    subtotal: subtotal(), total: total(),
    agora: valorAgora(),
  };
  pedido.link = linkWhatsApp(config.whatsapp, montarMensagem(pedido, config));
  if (pedido.agora > 0) {
    pedido.pix = gerarPix({ chave: config.pix.chave, nome: config.pix.recebedor, cidade: config.pix.cidade, valor: pedido.agora, txid: pedido.id });
  }
  ultimoPedido = pedido;
  carrinho = [];
  salvar();
  window.open(pedido.link, '_blank', 'noopener');
  abrirPedidoEnviado();
}

function abrirPedidoEnviado() {
  const p = ultimoPedido;
  let qr = '';
  if (p.pix && window.qrcode) {
    const q = window.qrcode(0, 'M'); q.addData(p.pix); q.make();
    qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }
  abrirFolha(`${topo(p.pix ? 'Pague com Pix' : 'Pedido pronto')}
  <div class="pix">
    ${p.pix ? `
      <p>${p.sinal ? `Sinal de ${pct()}% do pedido ${esc(p.id)}` : `Pedido ${esc(p.id)}`}</p>
      <p class="pix-valor">${reais(p.agora)}</p>
      <div class="pix-qr" role="img" aria-label="QR Code do Pix">${qr}</div>
      <label class="visivel-leitor" for="pix-codigo">Pix copia e cola</label>
      <textarea class="pix-codigo" id="pix-codigo" rows="4" readonly>${esc(p.pix)}</textarea>
      <div class="acoes-fixas" style="position:static;margin-top:8px">
        <button class="botao" type="button" data-acao="copiar-pix" autofocus>Copiar código Pix</button>
      </div>
      <ol class="passos">
        <li>Abra o app do seu banco e pague com o QR Code ou o código copiado.</li>
        <li>Envie o pedido pelo WhatsApp e mande o comprovante na mesma conversa.</li>
        <li>A loja confirma a encomenda por lá.</li>
      </ol>` : `
      <p class="pix-valor">${reais(p.total)}</p>
      <p>Pedido ${esc(p.id)}, pagamento na ${p.entrega.tipo}.</p>
      <ol class="passos">
        <li>Envie o pedido pelo WhatsApp.</li>
        <li>A loja confirma a encomenda por lá.</li>
      </ol>`}
    ${config.demo ? `<p class="aviso-demo">Modo demonstração: a chave Pix é de exemplo. Não pague este código.</p>` : ''}
    <div class="acoes-fixas">
      <a class="botao whats" href="${esc(p.link)}" target="_blank" rel="noopener">Enviar pedido no WhatsApp</a>
    </div>
  </div>`);
}

async function copiarPix() {
  const t = $('#pix-codigo');
  try { await navigator.clipboard.writeText(t.value); }
  catch { t.select(); document.execCommand('copy'); }
  avisar('Código Pix copiado');
}

// ---------- avisos ----------

let tempoAviso;
function avisar(texto) {
  const a = $('#avisinho');
  a.textContent = texto; a.classList.add('visivel');
  clearTimeout(tempoAviso); tempoAviso = setTimeout(() => a.classList.remove('visivel'), 2200);
}

// ---------- eventos ----------

document.addEventListener('click', e => {
  const alvo = e.target.closest('[data-acao]');
  if (!alvo) return;
  const n = Number(alvo.dataset.n);
  switch (alvo.dataset.acao) {
    case 'produto': abrirProduto(alvo.dataset.id); break;
    case 'fechar': fecharFolha(); break;
    case 'mais': case 'menos': {
      const o = $('#qtd');
      o.value = Math.max(1, Math.min(50, Number(o.value) + (alvo.dataset.acao === 'mais' ? 1 : -1)));
      atualizarPrecoProduto(); break;
    }
    case 'item-mais': carrinho[n].qtd++; salvar(); break;
    case 'item-menos': if (--carrinho[n].qtd < 1) carrinho.splice(n, 1); salvar(); break;
    case 'item-tirar': carrinho.splice(n, 1); salvar(); break;
    case 'comanda': lerForm(); abrirComanda(); break;
    case 'finalizar': abrirFinalizar(); break;
    case 'copiar-pix': copiarPix(); break;
    case 'limpar-busca': $('#busca').value = ''; desenharCardapio(); break;
  }
});

$('#comanda-barra').addEventListener('click', () => abrirComanda());

folha.addEventListener('change', e => {
  if (e.target.form?.id === 'form-produto') { atualizarPrecoProduto(); return; }
  if (e.target.form?.id === 'form-final' && ['entrega', 'pagamento', 'agora', 'bairro', 'data'].includes(e.target.name)) {
    lerForm();
    if (e.target.name === 'data') form.horario = '';
    const foco = e.target.name;
    abrirFinalizar({}, true);
    const el = folha.querySelector(`[name=${foco}]${e.target.type === 'radio' ? `[value="${e.target.value}"]` : ''}`);
    el?.focus();
  }
});

folha.addEventListener('input', e => {
  if (e.target.name === 'telefone') e.target.value = mascaraTelefone(e.target.value);
});

folha.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'form-produto') adicionar(e.target);
  if (e.target.id === 'form-final') confirmar();
});

iniciar();
