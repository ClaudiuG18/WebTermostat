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
