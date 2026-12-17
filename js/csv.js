// Le a planilha de produtos (CSV publicado do Google Sheets ou o produtos.csv local).
import { lerPreco } from './formato.js';

// Parser CSV com suporte a aspas, virgulas e quebras de linha dentro de campos.
export function lerCsv(texto) {
  const linhas = [];
  let linha = [], campo = '', aspas = false;
  texto = texto.replace(/^﻿/, '');
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = '';
    } else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter(l => l.some(v => v.trim()));
}

const sim = v => /^(s|sim|x|1|true|yes)$/i.test(String(v || '').trim().normalize('NFD').replace(/[̀-ͯ]/g, ''));

function chave(t) {
  return t.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '_');
}

// "1kg:89,90|500g:49,90" -> [{nome:'1kg', preco:89.9}, ...]
export function lerVariacoes(texto) {
  return String(texto || '').split('|').map(p => p.trim()).filter(Boolean).map(p => {
    const i = p.lastIndexOf(':');
    return i < 0 ? { nome: p, preco: null } : { nome: p.slice(0, i).trim(), preco: lerPreco(p.slice(i + 1)) };
  });
}

export function lerProdutos(texto) {
  const [cab, ...linhas] = lerCsv(texto);
  if (!cab) return [];
  const col = cab.map(chave);
  return linhas.map((l, i) => {
    const r = Object.fromEntries(col.map((c, j) => [c, (l[j] || '').trim()]));
    const preco = lerPreco(r.preco);
    const variacoes = lerVariacoes(r.variacoes).map(v => ({ ...v, preco: v.preco ?? preco }));
    return {
      id: `p${i}`,
      categoria: r.categoria || 'Outros',
      nome: r.nome,
      descricao: r.descricao || '',
      preco: variacoes.length ? Math.min(...variacoes.map(v => v.preco)) : preco,
      variacoes,
      foto: r.foto_url || '',
      credito: r.foto_credito || '',
      disponivel: r.disponivel === '' ? true : sim(r.disponivel),
      destaque: sim(r.destaque),
    };
  }).filter(p => p.nome);
}

export async function carregarProdutos(urlPlanilha, reserva = 'produtos.csv') {
  if (urlPlanilha) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6000);
      const r = await fetch(urlPlanilha, { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(t);
      if (!r.ok) throw new Error(r.status);
      const lista = lerProdutos(await r.text());
      if (lista.length) return { produtos: lista, origem: 'planilha' };
    } catch (e) {
      console.warn('Planilha indisponivel, usando produtos.csv', e);
    }
  }
  const r = await fetch(reserva, { cache: 'no-cache' });
  return { produtos: lerProdutos(await r.text()), origem: 'reserva' };
}
