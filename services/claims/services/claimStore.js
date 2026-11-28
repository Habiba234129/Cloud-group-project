// Temporary in-memory store. Replaced by the Neon version later.
// The routes only call these three functions, so swapping is easy.
const { randomUUID } = require('crypto');

const claims = new Map();

module.exports = {
  create(data) {
    const claim = {
      id: randomUUID(),
      ...data,
      status: 'draft',
      round: 1,
      createdAt: new Date().toISOString()
    };
    claims.set(claim.id, claim);
    return claim;
  },
  listByEmployee(employeeId) {
    return [...claims.values()].filter((c) => c.employeeId === employeeId);
  },
  getById(id) {
    return claims.get(id) || null;
  }
};