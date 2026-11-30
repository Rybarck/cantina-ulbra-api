# Cantina ULBRA API — AP2, trabalho 2

**Integrantes:** João Pedro Rybarczyk e [nome do segundo integrante]

API REST para controlar produtos, pedidos e estoque da cantina. Os pedidos são vinculados ao produto por chave estrangeira. Os relatórios permitem consultar as vendas por categoria, os produtos mais vendidos e o faturamento por período.

## Tecnologias

- Node.js (18 ou superior) e Express 4: servidor HTTP e roteamento.
- Knex.js 3: Query Builder, migrations, seeds e transações.
- SQLite3: banco relacional local.

## Instalação e execução

Na pasta do projeto, execute:

```bash
npm install
npx knex migrate:latest
npx knex seed:run
npm start
```

O servidor estará em `http://localhost:3000`. O arquivo `cantina.sqlite3` é criado automaticamente e não precisa ser enviado ao GitHub. As migrations criam as duas tabelas e os relacionamentos. O seed insere seis produtos de três categorias e cinco pedidos em datas distintas (20 a 24/11/2026), debitando seus estoques. Executar o seed novamente apaga os dados anteriores e repopula as tabelas; use apenas no ambiente de desenvolvimento.

## Estrutura

```text
src/
├── controllers/        # Regras de negócio e validações
├── routes/             # Express Router
├── database/
│   ├── migrations/     # Estrutura do banco
│   ├── seeds/          # Dados de teste
│   └── connection.js
└── server.js           # Configuração e montagem dos routers
knexfile.js
.gitignore
package.json
README.md
```

## Endpoints e exemplos

Os exemplos abaixo usam os dados do seed, salvo a criação de novos registros. Os campos de data e IDs gerados podem variar. As respostas exemplificadas são ilustrativas. Envie corpos JSON com `Content-Type: application/json`.

| Método | Rota (inclui exemplo de requisição) | Descrição | Exemplo de resposta |
|---|---|---|---|
| GET | `/api/produtos?categoria=Bebidas&ativo=true` | Lista produtos filtrados | 200 `[{"id":1,"nome":"Café expresso","categoria":"Bebidas","preco":5,"estoque":48,"ativo":true}, ...]` |
| GET | `/api/produtos/1` | Busca por ID | 200 `{"id":1,"nome":"Café expresso","categoria":"Bebidas","preco":5,"estoque":48,"ativo":true}` |
| POST | `/api/produtos` — `{"nome":"Chá","categoria":"Bebidas","preco":4.5,"estoque":10}` | Cria produto | 201 `{"id":7,"nome":"Chá","categoria":"Bebidas","preco":4.5,"estoque":10,"ativo":true}` |
| PUT | `/api/produtos/7` — `{"ativo":false}` | Atualiza produto (campos enviados) | 200 `{"id":7,"nome":"Chá","categoria":"Bebidas","preco":4.5,"estoque":10,"ativo":false}` |
| DELETE | `/api/produtos/7` | Remove produto sem pedidos | 204, corpo vazio |
| GET | `/api/pedidos?limit=10&offset=0&aluno_nome=Ana` | Lista pedidos paginados; filtro opcional por nome | 200 `[{"id":1,"aluno_nome":"Ana Silva","produto_id":1,"quantidade":2,"valor_total":10,"created_at":"2026-11-20 12:00:00","updated_at":"2026-11-20 12:00:00"}]` |
| GET | `/api/pedidos/1` | Busca pedido com JOIN de produto | 200 `{"id":1,"aluno_nome":"Ana Silva","produto_id":1,"quantidade":2,"valor_total":10,"created_at":"2026-11-20 12:00:00","updated_at":"2026-11-20 12:00:00","produto_nome":"Café expresso"}` |
| POST | `/api/pedidos` — `{"aluno_nome":"Joana","produto_id":1,"quantidade":2,"valor_total":0.01}` | Cria pedido e debita estoque | 201 `{"id":6,"aluno_nome":"Joana","produto_id":1,"quantidade":2,"valor_total":10,"created_at":"2026-11-30 12:00:00","updated_at":"2026-11-30 12:00:00"}` |
| DELETE | `/api/pedidos/6` | Cancela pedido e devolve estoque | 204, corpo vazio |
| GET | `/api/relatorios/vendas-por-categoria` | Agrupa valor vendido, quantidade de itens e pedidos | 200 `[{"categoria":"Bebidas","total_vendido":30,"quantidade_itens":7,"quantidade_pedidos":3},{"categoria":"Lanches","total_vendido":42,"quantidade_itens":5,"quantidade_pedidos":2}]` |
| GET | `/api/relatorios/top-produtos` | Até cinco produtos, por quantidade vendida | 200 `[{"produto_id":3,"nome":"Água mineral","quantidade_vendida":4,"total_vendido":12}, ...]` |
| GET | `/api/relatorios/faturamento?data_inicio=2026-11-20&data_fim=2026-11-24` | Soma de vendas no período inclusivo | 200 `{"data_inicio":"2026-11-20","data_fim":"2026-11-24","total_vendido":72}` |

A paginação utiliza `limit` (padrão 10, máximo 100) e `offset` (padrão 0). O filtro `aluno_nome` aceita parte do nome. Os valores de `ativo` na query podem ser `true`, `false`, `1` ou `0`. O ranking considera unidades vendidas, com valor em reais também presente. O período utiliza datas UTC, de início a fim do dia. O preço é informado em reais, com até duas casas decimais.

