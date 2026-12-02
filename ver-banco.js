const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync("banco-de-dados/banco.sqlite");

for (const tabela of ["usuarios", "eventos", "solicitacoes"]) {
  console.log("\n== " + tabela + " ==");
  console.table(db.prepare("SELECT * FROM " + tabela).all());
}