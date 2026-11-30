exports.up = knex => knex.schema.createTable('produtos', table => {
  table.increments('id');
  table.string('nome', 80).notNullable().unique();
  table.string('categoria', 30).notNullable();
  table.decimal('preco', 8, 2).notNullable();
  table.integer('estoque').notNullable();
  table.boolean('ativo').notNullable().defaultTo(true);
  table.check('estoque >= 0');
  table.check('preco >= 0 AND preco <= 999999.99');
});
exports.down = knex => knex.schema.dropTable('produtos');
