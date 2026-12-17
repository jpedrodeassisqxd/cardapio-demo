import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarMensagem, linkWhatsApp } from '../js/whatsapp.js';
import { reais, lerPreco } from '../js/formato.js';
import { lerProdutos } from '../js/csv.js';
import { readFileSync } from 'node:fs';

const loja = { nome: 'Doce Natal Confeitaria' };
const base = {
  id: 'DNC-K2Q7A',
  itens: [
    { nome: 'Panetone de pistache', variacao: '1kg', preco: 129.9, qtd: 2, obs: 'Embrulhar para presente' },
    { nome: 'Torta de nozes', variacao: '', preco: 128, qtd: 1, obs: '' },
  ],
  cliente: { nome: 'Marina Souza', telefone: '(11) 98765-4321' },
  entrega: { tipo: 'entrega', endereco: 'Rua Azul, 45, ap 12', bairro: 'Moema', taxa: 10 },
  data: '2026-12-23', horario: '10:30',
  pagamento: 'pix', sinal: 0, subtotal: 387.8, total: 397.8,
};

test('formato de reais', () => {
  assert.equal(reais(1234.56), 'R$ 1.234,56');
  assert.equal(reais(0), 'R$ 0,00');
  assert.equal(reais(1000000), 'R$ 1.000.000,00');
  assert.equal(lerPreco('1.234,56'), 1234.56);
  assert.equal(lerPreco('R$ 89,90'), 89.9);
});

test('mensagem completa de entrega com Pix total', () => {
  assert.equal(montarMensagem(base, loja), [
    '*Pedido DNC-K2Q7A* — Doce Natal Confeitaria',
    '',
    '*Itens*',
    '2x Panetone de pistache (1kg) — R$ 259,80',
    '   Obs.: Embrulhar para presente',
    '1x Torta de nozes — R$ 128,00',
    '',
    'Subtotal: R$ 387,80',
    'Entrega (Moema): R$ 10,00',
    '*Total: R$ 397,80*',
    '',
    '*Entrega*',
    'quarta, 23/12, 10:30',
    'Rua Azul, 45, ap 12 — Moema',
    '',
    '*Pagamento:* Pix (valor total)',
    'Vou enviar o comprovante do Pix aqui.',
    '',
    '*Cliente:* Marina Souza',
    '*Telefone:* (11) 98765-4321',
  ].join('\n'));
});

test('retirada com sinal e restante em dinheiro', () => {
  const m = montarMensagem({ ...base, entrega: { tipo: 'retirada', taxa: 0 }, total: 387.8, sinal: 193.9, pagamento: 'dinheiro' }, loja);
  assert.match(m, /\*Retirada na loja\*/);
  assert.doesNotMatch(m, /Entrega \(/);
  assert.match(m, /Sinal via Pix: R\$ 193,90/);
  assert.match(m, /Restante na retirada: R\$ 193,90/);
  assert.match(m, /sinal no Pix agora; restante em dinheiro na retirada/);
});

test('cartao sem sinal nao pede comprovante', () => {
  const m = montarMensagem({ ...base, pagamento: 'cartao' }, loja);
  assert.match(m, /Cartão na retirada\/entrega/);
  assert.doesNotMatch(m, /comprovante/);
});

test('link wa.me codifica a mensagem e limpa o numero', () => {
  const l = linkWhatsApp('+55 (11) 90000-0000', 'Olá & até já\n*1x*');
  assert.equal(l, 'https://wa.me/5511900000000?text=Ol%C3%A1%20%26%20at%C3%A9%20j%C3%A1%0A*1x*');
});

test('produtos.csv de exemplo e lido inteiro', () => {
  const ps = lerProdutos(readFileSync(new URL('../produtos.csv', import.meta.url), 'utf8'));
  assert.equal(ps.length, 16);
  const p = ps.find(x => x.nome === 'Panetone de pistache');
  assert.deepEqual(p.variacoes, [{ nome: '1kg', preco: 129.9 }, { nome: '500g', preco: 72.9 }]);
  assert.equal(p.preco, 72.9);
  assert.equal(ps.find(x => x.nome.startsWith('Cheesecake')).disponivel, false);
  assert.equal(ps.find(x => x.nome === 'Tronco de Natal').destaque, true);
});
