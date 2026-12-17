# Cardápio e encomendas

Link de cardápio e encomendas para colocar na bio do Instagram. O cliente escolhe os produtos, informa data, retirada ou entrega e forma de pagamento. A página mostra o Pix (QR Code e copia e cola) e abre o WhatsApp da loja com o pedido já escrito.

Feito só com HTML, CSS e JavaScript. Não tem servidor, banco de dados nem mensalidade: a hospedagem é grátis no GitHub Pages ou no Cloudflare Pages.

A pasta vem com a loja fictícia **Doce Natal Confeitaria**, em modo demonstração (chave Pix e WhatsApp de exemplo).

As fotos da demonstração (`img/fotos/`) são ilustrativas, do Wikimedia Commons, com licenças livres que exigem crédito. O crédito aparece abaixo da foto de cada produto, e a lista completa está em `img/fotos/CREDITOS.md`. Numa loja real, troque pelas fotos do próprio cliente.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | A página da loja |
| `config.json` | Tudo o que muda de uma loja para outra |
| `produtos.csv` | Produtos de reserva, usados se a planilha do Google não responder |
| `modelo-planilha.csv` | Modelo para importar no Google Sheets |
| `css/` | Visual e fontes (hospedadas junto, sem Google Fonts) |
| `js/` | Funcionamento: `pix.js`, `whatsapp.js`, `csv.js`, `agenda.js`, `app.js` |
| `img/` | Logo e ilustrações usadas quando o produto não tem foto |
| `testes/` | Testes do Pix, da mensagem do WhatsApp e da agenda |
| `capturas/` | Telas no celular (390 px) |
| `ferramentas/capturas.mjs` | Refaz as capturas |

## Testar no computador

A página precisa ser aberta por um endereço `http://`. Se você der dois cliques no `index.html`, o navegador bloqueia a leitura do `config.json`.

Na pasta do projeto, rode um destes comandos:

```
python -m http.server 8080
```
ou
```
npx serve -l 8080
```

Abra `http://localhost:8080`. Para ver como fica no celular, aperte F12 e ligue o modo de dispositivo (Ctrl+Shift+M).

Para testar no próprio celular, deixe celular e computador no mesmo Wi-Fi e abra `http://IP-DO-COMPUTADOR:8080`. O IP aparece com `ipconfig`.

### Testes automatizados

Precisa do Node 18 ou mais novo:

```
npm test
```

Os testes conferem:
- o CRC16 com o vetor padrão (`123456789` → `29B1`);
- o código Pix gerado, que tem de ser **idêntico ao exemplo do manual do Banco Central**;
- os campos de valor, nome, cidade e identificador do pedido;
- a mensagem completa do WhatsApp;
- o link `wa.me`;
- a leitura do CSV;
- as regras de data (antecedência, dias fechados, data limite).

### Refazer as capturas

Com a loja rodando em `localhost:8080`:

```
node ferramentas/capturas.mjs
```

O script usa o Edge ou o Chrome instalado. Para outro tamanho de tela, use `LARGURA=1280 ALTURA=860 node ferramentas/capturas.mjs`.

## Publicar de graça

### GitHub Pages
1. Crie uma conta em github.com e um repositório novo e público, por exemplo `doce-natal`.
2. No repositório, clique em **Add file → Upload files** e arraste **o conteúdo** da pasta (o `index.html` tem de ficar na raiz). Clique em **Commit changes**.
3. Vá em **Settings → Pages**. Em *Source*, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e clique em **Save**.
4. Em um ou dois minutos o link aparece no topo da página: `https://SEU-USUARIO.github.io/doce-natal/`.
5. Para atualizar, suba os arquivos de novo. O link continua o mesmo.

### Cloudflare Pages
1. Crie uma conta em dash.cloudflare.com.
2. Vá em **Workers & Pages → Create → Pages → Upload assets**.
3. Dê um nome ao projeto (ele vira o link `NOME.pages.dev`), arraste a pasta e clique em **Deploy site**.
4. Para atualizar, abra o projeto e clique em **Create new deployment** com a pasta nova.

Nos dois serviços dá para ligar um domínio próprio (ex.: `pedidos.docenatal.com.br`) em *Custom domains*.

As pastas `testes/`, `ferramentas/` e `capturas/` e o `package.json` podem ir junto ou ficar de fora; não fazem diferença na loja.

## Criar um cliente novo (uns 10 minutos)

1. Copie a pasta inteira e dê o nome da loja.
2. Troque `img/logo.svg` pela logo do cliente: PNG, JPG ou SVG, de preferência quadrada, 300×300 ou maior. Se mudar o nome do arquivo, ajuste `"logo"` no config.
3. Edite o `config.json`:

