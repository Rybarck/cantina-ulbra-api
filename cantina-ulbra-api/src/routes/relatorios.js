const router = require('express').Router();
const c = require('../controllers/relatorios');
router.get('/vendas-por-categoria',c.categorias);
router.get('/top-produtos',c.top);
router.get('/faturamento',c.faturamento);
module.exports = router;
