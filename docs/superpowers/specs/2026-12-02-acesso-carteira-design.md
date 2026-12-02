# Acesso à carteira: design

Data: 2026-12-02. Complementa a [spec do site](2026-11-03-site-investimentos-design.md). O desenho foi aprovado pelo autor no mesmo dia.

## 1. Problema

- "Minha carteira" leva quem não tem conta a `/entrar`. Para usar a carteira é preciso criar conta, confirmar o e-mail e lançar compras.
- Em `/entrar`, "Criar conta" fica fechado embaixo de "Esqueci a senha".
- Quatro ferramentas não estão no menu: Por onde começar, Primeiros passos, Conferir um investimento e Contas da renda fixa.
- A primeira tela do início não leva à carteira, a não ser pelo menu.

## 2. Pronto quando

- Um visitante sem conta lança uma compra e vê o painel da própria carteira.
- A carteira continua lá depois de fechar e abrir a aba.
- O visitante cria conta, confirma o e-mail no mesmo navegador e salva os lançamentos na conta.
- O menu chega a todas as telas, no computador e no celular.

## 3. Carteira de visitante

### Onde fica

- `localStorage`, chave `carteira-visitante`, em JSON com `version: 1`. Conteúdo ilegível ou de outra versão conta como carteira vazia.
- Guarda compras, vendas e renda fixa. Não guarda perfil, meta nem nada da conta.
- Limite de 2.000 lançamentos, o mesmo da importação.
- Nada da conta é copiado para o `localStorage`.

### Aviso

Texto exato, sempre visível na carteira de visitante:

> Esta carteira fica só neste navegador. Ela some se você limpar os dados e não aparece em outro aparelho. Para calcular, o site recebe seus lançamentos, mas não os grava no banco.

Botões "Salvar na minha conta" e "Apagar tudo". "Apagar tudo" pede confirmação.

### Cálculo

O navegador envia os lançamentos a uma Server Action. Ela lê preços, desdobramentos, proventos e CDI no banco, que são públicos, e devolve a carteira calculada com `computePortfolio`, `fixedIncomePositions` e `getIncome`. Nada é gravado.

### Regras

As regras de lançamento vivem em SQL e só valem para quem tem conta. O visitante tem as mesmas regras em TypeScript, com as mesmas mensagens:

| Regra | Mensagem |
|---|---|
| Ativo desconhecido | Ativo não encontrado. |
| Ativo fora da carteira | Este ativo não pode entrar na carteira. |
| Quantidade de 0 ou menos, ou acima de 1e11 | Informe uma quantidade maior que zero e menor que 100 bilhões. |
| Preço de 0 ou menos, ou acima de 1e11 | Informe um preço maior que zero e menor que 100 bilhões. |
| Data vazia ou futura, no fuso de São Paulo | Informe uma data que não esteja no futuro. |
| Posição negativa em qualquer data, com desdobramentos | Esta operação deixaria a posição negativa em DD/MM/AAAA. Confira as datas e as quantidades. |
| Renda fixa: nome vazio ou com mais de 80 caracteres | Informe um nome de até 80 caracteres. |
| Renda fixa: valor de 0 ou menos, ou acima de 1e11 | Informe um valor maior que zero e menor que 100 bilhões. |
| Renda fixa: percentual de 0 ou menos, ou acima de 1000 | Informe um percentual do CDI entre 0 e 1000. |
| Renda fixa: início vazio ou futuro | Informe uma data de início que não esteja no futuro. |
| Renda fixa: início antes do primeiro CDI | Só há CDI a partir de DD/MM/AAAA. |
| Renda fixa: vencimento até o início | O vencimento precisa ser depois do início. |

Quantidade e preço são arredondados a 6 casas, valor a 2 e percentual a 4, como no banco. Apagar um lançamento também passa pela regra da posição negativa.

### Quem é visitante

- Com usuário na sessão: carteira da conta.
- Sem cookie de sessão: visitante.
- Com cookie de sessão, mas sem usuário (sessão vencida ou Auth fora): `/entrar`, como hoje. Nunca a carteira de visitante, porque pareceria que a conta foi esvaziada.
- O cookie do código de verificação, criado no cadastro, não é cookie de sessão. Quem se cadastrou e ainda não confirmou continua visitante.

### Telas

`/carteira`, `/carteira/lancar` e `/carteira/importar` aceitam visitante e usam os mesmos formulários. `/questionario`, `/conta` e o bloco "Sua posição" seguem só com conta.

## 4. Salvar na conta

1. "Salvar na minha conta" leva a `/entrar?criar=1`.
2. Depois de entrar, `/carteira` mostra "Você tem N lançamentos neste navegador", com "Salvar na minha conta" e "Descartar".
3. Nada é salvo sem o clique.
4. Lançamento igual a um da conta conta como repetido e não entra. A regra é a da importação da B3, que conta repetições. Na renda fixa, igual é mesmo nome, valor, percentual, início e vencimento.
5. Salvos e repetidos saem do navegador. Recusados ficam, com o motivo do banco.

## 5. Entrada

"Entrar" e "Criar conta" visíveis ao mesmo tempo, lado a lado no computador e empilhados no celular. Com `?criar=1`, "Criar conta" vem primeiro. Link "Continuar sem conta" para `/carteira`.

## 6. Menu e início

- Computador: Carteira de exemplo, Ativos, "Aprender" e Minha carteira. "Aprender" abre Por onde começar, Primeiros passos, Conferir um investimento, Contas da renda fixa e Glossário.
- Celular: botão "Menu" com todos os links e "Minha carteira" sempre à vista, em uma linha. O topo passa de 6rem para 3.5rem.
- Usa `popover` nativo. Fecha ao escolher um link, com Esc e ao tocar fora.
- A primeira etapa da planta ganha o link "Montar minha carteira, sem criar conta".
- Os dois links do início que hoje vão a `/entrar` passam a ir a `/carteira`.

## 7. Fora desta entrega

Login com Google, questionário sem conta, "Sua posição" sem conta, copiar carteira de exemplo e sincronizar aparelhos.

## 8. Alternativas descartadas

- **Login anônimo do Supabase:** grava dados de visitante no banco, exige limpeza e mudança no painel.
- **Só destacar "Criar conta":** o visitante continua sem usar nada antes do e-mail.

## 9. Riscos

- As regras ficam em dois lugares e podem divergir. O teste em TypeScript usa as mesmas mensagens e os mesmos casos da migration, e o banco valida de novo ao salvar.
- A confirmação por e-mail depende do SMTP, que o relatório da fase 3 lista como não conferido.
