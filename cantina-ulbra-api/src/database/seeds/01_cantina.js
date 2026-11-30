exports.seed = async knex => {
  await knex.transaction(async trx => {
    // Limpa os filhos antes dos pais para respeitar as chaves estrangeiras.
    await trx('pedidos').del();
    await trx('produtos').del();
    const produtos = [
      {id:1,nome:'Café expresso',categoria:'Bebidas',preco:5,estoque:50,ativo:true},
      {id:2,nome:'Suco de laranja',categoria:'Bebidas',preco:8,estoque:30,ativo:true},
      {id:3,nome:'Água mineral',categoria:'Bebidas',preco:3,estoque:40,ativo:true},
      {id:4,nome:'Pão de queijo',categoria:'Lanches',preco:6,estoque:35,ativo:true},
      {id:5,nome:'Sanduíche natural',categoria:'Lanches',preco:12,estoque:20,ativo:true},
      {id:6,nome:'Brownie',categoria:'Doces',preco:7.5,estoque:15,ativo:false}
    ];
    await trx('produtos').insert(produtos);
    const exemplos = [ ['Ana Silva',1,2], ['Bruno Lima',4,3], ['Carla Souza',2,1], ['Diego Santos',5,2], ['Eva Costa',3,4] ];
    for (const [i, [aluno_nome, produto_id, quantidade]] of exemplos.entries()) {
      const produto = produtos.find(p => p.id === produto_id);
      const data = `2026-11-${String(20+i).padStart(2,'0')} 12:00:00`;
      await trx('pedidos').insert({ id:i+1, aluno_nome, produto_id, quantidade, valor_total: Math.round(produto.preco*100)*quantidade/100, created_at:data, updated_at:data });
      await trx('produtos').where({id:produto_id}).decrement('estoque', quantidade);
    }
  });
};
