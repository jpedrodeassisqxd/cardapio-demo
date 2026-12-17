// Gerador de BR Code Pix estatico (padrao EMV do Banco Central).
// Referencia: Manual de Padroes para Iniciacao do Pix, anexo "BR Code".

// CRC16-CCITT-FALSE: polinomio 0x1021, valor inicial 0xFFFF.
export function crc16(texto) {
  let crc = 0xffff;
  const bytes = new TextEncoder().encode(texto);
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function campo(id, valor) {
  const tamanho = new TextEncoder().encode(valor).length;
  if (tamanho > 99) throw new Error(`Campo ${id} passou de 99 caracteres`);
  return id + String(tamanho).padStart(2, '0') + valor;
}

// Tira acentos e caracteres fora do conjunto aceito pelos bancos.
export function limpar(texto, max) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .\-@_+/]/g, '')
    .trim()
    .slice(0, max);
}

export function gerarPix({ chave, nome, cidade, valor, txid, descricao }) {
  if (!chave) throw new Error('Chave Pix nao configurada');
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', chave.trim()) +
    (descricao ? campo('02', limpar(descricao, 40)) : '');
  const id = (String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25)) || '***';
  let payload =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    (valor > 0 ? campo('54', Number(valor).toFixed(2)) : '') +
    campo('58', 'BR') +
    campo('59', limpar(nome, 25) || 'RECEBEDOR') +
    campo('60', limpar(cidade, 15) || 'BRASIL') +
    campo('62', campo('05', id)) +
    '6304';
  return payload + crc16(payload);
}
