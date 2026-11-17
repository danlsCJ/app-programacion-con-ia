export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.rol)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'No tienes permiso para hacer esta accion.'
        }
      });
    }
    next();
  };
}
