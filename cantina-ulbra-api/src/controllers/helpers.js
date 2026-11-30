class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };
// Todos os endpoints passam pelo mesmo try/catch para respostas consistentes.
const handle = fn => async (req, res) => {
  try { await fn(req, res); }
  catch (error) {
    if (error instanceof HttpError) return res.status(error.status).json({ erro: error.message });
    if (error.code && error.code.startsWith('SQLITE_CONSTRAINT') && /UNIQUE/.test(error.message)) {
      return res.status(409).json({ erro: 'Nome de produto já cadastrado.' });
    }
    console.error(error);
    return res.status(500).json({ erro: 'Erro interno do servidor.' });
  }
};
function id(value) {
  if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value)) || Number(value) < 1) fail(400, 'ID inválido.');
  return Number(value);
}
function text(value, max, name) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(400, `${name} deve conter de 1 a ${max} caracteres.`);
  return value.trim();
}
function integer(value, min, name) {
  if (!Number.isSafeInteger(value) || value < min || value > 2147483647) fail(400, `${name} deve ser um inteiro entre ${min} e 2147483647.`);
  return value;
}
function bodyObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Informe um objeto JSON.');
  return body;
}
const productJson = p => ({...p, ativo: Boolean(p.ativo)});
module.exports = { fail, handle, id, text, integer, bodyObject, productJson };
