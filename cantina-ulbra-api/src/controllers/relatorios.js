const db = require('../database/connection');
const { fail, handle } = require('./helpers');
const money = value => Math.round(Number(value || 0)*100)/100;
exports.categorias = handle(async (req,res) => {
  const rows = await db('pedidos').join('produtos','pedidos.produto_id','produtos.id')
    .select('produtos.categoria').sum({total_vendido:'pedidos.valor_total'}).sum({quantidade_itens:'pedidos.quantidade'}).count({quantidade_pedidos:'pedidos.id'})
    .groupBy('produtos.categoria').orderBy('produtos.categoria');
  res.json(rows.map(r => ({...r,total_vendido:money(r.total_vendido)})));
});
exports.top = handle(async (req,res) => {
  const rows = await db('pedidos').join('produtos','pedidos.produto_id','produtos.id')
    .select('produtos.id as produto_id','produtos.nome').sum({quantidade_vendida:'pedidos.quantidade'}).sum({total_vendido:'pedidos.valor_total'})
    .groupBy('produtos.id','produtos.nome').orderBy('quantidade_vendida','desc').orderBy('produtos.id').limit(5);
  res.json(rows.map(r => ({...r,total_vendido:money(r.total_vendido)})));
});
function date(value,name) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(400, `${name} deve estar no formato AAAA-MM-DD.`);
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0,10)!==value) fail(400, `${name} inválida.`);
  return value;
}
exports.faturamento = handle(async (req,res) => {
  const data_inicio = date(req.query.data_inicio,'data_inicio');
  const data_fim = date(req.query.data_fim,'data_fim');
  if (data_inicio > data_fim) fail(400,'data_inicio não pode ser posterior a data_fim.');
  const result = await db('pedidos').whereBetween('created_at',[`${data_inicio} 00:00:00`,`${data_fim} 23:59:59.999`]).sum({total_vendido:'valor_total'}).first();
  res.json({data_inicio,data_fim,total_vendido:money(result.total_vendido)});
});
