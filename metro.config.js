const { getDefaultConfig } = require('expo/metro-config');
const http = require('node:http');

const config = getDefaultConfig(__dirname);

config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware) => {
    return (req, res, next) => {
      if (
        req.url &&
        (req.url.startsWith('/estacio-android/api/') ||
          req.url.startsWith('/estacio-android/api?') ||
          req.url === '/estacio-android/api')
      ) {
        // Responde pré-vôo CORS (OPTIONS) imediatamente
        if (req.method === 'OPTIONS') {
          res.writeHead(200, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers':
              'Content-Type, Authorization, X-Requested-With, expo-platform, ngrok-skip-browser-warning, bypass-tunnel-reminder',
            'Access-Control-Max-Age': '86400',
          });
          res.end();
          return;
        }

        const proxyHeaders = { ...req.headers };
        delete proxyHeaders['connection'];
        delete proxyHeaders['keep-alive'];
        delete proxyHeaders['transfer-encoding'];
        proxyHeaders.host = '127.0.0.1';

        const proxyReq = http.request(
          {
            hostname: '127.0.0.1',
            port: 80,
            path: req.url,
            method: req.method,
            headers: proxyHeaders,
            timeout: 10000,
          },
          (proxyRes) => {
            const resHeaders = { ...proxyRes.headers };
            delete resHeaders['connection'];
            delete resHeaders['keep-alive'];
            delete resHeaders['transfer-encoding'];
            resHeaders['access-control-allow-origin'] = '*';
            res.writeHead(proxyRes.statusCode || 500, resHeaders);
            proxyRes.pipe(res, { end: true });
          }
        );

        proxyReq.on('timeout', () => {
          proxyReq.destroy(new Error('Timeout ao conectar no Apache (porta 80)'));
        });

        proxyReq.on('error', (err) => {
          if (!res.headersSent) {
            res.writeHead(502, {
              'Content-Type': 'application/json; charset=UTF-8',
              'Access-Control-Allow-Origin': '*',
            });
          }
          res.end(
            JSON.stringify({
              success: false,
              message: `Erro ao conectar ao Apache/XAMPP na porta 80: ${err.message}`,
            })
          );
        });

        if (req.body) {
          const bodyData = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
          proxyReq.write(bodyData);
          proxyReq.end();
        } else {
          req.pipe(proxyReq, { end: true });
        }
        return;
      }

      return metroMiddleware(req, res, next);
    };
  },
};

module.exports = config;
