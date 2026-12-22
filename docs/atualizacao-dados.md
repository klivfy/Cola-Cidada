# Atualização dos dados estáticos

Resumos gerados em `src/data` (e copiados para `expo-app/src/data`): `ceaps.json` (Senado), `poderes.json` (Siconfi), `emendas.json` (CGU), `deputados.json` (Câmara), `senadores.json` (Senado) e `orcamento-uniao.json` (SIOP: dotação e execução dos órgãos federais, por `scripts/build-orcamento-uniao.mjs`) e `orcamento-entes.json` (Siconfi: matriz orçamentária por Poder de estados, capitais e cidades-polo, por `scripts/build-orcamento-entes.mjs`; empenhado, liquidado e pago são conferidos com o RREO a 1%, e a dotação só aparece quando também confere) e `justica-numeros.json` (CNJ, Justiça em Números: despesa, pessoal e força de trabalho por tribunal, por `scripts/build-justica-numeros.mjs`; o CNJ não tem CORS nem licença aberta explícita, então só roda no CI e o passo não derruba a atualização se o download falhar).

- **Cadência:** `atualizar-dados.yml` roda nos dias 1 e 15 e à mão. Sem diferença, nada é aberto.
- **Validação:** `node scripts/validate-data.mjs --prev-ref=HEAD` confere formato, contagens mínimas, data de geração e queda de cobertura (mais de 20% de perda reprova) contra a versão do commit atual. Se falhar, o fluxo descarta os arquivos gerados, mantém os anteriores e abre uma issue.
- **CI do PR gerado:** PRs abertos com `GITHUB_TOKEN` não acionam o CI, então o fluxo dispara `ci.yml` na branch (`workflow_dispatch`). Só mescle depois que passar.
- **Atraso:** `verificar-atraso.yml` roda às segundas e abre uma issue se algum arquivo tiver mais de 45 dias (`--max-age-days=45`). Mantém-se uma issue aberta por vez.
- **APIs oficiais:** `monitorar-apis.yml` roda às segundas e consulta Câmara, Senado, Siconfi e PNCP (`node scripts/monitor-apis.mjs`). Formato incompatível, cobertura anormal ou fonte indisponível geram diagnóstico por fonte e uma issue. Esse fluxo não roda nos PRs.
- **Competência x geração:** `geradoEm` é o dia em que o arquivo foi gerado, não a competência dos indicadores (cada arquivo traz seus próprios períodos).
- **Orçamento da União:** o SIOP não manda CORS, então o app lê só o resumo gerado. A competência é `atualizadoEm` (a data da base do SIOP, `loa:dataUltimaAtualizacao`), não `geradoEm`. Valores acumulados no ano não podem cair mais de 5% entre gerações do mesmo ano, e `pago ≤ liquidado ≤ empenhado ≤ dotação atualizada`. Para gerar sem rede, `--respostas=arquivo.json` lê respostas gravadas antes com `--gravar-respostas=arquivo.json`.

## Fichas das pessoas acompanhadas (M13)

`refreshFollowed` reconcilia por ID oficial, preserva o `id` e a escolha local, marca `rosterMissing` quando a pessoa sai da lista oficial e registra em `mudancas` (últimas 5) as trocas de mandato, nome, partido, UF e situação com a data em que foram vistas.

Na transição de 2027, o id de governador pode ser o do cargo e o id do TSE muda a cada eleição. A atualização só aplica o registro oficial quando é a mesma pessoa (nome civil ou de urna, sem acento). Se o cargo passou a outra pessoa, a ficha fica com a pessoa acompanhada e `rosterMissing`; o acompanhamento não é transferido. Quando o id antigo sumiu e há um único registro com o mesmo nome no mesmo cargo e UF, a ficha é atualizada e o `id` local permanece. Mandato com início ainda no futuro não substitui o mandato em exercício. Deputado federal em exercício recebe o ciclo da legislatura da data da atualização.
