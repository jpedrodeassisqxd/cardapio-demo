// Monta a mensagem do pedido e o link wa.me da loja.
import { reais, dataCurta, apenasDigitos } from './formato.js';

const PAGAMENTOS = { pix: 'Pix (valor total)', cartao: 'Cartão na retirada/entrega', dinheiro: 'Dinheiro na retirada/entrega' };
const RESTANTE = { pix: 'Pix', cartao: 'cartão', dinheiro: 'dinheiro' };

// pedido: { id, itens:[{nome, variacao, preco, qtd, obs}], cliente:{nome, telefone},
//   entrega:{tipo:'retirada'|'entrega', endereco, bairro, taxa}, data, horario,
//   pagamento, sinal (valor ou 0), subtotal, total }
export function montarMensagem(pedido, loja) {
  const l = [];
  l.push(`*Pedido ${pedido.id}* — ${loja.nome}`);
  l.push('');
  l.push('*Itens*');
  for (const it of pedido.itens) {
    const nome = it.variacao ? `${it.nome} (${it.variacao})` : it.nome;
    l.push(`${it.qtd}x ${nome} — ${reais(it.preco * it.qtd)}`);
    if (it.obs) l.push(`   Obs.: ${it.obs}`);
  }
  l.push('');
  l.push(`Subtotal: ${reais(pedido.subtotal)}`);
  if (pedido.entrega.tipo === 'entrega') l.push(`Entrega (${pedido.entrega.bairro}): ${reais(pedido.entrega.taxa)}`);
  l.push(`*Total: ${reais(pedido.total)}*`);
  if (pedido.sinal > 0) {
    l.push(`Sinal via Pix: ${reais(pedido.sinal)}`);
    l.push(`Restante na ${pedido.entrega.tipo === 'entrega' ? 'entrega' : 'retirada'}: ${reais(pedido.total - pedido.sinal)}`);
  }
  l.push('');
  l.push(pedido.entrega.tipo === 'entrega' ? '*Entrega*' : '*Retirada na loja*');
  l.push(`${dataCurta(pedido.data)}, ${pedido.horario}`);
  if (pedido.entrega.tipo === 'entrega') l.push(`${pedido.entrega.endereco} — ${pedido.entrega.bairro}`);
  l.push('');
  if (pedido.sinal > 0) {
    l.push(`*Pagamento:* sinal no Pix agora; restante em ${RESTANTE[pedido.pagamento]} na ${pedido.entrega.tipo}`);
  } else {
    l.push(`*Pagamento:* ${PAGAMENTOS[pedido.pagamento]}`);
  }
  if (pedido.pagamento === 'pix' || pedido.sinal > 0) l.push('Vou enviar o comprovante do Pix aqui.');
  l.push('');
  l.push(`*Cliente:* ${pedido.cliente.nome}`);
  l.push(`*Telefone:* ${pedido.cliente.telefone}`);
  return l.join('\n');
}

export function linkWhatsApp(numero, mensagem) {
  return `https://wa.me/${apenasDigitos(numero)}?text=${encodeURIComponent(mensagem)}`;
}
