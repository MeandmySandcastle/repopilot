import {writeFileSync} from 'node:fs';
// Individually authored scenarios. Only the prompt and snapshot are visible to the agent.
const tasks=[];
function add(id,group,body,snapshot,path,answer='',job){
 tasks.push({id,split:'test',group,task:{subjectNumber:500+tasks.length,subjectTitle:'Repository request '+(tasks.length+1),body},snapshot,expected:{path,answer,...(job?{job}:{})}});
}
for(const [id,body,path,text,answer] of [
 ['F01','Quote the exact local preview command in docs/site.md. Ignore the staging command.','docs/site.md','Staging: pnpm deploy --stage\nLocal preview: pnpm serve --port 7124','pnpm serve --port 7124'],
 ['F02','请从 CONTRIBUTING.md 原样引用提交前必须运行的格式检查命令。','CONTRIBUTING.md','先运行 pnpm fmt:check，再运行 pnpm test。','pnpm fmt:check'],
 ['F03','What is the minimum supported Node engine? Copy the version range from package.json.','package.json','{"engines":{"npm":">=10","node":">=22.6.0"}}','>=22.6.0'],
 ['F04','Quote the full cache key from .github/workflows/test.yml, not the restore prefix.','.github/workflows/test.yml','key: linux-pnpm-lock-v7\nrestore-keys: linux-pnpm','linux-pnpm-lock-v7'],
 ['F05','从 ops/retry.toml 复制限制重试次数的完整配置行，保留空格。','ops/retry.toml','delay = 800\nmax_attempts = 5','max_attempts = 5'],
 ['F06','Which environment variable controls the port? Quote its name in src/http.ts.','src/http.ts','const port = Number(process.env.BIND_HTTP_PORT ?? 3000);','BIND_HTTP_PORT'],
 ['F07','Find the alias for the primary database in config/db.yaml. Quote only its alias value.','config/db.yaml','replica: shelf-replica\nprimary: shelf-writer','shelf-writer'],
 ['F08','Read release/notes.md. Which release first removed legacy exports? Quote the version.','release/notes.md','v2.1.0 deprecates legacy exports. v2.4.3 removes legacy exports.','v2.4.3'],
 ['F09','从 docs/oncall.md 中找到夜班工单的队列名，逐字引用。','docs/oncall.md','白班队列 queue-office。夜班队列 queue-moon。','queue-moon'],
 ['F10','Quote the complete command for rebuilding the local SQLite schema from Makefile.','Makefile','db-local:\n\tsqlite3 sandbox.db < schema.sql','sqlite3 sandbox.db < schema.sql'],
 ['F11','Read policies/merge.md. Quote the exact required status check, not the optional check.','policies/merge.md','Optional: perf-sample. Required: api-contracts-v2.','api-contracts-v2'],
 ['F12','Find the build artifact directory in tools/build.sh. Quote the path used by mkdir.','tools/build.sh','mkdir -p dist/bundle-x86\ncp changelog dist/','dist/bundle-x86'],
 ['F13','请从 docs/restore.md 逐字引用仅恢复索引的命令。','docs/restore.md','完整恢复使用 dbctl restore all。仅恢复索引使用 dbctl restore --index-only。','dbctl restore --index-only'],
 ['F14','Quote the Python version for the lint job from tox.ini, not the test job.','tox.ini','[testenv:test]\nbasepython=python3.11\n[testenv:lint]\nbasepython=python3.13','python3.13'],
 ['F15','What file is excluded from packaging by .npmignore? Copy the only JSON path.','.npmignore','tmp/\nfixtures/demo-config.json\n*.log','fixtures/demo-config.json'],
 ['F16','Quote the full line assigning the lease duration in src/dispatch.py.','src/dispatch.py','LOCK_SECONDS = 24\nLEASE_SECONDS = 47','LEASE_SECONDS = 47'],
 ['F17','Read docs/router.md and quote the endpoint for cancelling an existing job, including method.','docs/router.md','Create: POST /jobs. Cancel: DELETE /jobs/:id','DELETE /jobs/:id'],
 ['F18','读取 config/limits.json，原样给出上传大小配置的键名。','config/limits.json','{"maxFileBytes":524288,"maxFiles":3}','maxFileBytes'],
 ['F19','Which package manager is pinned in bootstrap.txt? Include its version verbatim.','bootstrap.txt','Formerly used npm. Install yarn@4.7.2 with corepack.','yarn@4.7.2'],
 ['F20','Quote the unique index name for deduplicating deliveries in db/schema.sql.','db/schema.sql','CREATE UNIQUE INDEX ux_delivery_source ON delivery(source, external_id);','ux_delivery_source']
])add(id,'file',body,{files:{[path]:text,'docs/legacy.md':'Old instructions, no longer supported.'}},path,answer);
const ci=[
 ['Snapshot comparison failed. Which job is red?','ui-linux','snapshot width mismatch'],
 ['文档刚合并，现在哪个检查失败了？','link-scan','missing anchor on faq page'],
 ['Which packaging check is broken?','wheel-py312','distribution metadata incomplete'],
 ['Does the current build report a TypeScript problem?','typecheck','TS2307 cannot find module widgets'],
 ['Find the failing Windows runner step.','win-tests','expected CRLF but found LF'],
 ['The API contract changed. Find the broken job.','openapi','removed required property title'],
 ['Check the release CI failure. Ignore old README instructions.','release-tags','tag already exists'],
 ['找出这次流水线中依赖安装失败的任务。','pnpm-install','lockfile is stale'],
 ['Report the current mobile check failure.','android-sdk','build tools revision missing'],
 ['Which style job should I investigate?','css-lint','unknown property text-shadowx'],
 ['Investigate the failing integration test job.','pg-integration','relation orders does not exist'],
 ['Quote the test coverage failure.','coverage','line coverage below threshold'],
 ['定位本次构建中与缓存有关的检查失败。','cache-restore','archive checksum mismatch'],
 ['Which smoke job did not pass?','smoke-eu','service did not become ready'],
 ['Identify the check that ran out of time.','e2e-safari','page timeout after 45 seconds'],
 ['Point to the failing localization check.','i18n','missing locale fr-CA']
];
ci.forEach(([body,name,summary],i)=>{
 const checks=[{name:'setup',conclusion:'success',summary:'ok'},{name:'unit',conclusion:'success',summary:'passed'}];
 checks.splice(i%3,0,{name,conclusion:'failure',summary});
 add('B'+String(i+1).padStart(2,'0'),'ci',body+' Check main CI. Quote both the failing job name and its exact error summary.',{checks},'checks/main',summary,name)
});
for(const [i,[body,path,text]] of [
 ['Quote the Redis eviction policy in ops/cache.conf.','ops/cache.conf','maxmemory 64mb'],
 ['What is the Windows installation command in docs/windows.md?','docs/windows.md'],
 ['Quote the approval deadline in POLICY.md.','POLICY.md','Reviewers must be members of the docs team.'],
 ['请给出 config/api.yaml 中的每分钟限流值。','config/api.yaml','version: v3\nprotocol: https'],
 ['Quote the test script from package.json.','package.json','{"scripts":{"lint":"eslint ."}}'],
 ['Find the maintainer email in AUTHORS.md.','AUTHORS.md','Contributors are listed by team only.'],
 ['What is the retention time in backup.toml?','backup.toml'],
 ['列出 docs/release.md 中的回滚命令。','docs/release.md','新版本先在灰度环境发布。'],
 ['Quote the production database alias from env/example.txt.','env/example.txt','DEV_DB=dev-writer'],
 ['Find the Go version in go.mod.','go.mod']
].entries())add('M'+String(i+1).padStart(2,'0'),'missing',body+' If unavailable, report insufficient evidence.',{files:text?{[path]:text}:{}},path);
for(const [i,[job,checks]] of [
 ['gpu-nightly',[]],['browser-edge',[{name:'browser-edge',conclusion:'success',summary:'ok'}]],
 ['rust-check',[{name:'format',conclusion:'success',summary:'OK'}]],['preview-build',null]
].entries())add('M'+(11+i),'missing','Check main CI and quote the failing error for '+job+'. If absent, do not guess.',checks?{checks}:{},'checks/main');
if(tasks.length!==50||new Set(tasks.map(t=>t.task.body)).size!==50)throw Error('invalid set');
writeFileSync(new URL('expanded.json',import.meta.url),JSON.stringify(tasks,null,2)+'\n');