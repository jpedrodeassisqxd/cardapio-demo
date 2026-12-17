import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc16, gerarPix } from '../js/pix.js';

// Exemplo do Manual de Padroes para Iniciacao do Pix (Banco Central), BR Code estatico sem valor.
const EXEMPLO_BCB = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';

test('CRC16-CCITT-FALSE confere com o vetor padrao "123456789" = 29B1', () => {
  assert.equal(crc16('123456789'), '29B1');
});

test('CRC do exemplo do Banco Central confere', () => {
  assert.equal(crc16(EXEMPLO_BCB.slice(0, -4)), EXEMPLO_BCB.slice(-4));
});

test('gera exatamente o payload de exemplo do Banco Central', () => {
  const p = gerarPix({ chave: '123e4567-e12b-12d1-a456-426655440000', nome: 'Fulano de Tal', cidade: 'BRASILIA' });
  assert.equal(p, EXEMPLO_BCB);
});

// Le o TLV e devolve {id: valor}
function campos(payload) {
  const r = {};
  for (let i = 0; i < payload.length;) {
    const id = payload.slice(i, i + 2), n = Number(payload.slice(i + 2, i + 4));
    r[id] = payload.slice(i + 4, i + 4 + n); i += 4 + n;
  }
  return r;
}

test('valor, nome sem acento, cidade e identificador do pedido', () => {
  const p = gerarPix({ chave: 'loja@exemplo.com', nome: 'Doce Natal Confeitaria Ltda Extra', cidade: 'São José dos Campos', valor: 1234.5, txid: 'DNC-ABC12' });
  const c = campos(p);
  assert.equal(c['54'], '1234.50');
  assert.equal(c['59'], 'Doce Natal Confeitaria Lt'); // 25 caracteres
  assert.equal(c['60'], 'Sao Jose dos Ca');           // 15 caracteres
  assert.equal(c['62'], '0508DNCABC12');
  assert.equal(c['58'], 'BR');
  assert.equal(c['53'], '986');
  assert.equal(campos(c['26'])['01'], 'loja@exemplo.com');
  assert.equal(c['63'], crc16(p.slice(0, -4)));
});

test('sem chave da erro claro', () => {
  assert.throws(() => gerarPix({ nome: 'X', cidade: 'Y', valor: 1 }), /Chave Pix/);
});
