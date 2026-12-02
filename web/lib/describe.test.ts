import assert from "node:assert/strict";
import { test } from "node:test";
import type { AssetRow } from "./data.ts";
import { whatCanGoWrong } from "./describe.ts";

test("an index is not described as a company", () => {
  const index = { ticker: "^BVSP", name: "Ibovespa", class: "indice" } as AssetRow;
  assert.equal(
    whatCanGoWrong(index).text,
    "É uma média de muitas ações: cai quando elas caem. Não pode ser comprado diretamente.",
  );
});
