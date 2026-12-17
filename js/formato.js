// Formatos brasileiros usados em toda a loja.

export function reais(valor) {
  const n = Math.round((Number(valor) || 0) * 100) / 100;
  const [inteiro, centavos] = Math.abs(n).toFixed(2).split('.');
  const milhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '-' : ''}R$ ${milhar},${centavos}`;
}

// Aceita "89,90", "1.234,56", "89.90" e "R$ 89,90".
export function lerPreco(texto) {
  let t = String(texto ?? '').replace(/[R$\s]/g, '');
  if (!t) return 0;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
}

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

// "2026-12-23" -> "quarta, 23/12"
export function dataCurta(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return `${DIAS[dt.getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

export function apenasDigitos(texto) {
  return String(texto || '').replace(/\D/g, '');
}
