# Roteiro de teste com leitor de tela

Objetivo: conferir o que o axe e os testes automáticos não alcançam: a ordem de leitura, os nomes dos controles e os avisos de estado. Executar em aparelho real e registrar o resultado na tabela do fim.

## Preparação

| Plataforma | Leitor | Navegador | Como ligar |
|---|---|---|---|
| iPhone | VoiceOver | Safari | Ajustes > Acessibilidade > VoiceOver |
| Android | TalkBack | Chrome | Ajustes > Acessibilidade > TalkBack |
| Computador (opcional) | NVDA (Windows) ou VoiceOver (macOS) | Firefox ou Safari | — |

- Abrir `https://monitor-cidadao.com.br/` (ou a prévia do PR) com os dados do navegador limpos.
- Rodar uma vez no tema claro e uma no escuro, e uma vez com o tamanho de fonte do sistema no máximo.
- Em cada passo, anotar o que o leitor **falou** e se o resultado esperado ocorreu.

## Passos

| # | Ação | Esperado |
|---|---|---|
| 1 | Abrir o site | Anuncia o título da página e o primeiro título (`Painel público`). Nenhum nome de ícone em inglês (ex.: "account_balance") é lido. |
| 2 | Percorrer a navegação (rail ou barra inferior) | Cada item é lido com o nome da seção e "selecionado" no atual. |
| 3 | Painel: trocar o filtro de poder | Cada botão é lido com nome e estado ("pressionado"). A lista muda e a contagem de resultados é anunciada. |
| 4 | Painel: buscar por um nome | O campo é lido com o rótulo ("Buscar em ..."). Os resultados são cartões com o nome do cargo e da pessoa. |
| 5 | Abrir "Ver ficha" | O foco vai para o diálogo; o título é lido; Esc fecha e o foco volta ao botão que abriu. |
| 6 | Acompanhar uma pessoa | A ação é lida com o nome da pessoa ("Acompanhar ..."). O resultado é anunciado (aviso ou mudança de estado). |
| 7 | Resumo: ler o cartão da pessoa | Nome, cargo, partido e fim do mandato em ordem lógica. Os botões de relatório, compartilhar e remover têm o nome da pessoa. |
| 8 | Remover da lista e desfazer | O aviso de remoção é lido; "Desfazer" é alcançável sem tempo esgotado antes de ser lido. |
| 9 | Comparador: abrir a aba Votações | Ao carregar, é anunciado "N votações da Câmara carregadas" (ou a falha). "Filtrar por tema" é lido como recolhido/expandido. |
| 10 | Comparador: abrir o diálogo de uma votação | Placar e votos são lidos em ordem; não há texto só visual (cor) sem equivalente. |
| 11 | Alertas | Estado das notificações e lista lidos; o botão de verificação anuncia o resultado. |
| 12 | Perfil: exportar, restaurar e apagar | Cada ação é nomeada; a confirmação de apagar descreve a consequência e tem "Cancelar". |
| 13 | Gastos por Poder (`#/poderes`) | Tabela ou lista lida com cabeçalhos; valores com unidade (R$) e período. |

## Registro

| Data | Aparelho e versão | Leitor | Tema | Passos com problema | O que foi lido de errado | Gravidade |
|---|---|---|---|---|---|---|
| | | | | | | |

Cada problema encontrado vira um item de correção com o passo, a tela e o texto lido.
