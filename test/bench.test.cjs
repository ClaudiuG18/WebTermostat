const {test} = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {createBenchServer} = require("../scripts/bench-server.cjs");
const TOKEN = "synthetic-bench-token-only-0123456789";
async function listen(server,t) {
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  return "http://127.0.0.1:"+server.address().port;
}
test("bench proxy forwards only the permitted route and adds server-side token",async t=>{
  let seen=0;
  const backend = http.createServer((req,res)=>{
    seen++;
    assert.equal(req.url,"/api/server");
    assert.equal(req.headers.authorization,"Bearer "+TOKEN);
    res.writeHead(200,{"Content-Type":"application/json"});
    res.end(JSON.stringify({rooms:[]}));
  });
  const backendUrl=await listen(backend,t);
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"expo-bench-"));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  await fs.writeFile(path.join(root,"index.html"),"<html>Bench</html>");
  const server=createBenchServer({backendUrl,operatorToken:TOKEN,root});
  const base=await listen(server,t);
  assert.equal(await (await fetch(base+"/")).text(),"<html>Bench</html>");
  assert.equal((await fetch(base+"/settings/Test1")).status,200);
  const post= (route,headers={})=>fetch(base+route,{method:"POST",headers:{"Content-Type":"application/json",...headers},body:"{}"});
  const result=await post("/api/server");
  assert.equal(result.status,200); assert.deepEqual(await result.json(),{rooms:[]});
  assert.equal((await post("/api/server",{Origin:"https://other.invalid"})).status,403);
  assert.equal((await post("/api/server",{"Content-Type":"text/plain"})).status,415);
  assert.equal((await post("/api/esp")).status,404);
  assert.equal((await fetch(base+"/api/server")).status,405);
  assert.equal(seen,1);
});
test("bench refuses missing token and non-origin upstream",()=>{
  assert.throws(()=>createBenchServer({backendUrl:"http://localhost:8788",operatorToken:"",root:"dist"}));
  assert.throws(()=>createBenchServer({backendUrl:"http://localhost:8788/api/server",operatorToken:TOKEN,root:"dist"}));
});

test("history proxy permits only read-only history routes with server token",async t=>{
  const seen=[];
  const backend=http.createServer((req,res)=>{
    seen.push(req.url);
    assert.equal(req.method,"GET");
    assert.equal(req.headers.authorization,"Bearer "+TOKEN);
    res.writeHead(200,{"Content-Type":"application/json"});
    res.end(JSON.stringify({ok:true}));
  });
  const backendUrl=await listen(backend,t);
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"expo-history-"));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  await fs.writeFile(path.join(root,"index.html"),"<html>Bench</html>");
  const base=await listen(createBenchServer({backendUrl,operatorToken:TOKEN,root}),t);
  assert.equal((await fetch(base+"/history/Test1")).status,200);
  const query="?deviceId=Test1&from=1&to=2";
  assert.equal((await fetch(base+"/api/history"+query+"&limit=5000")).status,200);
  assert.equal((await fetch(base+"/api/history/daily"+query)).status,200);
  assert.equal((await fetch(base+"/api/history"+query,{method:"POST"})).status,405);
  assert.equal((await fetch(base+"/api/history"+query,{headers:{Origin:"https://other.invalid"}})).status,403);
  assert.equal((await fetch(base+"/api/history"+query+"&deviceId=Other")).status,400);
  assert.equal((await fetch(base+"/api/history"+query+"&redirect=http://example.invalid")).status,400);
  assert.equal((await fetch(base+"/api/commands"+query)).status,400);
  assert.deepEqual(seen,["/api/history"+query+"&limit=5000","/api/history/daily"+query]);
});

test("command history proxy is authenticated and read-only",async t=>{
  const seen=[];
  const backend=http.createServer((req,res)=>{
    seen.push(req.url);assert.equal(req.method,"GET");assert.equal(req.headers.authorization,"Bearer "+TOKEN);
    res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify({ok:true}));
  });
  const backendUrl=await listen(backend,t);
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"expo-commands-"));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  await fs.writeFile(path.join(root,"index.html"),"<html>Bench</html>");
  const base=await listen(createBenchServer({backendUrl,operatorToken:TOKEN,root}),t);
  assert.equal((await fetch(base+"/commands/Test1")).status,200);
  assert.equal((await fetch(base+"/api/commands?deviceId=Test1&limit=100")).status,200);
  assert.equal((await fetch(base+"/api/commands/test-command-1")).status,200);
  assert.equal((await fetch(base+"/api/commands/test-command-1?extra=1")).status,400);
  assert.equal((await fetch(base+"/api/commands/test-command-1",{method:"POST"})).status,405);
  assert.equal((await fetch(base+"/api/commands/test-command-1",{headers:{Origin:"https://other.invalid"}})).status,403);
  assert.equal((await fetch(base+"/api/commands/a%2Fb")).status,404);
  assert.deepEqual(seen,["/api/commands?deviceId=Test1&limit=100","/api/commands/test-command-1"]);
});
