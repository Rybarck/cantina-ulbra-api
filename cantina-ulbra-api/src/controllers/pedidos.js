const db = require('../database/connection');
const { fail, handle, id, text, integer, bodyObject } = require('./helpers');
function pagination(value, fallback, min, max, name) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value)<min || Number(value)>max) fail(400, `${name} inválido.`);
  return Number(value);
}
exports.listar = handle(async (req,res) => {
  const limit = pagination(req.query.limit,10,1,100,'limit');
  const offset = pagination(req.query.offset,0,0,2147483647,'offset');
  const q = db('pedidos');
  if (req.query.aluno_nome !== undefined) q.whereLike('aluno_nome', `%${text(req.query.aluno_nome,100,'aluno_nome')}%`);
  res.json(await q.orderBy('id').limit(limit).offset(offset));
});
exports.buscar = handle(async (req,res) => {
  const pedido = await db('pedidos').join('produtos','pedidos.produto_id','produtos.id')
    .select('pedidos.id','pedidos.aluno_nome','pedidos.produto_id','pedidos.quantidade','pedidos.valor_total','pedidos.created_at','pedidos.updated_at','produtos.nome as produto_nome')
    .where('pedidos.id',id(req.params.id)).first();
  if (!pedido) fail(404,'Pedido não encontrado.');
  res.json(pedido);
});
exports.criar = handle(async (req,res) => {
  const body = bodyObject(req.body);
  const aluno_nome = text(body.aluno_nome,100,'aluno_nome');
  const produto_id = integer(body.produto_id,1,'produto_id');
  const quantidade = integer(body.quantidade,1,'quantidade');
  const pedido = await db.transaction(async trx => {
    const produto = await trx('produtos').where({id:produto_id}).first();
    if (!produto) fail(404,'Produto não encontrado.');
    if (!produto.ativo) fail(400,'Produto inativo não pode ser vendido.');
    if (produto.estoque < quantidade) fail(409,'Estoque insuficiente.');
    // R1: calcula em centavos, ignorando o valor_total enviado pelo cliente.
    const centavos = Math.round(produto.preco*100)*quantidade;
    if (!Number.isSafeInteger(centavos) || centavos > 99999999) fail(400,'Valor total excede o limite permitido.');
    const valor_total = centavos/100;
    // R2/R3: débito condicional e inserção são atômicos.
    const alterados = await trx('produtos').where({id:produto_id,ativo:true}).where('estoque','>=',quantidade).decrement('estoque',quantidade);
    if (!alterados) fail(409,'Estoque insuficiente ou produto indisponível.');
    const [newId] = await trx('pedidos').insert({aluno_nome,produto_id,quantidade,valor_total});
    return trx('pedidos').where({id:newId}).first();
  });
  res.status(201).json(pedido);
});
exports.remover = handle(async (req,res) => {
  const pedidoId = id(req.params.id);
  await db.transaction(async trx => {
    const pedido = await trx('pedidos').where({id:pedidoId}).first();
    if (!pedido) fail(404,'Pedido não encontrado.');
    await trx('pedidos').where({id:pedidoId}).del();
    await trx('produtos').where({id:pedido.produto_id}).increment('estoque',pedido.quantidade);
  });
  res.status(204).end();
});
