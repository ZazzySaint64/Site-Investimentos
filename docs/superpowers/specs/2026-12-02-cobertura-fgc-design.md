# Cobertura do FGC: design

Data: 2026-12-02. Complementa a [spec do site](2026-11-03-site-investimentos-design.md) e a do [acesso à carteira](2026-12-02-acesso-carteira-design.md). Desenho aprovado pelo autor.

## 1. Objetivo

Mostrar a quem tem renda fixa em vários bancos quanto passa do limite do FGC.

## 2. Regras usadas

| Regra | Fonte |
|---|---|
| R$ 250 mil por CPF, por instituição ou conglomerado | [Material do FGC, dez/2025](https://fgc.org.br/documents/d/guest/material-para-corretoras_versao-dezembro2025) |
| O saldo é principal mais rendimentos | Mesmo material |
| Cobre conta, poupança, CDB, RDB, LC, LH, LCI, LCA e LCD | Mesmo material |
| Teto de R$ 1 milhão a cada quatro anos | Mesmo material e [página do FGC](https://www.fgc.org.br/en/sobre-garantia-fgc) |
| Vale o banco que emitiu, não a corretora | Mesmo material |

Lido em 2026-12-02. Os limites podem ser revistos; a tela diz a data da leitura.

## 3. Pronto quando

- Quem lança dois CDBs do mesmo banco que somam mais de R$ 250 mil vê quanto fica fora.
- Lançamento antigo, ou sem os campos novos, nunca aparece como coberto nem descoberto: "não dá para saber".
- Vale com conta e sem conta. Carteiras já guardadas no navegador continuam abrindo.

## 4. Lançamento

Dois campos opcionais na renda fixa:

- **Instituição emissora**, até 80 caracteres. Dica: "O banco que emitiu, não a corretora. Use sempre o mesmo nome."
- **Tipo:** `cdb` "CDB ou RDB", `lci` "LCI, LCA ou LCD", `lc` "LC ou LH", `outro` "Outro, sem FGC".

Mensagens: "Informe uma instituição de até 80 caracteres." e "Tipo de renda fixa inválido."

## 5. Cálculo

- Soma o valor de hoje, com rendimentos, dos tipos cobertos, por instituição. O nome é comparado sem acento, maiúscula ou espaço repetido.
- Renda fixa vencida fica fora: o dinheiro já saiu do título.
- Acima de R$ 250 mil, mostra quanto fica fora do limite.
- Tipo `outro` aparece como "sem FGC". Sem instituição ou sem tipo, "não dá para saber".

## 6. Tela

Seção "Cobertura do FGC" na carteira, só se houver renda fixa. Uma linha por instituição: total, quanto o FGC cobre e quanto fica fora. Textos fixos:

- "Bancos do mesmo conglomerado dividem o mesmo limite. Veja na [lista do FGC](https://fgc.org.br/instituicoes-associadas-e-conglomerados) se os seus fazem parte do mesmo grupo."
- "Há um teto de R$ 1 milhão a cada quatro anos por pessoa."
- "Conta, poupança e aplicações que você não lançou aqui ficam de fora desta soma. Em conta conjunta, o limite é dividido."
- "Regras do FGC lidas em 02/12/2026."

Sem cor de alerta sozinha: sinal e texto. Sem sugerir tirar ou mudar dinheiro.

## 7. Banco

`fixed_income` ganha `institution text` e `kind text`, ambas opcionais. `add_fixed_income` ganha `p_institution` e `p_kind` com padrão nulo. A migration vai ao banco antes do site, e o site no ar continua salvando durante a troca.

## 8. Fora

Editar lançamento (apaga e lança de novo), lista de bancos e conglomerados, conta e poupança, prefixado e IPCA.

## 9. Riscos

- Nome digitado: "Itaú" e "Itaú Unibanco" contam separados. O campo avisa.
- A tela pode parecer completa sem ser: por isso os textos da seção 6 ficam sempre visíveis.
