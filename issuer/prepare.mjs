// The published starter is a generator. Stage its unmodified API sources outside
// node_modules for tsx, without running the scaffolder or creating wallet keys.
import { cpSync,rmSync } from 'node:fs'
const root='node_modules/@bsv/create-dpp-app/template'
rmSync('.engine',{recursive:true,force:true})
cpSync(root+'/apps/api/src','.engine/src',{recursive:true})
for (const name of ['LICENSE','PATENTS','NOTICE']) cpSync(root+'/'+name,'.engine/'+name)
