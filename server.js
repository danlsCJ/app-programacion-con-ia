// server.js - AgendaPro con RBAC real para audit_logs
// Uso en cmd: node server.js  (en vez de npx json-server ...)
// CLIENTE -> GET /audit_logs = 403
// ADMIN    -> GET /audit_logs = 200
const jsonServer = require('json-server');
const server = jsonServer.create();
const router = jsonServer.router('mock-api/db.json');
const middlewares = jsonServer.defaults();

server.use(middlewares);
server.use(jsonServer.bodyParser);

// RBAC: solo ADMIN puede ver audit_logs
server.use((req, res, next) => {
    if (req.path === '/audit_logs' || req.path.startsWith('/audit_logs/')) {
        const role = (req.headers['x-user-role'] || '').toUpperCase();
        if (role !== 'ADMIN') {
            return res.status(403).json({
                error: { code: 'FORBIDDEN', message: 'No tienes permiso para hacer esta acción.' }
            });
        }
    }
    next();
});

server.use(router);
server.listen(3000, () => {
    console.log('AgendaPro API con RBAC en http://localhost:3000');
    console.log('CLIENTE -> GET /audit_logs = 403 | ADMIN -> GET /audit_logs = 200');
});
