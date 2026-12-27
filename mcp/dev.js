// Local run: node dev.js  ->  http://localhost:8787/mcp   (LOCAL_DATA=../public uses the files in this repo)
import { readFileSync } from 'node:fs'
import http from 'node:http'
import handler from './api/mcp.js'
import { _setDB, build } from './lib/core.js'

const dir = process.env.LOCAL_DATA
if (dir) _setDB(build(...['courses', 'grades'].map((n) => JSON.parse(readFileSync(`${dir}/${n}.json`, 'utf8')))))
http.createServer(async (req, res) => {
  let s = ''
  for await (const c of req) s += c
  try { req.body = s ? JSON.parse(s) : undefined } catch (e) { req.body = undefined }
  res.status = (n) => { res.statusCode = n; return res }
  res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)) }
  handler(req, res)
}).listen(8787, () => console.log('http://localhost:8787/mcp'))
