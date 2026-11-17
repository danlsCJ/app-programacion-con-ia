function errorHandler(err, req, res, next) {
  console.error('[Backend Error]:', err);

  const statusCode = err.statusCode || 500;
  const errorCode = err.code || (statusCode === 500 ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST');
  const message =
    err.message || 'Ocurrió un error interno en el servidor. Inténtalo de nuevo.';

  res.status(statusCode).json({
    error: {
      code: errorCode,
      message
    }
  });
}

module.exports = errorHandler;
