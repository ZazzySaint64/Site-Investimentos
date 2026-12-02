# Comparar ativos: design

Data: 2026-12-02. Complementa a [spec do site](2026-11-03-site-investimentos-design.md) e o item 4.7 da [comparação com outros sites](../../pesquisa/comparacao-com-outros-sites.md). Desenho aprovado pelo autor.

## 1. Objetivo

Responder "HGLG11 ou KNCR11?" com fatos passados, lado a lado, sem dizer qual é melhor.

## 2. Pronto quando

- A pessoa escolhe 2 ou 3 ativos em `/comparar` e vê as mesmas informações de cada um.
- O endereço guarda a escolha e pode ser compartilhado.
- Nada ordena, destaca, pontua ou indica um vencedor.

## 3. Tela

### Escolha

- Três campos, "Primeiro", "Segundo" e "Terceiro (opcional)", por código ou nome, com a busca que Conferir já usa. Formulário simples, que funciona sem JavaScript.
- Endereço: `/comparar?a=…&b=…&c=…`.
- Nome que serve a vários ativos: lista "Qual destes?" para aquele campo.
- Não encontrado: "Não encontramos “X” entre os ativos acompanhados pelo site."
- Repetido: "Escolha ativos diferentes."
- Só um ativo: a tela pede o segundo.

### Comparação

Uma coluna por ativo no computador, um abaixo do outro no celular, na ordem em que a pessoa escolheu. Cada um mostra o que Conferir mostra: o que é, o que pode dar errado, maior queda, oscilação, retorno ao ano, proventos em 12 meses, data do preço e link para todos os números. Título com cupom mostra "—" no retorno, com a frase atual.

### R$ 1.000 no mesmo período

- Começa no primeiro dia em que todos têm preço, com no máximo 5 anos, e termina no último dia em que todos têm preço. Cada ativo e o CDI partem de R$ 1.000 nesse dia. Ativo sem preço no dia usa o último anterior.
- Conta proventos, pelo `adj_close`. Título com cupom fica fora, com explicação.
- Com menos de um ano em comum: "Estes ativos têm menos de um ano de histórico em comum, então a comparação não é feita."
- Gráfico de linhas com cor, traço e nome diferentes, e os valores finais em texto.
- Frase fixa: "Conta feita com os preços do passado, sem impostos e custos. Não indica o que vai acontecer daqui para frente."

### Avisos

- Histórico: "Histórico desde mm/aaaa" em cada ativo. Se os inícios diferem em mais de 31 dias: "Retorno, oscilação e maior queda usam o histórico de cada ativo, que começa em datas diferentes. Para o mesmo período, veja R$ 1.000 no mesmo período."
- Tijolo com papel: "Fundos de tijolo e de papel não se comparam pelos mesmos indicadores."
- Classes diferentes: "São tipos diferentes de investimento, com riscos diferentes."
- Sempre: "O site mostra fatos passados e não diz qual é melhor."

## 4. Entradas

Menu "Aprender", tela Conferir e página do ativo, com "Comparar com outro", que já preenche o primeiro campo.

## 5. Fora

Mais de três ativos, indicadores de empresas, nota, ordenação e filtro.

## 6. Riscos

Comparar fica mais perto da linha da CVM do que explicar um só. A tela só descreve o que aconteceu. Não é parecer jurídico.