## Regras de negócio e transações

- **R1:** o valor do pedido é calculado a partir do preço atual no banco, em centavos, multiplicado pela quantidade. Qualquer `valor_total` enviado pelo cliente é ignorado. O preço histórico fica armazenado no pedido.
- **R2:** a quantidade precisa ser positiva e não pode superar o estoque disponível; caso contrário, a API retorna 409 para insuficiência de estoque.
- **R3:** criar um pedido reduz o estoque e cancelar devolve a quantidade. Ambas as operações utilizam `db.transaction()`.
- **R4:** produto inativo não pode ser vendido (400).
- **R5:** não é permitido excluir um produto com pedidos vinculados (409). A chave estrangeira, habilitada na conexão SQLite, também impede a remoção indevida.

Na criação, a consulta do produto, a validação de estoque, a atualização condicional do estoque e a inserção do pedido são executadas na mesma transação do Knex. Caso alguma operação falhe, é lançada uma exceção e o Knex executa rollback, revertendo as alterações. No cancelamento, a exclusão e a reposição do estoque também são atômicas. A conexão SQLite possui pool de uma conexão para serializar as transações dentro deste processo; a condição `estoque >= quantidade` protege adicionalmente contra débito indevido. A exclusão de produto usa uma transação para verificar pedidos antes de excluir. Os relatórios utilizam JOIN, `groupBy`, `sum`, `count` e `whereBetween`, sem montagem de SQL com entradas do cliente.

## Status HTTP e validação

- 200: consulta ou atualização bem-sucedida.
- 201: registro criado.
- 204: exclusão bem-sucedida sem conteúdo.
- 400: campos, datas, JSON ou produto ativo inválidos.
- 404: produto, pedido ou rota inexistente.
- 409: nome duplicado, estoque insuficiente ou produto com pedidos vinculados.
- 500: falha inesperada, com mensagem genérica e log no servidor.

Os erros retornam `{"erro":"mensagem descritiva"}`. O helper `handle` envolve todos os controllers em try/catch, evitando repetição de código. A validação das entradas acontece antes de gravar no banco, e restrições no banco reforçam a integridade.

## Roteiro de verificação manual

Após executar o seed, rode em Git Bash ou terminal compatível. Os comentários indicam o resultado esperado. Os exemplos 201 de produto e pedido pressupõem um banco novo; se o ID gerado for diferente, substitua-o nos comandos seguintes.

```bash
# 200 — seis produtos e filtros
curl -i http://localhost:3000/api/produtos
curl -i 'http://localhost:3000/api/produtos?categoria=Bebidas&ativo=true'
curl -i http://localhost:3000/api/produtos/1
# 404
curl -i http://localhost:3000/api/produtos/99999
# 400 — campos faltantes
curl -i -X POST http://localhost:3000/api/produtos -H 'Content-Type: application/json' -d '{}'
# 409 — produto duplicado
curl -i -X POST http://localhost:3000/api/produtos -H 'Content-Type: application/json' -d '{"nome":"Café expresso","categoria":"Bebidas","preco":5,"estoque":10}'
# 201 — novo produto
curl -i -X POST http://localhost:3000/api/produtos -H 'Content-Type: application/json' -d '{"nome":"Chá","categoria":"Bebidas","preco":4.5,"estoque":10}'
# 200 — desativação
curl -i -X PUT http://localhost:3000/api/produtos/7 -H 'Content-Type: application/json' -d '{"ativo":false}'
# 204 — sem histórico
curl -i -X DELETE http://localhost:3000/api/produtos/7
# 409 — produto com histórico
curl -i -X DELETE http://localhost:3000/api/produtos/1
# 200 — paginação e join
curl -i 'http://localhost:3000/api/pedidos?limit=2&offset=0'
curl -i 'http://localhost:3000/api/pedidos?aluno_nome=Ana'
curl -i http://localhost:3000/api/pedidos/1
# 400 — produto inativo
curl -i -X POST http://localhost:3000/api/pedidos -H 'Content-Type: application/json' -d '{"aluno_nome":"Teste","produto_id":6,"quantidade":1}'
# 409 — estoque insuficiente
curl -i -X POST http://localhost:3000/api/pedidos -H 'Content-Type: application/json' -d '{"aluno_nome":"Teste","produto_id":1,"quantidade":999}'
# 201 — total deve ser 10, e estoque passa de 48 a 46
curl -i -X POST http://localhost:3000/api/pedidos -H 'Content-Type: application/json' -d '{"aluno_nome":"Joana","produto_id":1,"quantidade":2,"valor_total":0.01}'
curl -i http://localhost:3000/api/produtos/1
# 204 — estoque volta a 48
curl -i -X DELETE http://localhost:3000/api/pedidos/6
curl -i http://localhost:3000/api/produtos/1
# 200 — relatórios
curl -i http://localhost:3000/api/relatorios/vendas-por-categoria
curl -i http://localhost:3000/api/relatorios/top-produtos
curl -i 'http://localhost:3000/api/relatorios/faturamento?data_inicio=2026-11-20&data_fim=2026-11-24'
```

## Limites do projeto

A API foi construída para o escopo acadêmico do enunciado. Não inclui autenticação, cadastro separado de alunos ou histórico de cancelamentos, pois não foram definidos como recursos obrigatórios. O cancelamento remove o pedido e, portanto, ele deixa de contar nos relatórios.