| Campo | O que colocar |
|---|---|
| `demo` | `false` em loja de verdade (tira os avisos de demonstração) |
| `nome`, `frase`, `endereco` | Textos da loja |
| `aviso` | Faixa de destaque no topo. Deixe `""` para esconder |
| `cores` | `marca` (botões e títulos), `destaque` (preços e faixa), `fundo`, `texto`, `detalhe` (foco e detalhes). Formato `#RRGGBB` |
| `whatsapp` | Número com país e DDD, só dígitos: `5511987654321` |
| `pix.chave` | Chave Pix da loja (CPF/CNPJ só números, e-mail, celular `+5511...` ou chave aleatória) |
| `pix.recebedor`, `pix.cidade` | Como aparece no banco (até 25 e 15 letras; os acentos são tirados sozinhos) |
| `planilhaCsvUrl` | Link CSV da planilha (veja abaixo). Vazio = usa o `produtos.csv` |
| `agenda.antecedenciaHoras` | Horas mínimas entre o pedido e a retirada/entrega |
| `agenda.intervaloMinutos` | De quanto em quanto tempo aparecem os horários (30 = 9:00, 9:30…) |
| `agenda.dataLimite` | Último dia de retirada/entrega, `AAAA-MM-DD`. Vazio = sem limite (mostra 45 dias) |
| `agenda.diasFechados` | Lista de datas `AAAA-MM-DD` sem atendimento |
| `agenda.horarios` | Para cada dia (`dom` a `sab`): `["09:00", "18:00"]` ou `null` se fechado |
| `entrega.ativa` | `false` se a loja só faz retirada |
| `entrega.bairros` | Lista de `{ "nome": "Moema", "taxa": 10 }` |
| `sinal.modo` | `"desligado"`, `"opcional"` (cliente escolhe) ou `"obrigatorio"` |
| `sinal.percentual` | Percentual do sinal, ex.: `50` |
| `pagamentos` | Quais aparecem: `["pix", "cartao", "dinheiro"]` |

4. Ligue a planilha do cliente (próxima seção).
5. Teste um pedido de ponta a ponta. Para conferir a chave, mude por um momento o preço de um produto para R$ 0,01 e pague o Pix.
6. Publique.

## A planilha de produtos (a loja edita sozinha)

### Montar a planilha
1. No Google Sheets, crie uma planilha nova e vá em **Arquivo → Importar → Fazer upload**. Envie o `modelo-planilha.csv` e escolha **Substituir planilha atual**.
2. Vá em **Arquivo → Compartilhar → Publicar na Web**. Escolha a aba de produtos e o formato **Valores separados por vírgula (.csv)**, depois clique em **Publicar**.
3. Copie o link gerado (termina em `output=csv`) e cole em `"planilhaCsvUrl"` no `config.json`.
4. Compartilhe a planilha, como editor, com o e-mail do dono da loja.

### Colunas

| Coluna | Exemplo | Observação |
|---|---|---|
| categoria | Panetones | As abas do topo seguem a ordem em que aparecem |
| nome | Panetone de pistache | |
| descricao | Massa amanteigada com… | Curta: até 2 linhas no celular |
| preco | 129,90 | Usado quando não há variações |
| variacoes | `1kg:129,90\|500g:72,90` | Tamanho ou sabor e preço, separados por `\|`. Vazio = sem variação |
| foto_url | https://… | Link direto da imagem. Vazio = ilustração da categoria |
| disponivel | sim / não | "não" mostra o produto como Esgotado |
| destaque | sim / não | Mostra o selo "Mais pedido" |

Pode criar uma coluna extra `foto_credito` para o crédito da foto (ex.: "Fulana / Unsplash").

### Dicas para o dono da loja
- Mudou um preço ou esgotou um produto? É só editar a planilha. O site atualiza sozinho em até 5 minutos, que é o tempo do Google.
- Para tirar um produto do site, apague a linha ou marque `disponivel` como "não".
- Fotos precisam de link direto de imagem (Imgur, Unsplash ou a pasta `img/` do site). Links de compartilhamento do Google Drive costumam não abrir.
- Não mude o nome das colunas da primeira linha.

Se a planilha estiver fora do ar ou com erro, a página usa o `produtos.csv` publicado junto. Atualize esse arquivo de vez em quando: no Sheets, **Arquivo → Fazer download → .csv**.

## Privacidade

A página não usa cookies, analytics nem serviços de terceiros, e as fontes vão hospedadas junto. Os dados do cliente não são enviados a lugar nenhum: o pedido só sai pelo WhatsApp, quando o próprio cliente envia. O navegador guarda apenas o carrinho, no `localStorage` do aparelho.

## Como funciona o Pix

O código é um BR Code **estático** gerado no navegador, no padrão EMV do Banco Central:
- chave, recebedor, cidade e valor;
- identificador do pedido no campo 62/05;
- CRC16-CCITT no final.

Ele não confirma o pagamento automaticamente; para isso seria preciso a API de um banco, com servidor. Por isso o cliente manda o comprovante pelo WhatsApp, e a loja confere no app do banco pelo valor e pelo código do pedido.
