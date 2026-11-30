exports.up = knex => knex.schema.createTable('pedidos', table => {
  table.increments('id');
  table.string('aluno_nome', 100).notNullable();
  table.integer('produto_id').unsigned().notNullable().references('id').inTable('produtos').onDelete('RESTRICT');
  table.integer('quantidade').notNullable();
  table.decimal('valor_total', 8, 2).notNullable();
  table.timestamps(true, true);
  table.check('quantidade >= 1');
  table.check('valor_total >= 0 AND valor_total <= 999999.99');
  table.index('produto_id');
  table.index('created_at');
});
exports.down = knex => knex.schema.dropTable('pedidos');
