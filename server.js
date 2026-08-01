const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const HOST = '0.0.0.0';

// MIME 类型映射
const mimeTypes = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};

const server = http.createServer((req, res) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);

  // 处理根路径
  let filePath = req.url === '/' ? '/index.html' : req.url;

  // 移除查询字符串
  filePath = filePath.split('?')[0];

  // 构建完整文件路径
  const fullPath = path.join(__dirname, 'www', filePath);

  // 获取文件扩展名
  const ext = path.extname(fullPath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';

  // 读取文件
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // 文件不存在，返回 index.html（SPA 路由）
        fs.readFile(path.join(__dirname, 'www', 'index.html'), (err2, data2) => {
          if (err2) {
            res.writeHead(500);
            res.end('Server Error');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(data2);
        });
      } else {
        res.writeHead(500);
        res.end('Server Error');
      }
      return;
    }

    // 设置 CORS 头
    res.writeHead(200, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log('=================================');
  console.log('  Reviews 题库练习应用服务器');
  console.log('=================================');
  console.log('');
  console.log(`本地访问: http://localhost:${PORT}`);

  // 获取本机 IP 地址
  const os = require('os');
  const interfaces = os.networkInterfaces();
  console.log('');
  console.log('局域网访问地址:');

  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        console.log(`  http://${iface.address}:${PORT}`);
      }
    }
  }

  console.log('');
  console.log('公网访问需要:');
  console.log('  1. 配置路由器端口转发 (外部端口 -> 本机IP:3000)');
  console.log('  2. 或使用内网穿透工具 (如 ngrok, frp)');
  console.log('');
  console.log('按 Ctrl+C 停止服务器');
});
