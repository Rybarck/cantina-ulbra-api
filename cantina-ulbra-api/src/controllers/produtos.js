const db = require('../database/connection');
const { fail, handle, id, text, integer, bodyObject, productJson } = require('./helpers');

function validate(body, partial = false) {
  bodyObject(body);
  const data = {};
  if (!partial || 'nome' in body) data.nome = text(body.nome, 80, 'nome');
  if (!partial || 'categoria' in body) data.categoria = text(body.categoria, 30, 'categoria');
  if (!partial || 'preco' in body) {
    const p = body.preco;
    if (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || p > 999999.99 || Math.abs(p*100 - Math.round(p*100)) > 0.000001) fail(400, 'preco deve ser um número não negativo, com até duas casas decimais.');
    data.preco = p;
  }
  if (!partial || 'estoque' in body) data.estoque = integer(body.estoque, 0, 'estoque');
  if ('ativo' in body) {
    if (typeof body.ativo !== 'boolean') fail(400, 'ativo deve ser booleano.');
    data.ativo = body.ativo;
  }
  if (!Object.keys(data).length) fail(400, 'Informe pelo menos um campo de produto.');
  return data;
}
exports.listar = handle(async (req,res) => {
  const q = db('produtos');
  if (req.query.categoria !== undefined) q.where('categoria', text(req.query.categoria,30,'categoria'));
  if (req.query.ativo !== undefined) {
    if (!['true','false','1','0'].includes(req.query.ativo)) fail(400,'ativo deve ser true ou false.');
    q.where('ativo', ['true','1'].includes(req.query.ativo));
  }
  res.json((await q.orderBy('id')).map(productJson));
});
exports.buscar = handle(async (req,res) => {
  const p = await db('produtos').where({id:id(req.params.id)}).first();
  if (!p) fail(404,'Produto não encontrado.');
  res.json(productJson(p));
});
exports.criar = handle(async (req,res) => {
  const data = validate(req.body);
  const p = await db.transaction(async trx => {
    if (await trx('produtos').where({nome:data.nome}).first()) fail(409,'Nome de produto já cadastrado.');
    const [newId] = await trx('produtos').insert(data);
    return trx('produtos').where({id:newId}).first();
  });
  res.status(201).json(productJson(p));
});
exports.atualizar = handle(async (req,res) => {
  const produtoId = id(req.params.id);
  const data = validate(req.body,true);
  const p = await db.transaction(async trx => {
    if (!await trx('produtos').where({id:produtoId}).first()) fail(404,'Produto não encontrado.');
    if (data.nome && await trx('produtos').where({nome:data.nome}).whereNot('id',produtoId).first()) fail(409,'Nome de produto já cadastrado.');
    await trx('produtos').where({id:produtoId}).update(data);
    return trx('produtos').where({id:produtoId}).first();
  });
  res.json(productJson(p));
});
exports.remover = handle(async (req,res) => {
  const produtoId = id(req.params.id);
  await db.transaction(async trx => {
    if (!await trx('produtos').where({id:produtoId}).first()) fail(404,'Produto não encontrado.');
    if (await trx('pedidos').where({produto_id:produtoId}).first()) fail(409,'Produto possui pedidos vinculados.');
    await trx('produtos').where({id:produtoId}).del();
  });
  res.status(204).end();
});
