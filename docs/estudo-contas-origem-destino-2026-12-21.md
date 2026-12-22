# Estudo: origem e destino das contas públicas

Data: 21/12/2026. Consultas ao Siconfi feitas neste dia, sem chave. Objetivo: acrescentar ao app de onde vem o dinheiro público e para onde ele vai, inclusive a evolução da dívida, usando só o número oficial, com fonte e período.

## 1. Resumo

O balanço que o app já consulta (RREO Anexo 01) traz, no mesmo arquivo, a receita pela origem e a despesa paga pelo destino. A dívida do ente está no RGF Anexo 02, relatório do Executivo, com o saldo do fim do ano anterior e o saldo de cada quadrimestre. Emendas já guardam o autor (origem) e o município ou favorecido (destino).

A primeira entrega lê essas linhas ao vivo, na aba Contas da web e do Expo. Não cria base nova e não classifica gestão.

## 2. O que já existia

| Tela | Fonte | O que mostrava |
|---|---|---|
| Contas do ente | Siconfi, RREO Anexo 01 | Totais: receita prevista e arrecadada; despesa autorizada, empenhada, liquidada e paga |
| Contas do órgão | Siconfi, RGF Anexo 01 | Gasto com pessoal |
| Gastos por Poder | RGF e DCA | Pessoal por Poder e despesa por função |
| Orçamento do órgão | SIOP e MSC | Autorizado e execução |
| Emendas | CGU | Autor, municípios e favorecidos |

Faltava a pergunta de origem e destino dentro do próprio balanço, e o estoque da dívida.

## 3. Origem da receita

Coluna usada: `Até o Bimestre (c)`, a mesma da receita arrecadada já exibida.

Grupos lidos, quando o relatório traz a linha: impostos, taxas e contribuições de melhoria; contribuições; receita patrimonial; agropecuária; industrial; serviços; transferências correntes; outras receitas correntes; operações de crédito; refinanciamento da dívida (União); alienação de bens; transferências de capital; outras receitas de capital; receita entre órgãos do próprio ente.

Linhas de detalhe, marcadas na tela como “Das quais”, já estão dentro do grupo de cima: transferências correntes da União; transferências correntes dos estados e do DF; transferências de capital da União; transferências de capital dos estados e do DF. Não se somam de novo.

Conferência em 21/12/2026:

- São Paulo, 5º bimestre de 2026, receita arrecadada R$ 329,7 bi. Impostos, taxas e contribuições de melhoria: R$ 237,9 bi. Transferências correntes: R$ 39,9 bi, das quais R$ 14,3 bi da União. Operações de crédito: R$ 5,3 bi. Receita entre órgãos do próprio estado: R$ 10,4 bi.
- Município de São Paulo, mesmo bimestre: receita arrecadada R$ 110,0 bi. Transferências correntes R$ 22,6 bi, das quais R$ 4,2 bi da União e R$ 11,5 bi do estado.
- União, 4º bimestre de 2026 (o 5º ainda não estava no Siconfi): operações de crédito R$ 467,8 bi e, em linha separada, operações de crédito para refinanciar a dívida R$ 1.160,0 bi. O refinanciamento não entra em `ReceitasDeOperacoesDeCredito` nem em `ReceitasDeCapital`. Por isso aparece como origem própria, não como “das quais”.

O total do balanço continua sendo a cifra de controle. Pode haver linha menor fora da lista.

## 4. Destino do dinheiro pago

Coluna usada: `DESPESAS PAGAS ATÉ O BIMESTRE (j)`.

Grupos: pessoal e encargos; juros e encargos da dívida; outras despesas correntes; investimentos; inversões financeiras; amortização da dívida; amortização do refinanciamento (União); despesa entre órgãos do próprio ente.

“Das quais”, dentro de outras despesas correntes: transferências a municípios (estado); transferências a estados, DF e municípios (União). Em São Paulo, no 5º bimestre, outras despesas correntes pagas foram R$ 138,4 bi, e transferências a municípios R$ 68,7 bi. A soma das transferências com “demais despesas correntes” fecha o grupo.

Juros e amortização são o serviço da dívida no ano. Não são o estoque.

Na União, no 4º bimestre, a amortização da dívida paga foi R$ 274,2 bi e a amortização do refinanciamento, em linha separada, R$ 1.141,1 bi. Somar só a primeira esconderia o destino principal do pagamento da dívida federal.

## 5. Evolução da dívida

Fonte: Siconfi, RGF Anexo 02, `co_poder=E`. A dívida é do ente inteiro; o relatório publicado para essa leitura é o do Executivo.

Colunas: `SALDO DO EXERCÍCIO ANTERIOR` e `Até o Nº Quadrimestre`. Em 21/12/2026 o quadrimestre encerrado mais recente é o 2º (maio a agosto). O 3º só fecha em 31/12.

| Ente | Dívida consolidada, fim de 2025 | 2º quadrimestre de 2026 | Dívida líquida, fim de 2025 | 2º quadrimestre de 2026 |
|---|---|---|---|---|
| União | R$ 11,55 tri | R$ 12,26 tri | R$ 8,02 tri | R$ 8,82 tri |
| São Paulo | R$ 382,6 bi | R$ 390,0 bi | R$ 330,5 bi | R$ 315,9 bi |
| Município de São Paulo | R$ 37,7 bi | R$ 35,6 bi | R$ 19,8 bi | R$ 15,8 bi |

Leitura que a tela precisa permitir, sem concluir gestão: em São Paulo a dívida consolidada subiu e a líquida caiu, porque as deduções (caixa e haveres) cresceram. Dívida líquida negativa, quando aparecer, é o número oficial: caixa e haveres maiores que a dívida consolidada. A tela não troca esse número por zero.

Percentual oficial:

- Estado e município: `% da DCL sobre a RCL AJUSTADA`. São Paulo, 2º quadrimestre: 113,03%. O limite da resolução do Senado vem em reais (São Paulo: R$ 559,0 bi), não em percentual.
- União: `% da DCL sobre a RCL`, 545% no 2º quadrimestre de 2026. O Anexo 02 da União consultado nesse dia não trouxe a linha do limite do Senado. A tela omite o limite quando a linha não existe.

Composição do estoque, quando o relatório traz a linha: dívida mobiliária e contratual; empréstimos ou financiamentos internos e externos; reestruturação da dívida de estados e municípios; precatórios vencidos e não pagos. Em estado e município, empréstimos, financiamentos e reestruturação estão dentro da dívida contratual e a tela marca essas linhas como “Das quais”. A soma de todas as linhas não fecha a dívida consolidada. Passivo atuarial aparece no mesmo anexo e não entra na dívida consolidada; fica fora desta entrega para não misturar estoques.

## 6. Verbas destinadas

As emendas da CGU já ligam origem e destino: o autor envia, o município e o favorecido recebem. A tela passa a dizer isso com essas palavras. A ligação do parlamentar continua sendo pelo nome parlamentar. Não há, nesta entrega, trilha da emenda até o contrato (N24).

## 7. O que fica de fora

- Série de vários anos e valor corrigido pela inflação (N20). A evolução mostrada é a do ano do relatório: fim do ano anterior e cada quadrimestre já publicado.
- Ranking de quem deve mais ou gasta melhor.
- Qualquer leitura de irregularidade a partir do valor.
- Passivo atuarial somado à dívida consolidada.

## 8. Regras de exibição

Fonte, período e data da consulta ao lado do número. Linha ausente não vira zero. Falha ao consultar a dívida não esconde o balanço. Valores nominais, em reais.
