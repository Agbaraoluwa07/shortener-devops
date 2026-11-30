#!/bin/bash
const http = require('http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('App is running\n');
});

server.listen(8000, () => {
  console.log('Running on port 8000');
});

