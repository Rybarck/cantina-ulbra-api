const express = require('express');
const app = express();
app.use(express.json({limit:'1mb'}));
app.use('/api/produtos',require('./routes/produtos'));
app.use('/api/pedidos',require('./routes/pedidos'));
app.use('/api/relatorios',require('./routes/relatorios'));
app.use((req,res) => res.status(404).json({erro:'Rota não encontrada.'}));
app.use((err,req,res,next) => {
  if (res.headersSent) return next(err);
  if (err.status === 400 || err.status === 413) return res.status(400).json({erro:'Corpo JSON inválido ou muito grande.'});
  console.error(err);
  res.status(500).json({erro:'Erro interno do servidor.'});
});
if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port,() => console.log(`Cantina ULBRA API: http://localhost:${port}`));
}
module.exports = app;
