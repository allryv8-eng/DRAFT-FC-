const {createServer}=require('http');const next=require('next');const {Server}=require('socket.io');const G=require('./game');
const dev=process.env.NODE_ENV!=='production';const app=next({dev});const h=app.getRequestHandler();const port=process.env.PORT||3000;
app.prepare().then(()=>{const srv=createServer((q,s)=>h(q,s));const io=new Server(srv);G.init(io);io.on('connection',G.handle);
srv.listen(port,'0.0.0.0',()=>console.log('Rodando em http://localhost:'+port))});
