import{u as W,K as q,b as V,y as R,r as u,N as Q,k as X,j as e,I as y,G as Z,C as ee}from"./index-6h7MlgyS.js";import{c as te,M as B}from"./modelselect-DFznxbW-.js";const se=[{id:"claude",name:"Claude Code",proto:"/v1/messages",icon:"playground"},{id:"codex",name:"Codex CLI",proto:"/v1/responses",icon:"playground"},{id:"openai",name:"Cursor · Cline · opencode",proto:"/v1/chat/completions",icon:"integrations"},{id:"gemini",name:"Gemini CLI",proto:"/v1beta",icon:"playground"},{id:"curl",name:"curl / SDK",proto:"HTTP",icon:"send"}];function ne(t,c,o){return t==="windows"?`$env:${c} = "${o}"`:`export ${c}=${o}`}function ae(){const t=W(),{status:c}=q(),{config:o,models:d}=V(),[C,z]=R("clr.intTool","claude"),[g,H]=R("clr.intOS",/Win/i.test(navigator.userAgent)?"windows":"unix"),[,P]=R("clr.visitedIntegrations","0"),[N,I]=u.useState(""),[j,G]=u.useState(""),[$,U]=u.useState(""),[M,w]=u.useState(""),[m,O]=u.useState({state:"idle"});u.useEffect(()=>P("1"),[P]);const _=(c==null?void 0:c.listen)||(o==null?void 0:o.listen)||"",S=((o==null?void 0:o.public_url)||"").trim().replace(/\/+$/,"");u.useEffect(()=>{N||(S?I(S):_&&I(Q(_)))},[_,N,S]),u.useEffect(()=>{if(!$&&d.length){U(d[0].id);const s=d.find(h=>/haiku|mini|flash|small|lite/i.test(h.id));w((s||d[0]).id)}},[d,$]);const l=o==null?void 0:o.api_keys[0],v=(c==null?void 0:c.auth_required)??(o?o.api_keys.length>0:!0),k=u.useMemo(()=>j.trim()?{key:j.trim(),note:"",real:!0}:l?l.key.startsWith("env:")?{key:g==="windows"?`$env:${l.key.slice(4)}`:`$${l.key.slice(4)}`,note:t("int.envKey",{name:l.name,env:l.key.slice(4)}),real:!1}:X(l.key)?{key:"<YOUR_CLIROUTER_KEY>",note:t("int.maskedKey",{name:l.name}),real:!1}:{key:l.key,note:"",real:!0}:{key:v?"<YOUR_CLIROUTER_KEY>":"clirouter",note:v?"":t("int.noAuth"),real:!v},[j,l,v,t,g]),A=N.trim().replace(/\/+$/,""),a=/^https?:\/\//.test(A)?A:`http://${A||"127.0.0.1:8317"}`,i=k.key,n=$||"<model>",K=M||n,r=g==="windows",p=(s,h)=>ne(g,s,h),f=r?"`":"\\",Y={claude:[{title:r?"PowerShell":"Shell (macOS / Linux)",note:t("int.claudeShell"),code:[p("ANTHROPIC_BASE_URL",a),p("ANTHROPIC_AUTH_TOKEN",i),p("ANTHROPIC_MODEL",n),p("ANTHROPIC_DEFAULT_OPUS_MODEL",n),p("ANTHROPIC_DEFAULT_SONNET_MODEL",n),p("ANTHROPIC_DEFAULT_HAIKU_MODEL",K),"claude"].join(`
`)},{title:r?"%USERPROFILE%\\.claude\\settings.json":"~/.claude/settings.json",note:t("int.claudeSettings"),code:JSON.stringify({env:{ANTHROPIC_BASE_URL:a,ANTHROPIC_AUTH_TOKEN:i,ANTHROPIC_MODEL:n,ANTHROPIC_DEFAULT_OPUS_MODEL:n,ANTHROPIC_DEFAULT_SONNET_MODEL:n,ANTHROPIC_DEFAULT_HAIKU_MODEL:K}},null,2)}],codex:[{title:r?"%USERPROFILE%\\.codex\\config.toml":"~/.codex/config.toml",code:`model = "${n}"
model_provider = "clirouter"

[model_providers.clirouter]
name = "clirouter"
base_url = "${a}/v1"
env_key = "CLIROUTER_API_KEY"
wire_api = "responses"`},{title:r?"PowerShell":"Shell (macOS / Linux)",code:`${p("CLIROUTER_API_KEY",i)}
codex`}],openai:[{title:t("int.genericOpenAI"),note:t("int.openaiNote"),code:`Base URL:  ${a}/v1
API key:   ${i}
Model:     ${n}`},{title:"opencode — opencode.json",code:JSON.stringify({$schema:"https://opencode.ai/config.json",provider:{clirouter:{npm:"@ai-sdk/openai-compatible",name:"clirouter",options:{baseURL:`${a}/v1`,apiKey:i},models:Object.fromEntries((d.length?te(d).slice(0,8):[n]).map(s=>[s,{name:s}]))}}},null,2)},{title:"Continue — ~/.continue/config.yaml",code:`models:
  - name: clirouter ${n}
    provider: openai
    model: ${n}
    apiBase: ${a}/v1
    apiKey: ${i}`}],gemini:[{title:r?"PowerShell":"Shell (macOS / Linux)",note:t("int.geminiNote"),code:`${p("GOOGLE_GEMINI_BASE_URL",a)}
${p("GEMINI_API_KEY",i)}
gemini -m ${n}`}],curl:[{title:"POST /v1/chat/completions",code:r?`$body = @{
  model = "${n}"
  messages = @(@{ role = "user"; content = "Hello!" })
} | ConvertTo-Json -Depth 5
Invoke-RestMethod -Method Post -Uri "${a}/v1/chat/completions" ${f}
  -Headers @{ Authorization = "Bearer ${i}" } ${f}
  -ContentType "application/json" -Body $body`:`curl ${a}/v1/chat/completions \\
  -H "Authorization: Bearer ${i}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${n}",
    "stream": true,
    "messages": [{"role": "user", "content": "Hello!"}]
  }'`},{title:"POST /v1/messages",code:r?`$body = @{
  model = "${n}"
  max_tokens = 1024
  messages = @(@{ role = "user"; content = "Hello!" })
} | ConvertTo-Json -Depth 5
Invoke-RestMethod -Method Post -Uri "${a}/v1/messages" ${f}
  -Headers @{ "x-api-key" = "${i}"; "anthropic-version" = "2023-06-01" } ${f}
  -ContentType "application/json" -Body $body`:`curl ${a}/v1/messages \\
  -H "x-api-key: ${i}" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${n}",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "Hello!"}]
  }'`},{title:"Python — openai SDK",code:`from openai import OpenAI

client = OpenAI(base_url="${a}/v1", api_key="${i}")
r = client.chat.completions.create(
    model="${n}",
    messages=[{"role": "user", "content": "Hello!"}],
)
print(r.choices[0].message.content)`},{title:"GET /v1/models",code:`${r?"curl.exe":"curl"} ${a}/v1/models -H "Authorization: Bearer ${i}"`}]},J=async()=>{var h;O({state:"busy"});const s=performance.now();try{const T={};k.real&&(T.Authorization=`Bearer ${i}`);const L=await fetch("/v1/models",{headers:T}),b=await L.text();if(!L.ok){let F=b;try{const x=JSON.parse(b);F=((h=x==null?void 0:x.error)==null?void 0:h.message)||(x==null?void 0:x.error)||b}catch{}O({state:"err",msg:`HTTP ${L.status}: ${String(F).slice(0,200)}`});return}const E=JSON.parse(b);O({state:"ok",models:Array.isArray(E==null?void 0:E.data)?E.data.length:0,ms:performance.now()-s})}catch(T){O({state:"err",msg:T.message})}},D=v&&!k.real;return e.jsxs("div",{children:[e.jsxs("div",{className:"page-head",children:[e.jsxs("div",{className:"grow",children:[e.jsx("h1",{children:t("nav.integrations")}),e.jsx("div",{className:"desc",children:t("int.desc")})]}),e.jsxs("div",{className:"seg",role:"group","aria-label":t("int.os"),children:[e.jsx("button",{"aria-pressed":!r,onClick:()=>H("unix"),children:"macOS / Linux"}),e.jsx("button",{"aria-pressed":r,onClick:()=>H("windows"),children:"Windows"})]})]}),e.jsx("div",{className:"tool-grid",role:"tablist","aria-label":t("int.tool"),children:se.map(s=>e.jsxs("button",{role:"tab",className:"tool","aria-selected":C===s.id,onClick:()=>z(s.id),children:[e.jsxs("span",{className:"t-name",children:[e.jsx(y,{name:s.icon,size:14}),s.name]}),e.jsx("span",{className:"t-proto",children:s.proto})]},s.id))}),e.jsxs("section",{className:"card",style:{marginBottom:18},children:[e.jsxs("div",{className:"card-head",children:[e.jsx("h2",{className:"grow",children:t("int.params")}),e.jsxs("div",{className:"test-result",role:"status",children:[m.state==="ok"&&e.jsxs("span",{className:"badge ok",children:[e.jsx(y,{name:"check",size:12,strokeWidth:2.5}),t("int.testOk",{n:m.models,ms:Z(m.ms)})]}),m.state==="err"&&e.jsxs("span",{className:"badge err",title:m.msg,children:[e.jsx(y,{name:"alert",size:12}),t("int.testFail")]})]}),e.jsxs("button",{className:"btn sm",onClick:J,disabled:m.state==="busy"||D,title:D?t("int.testNeedKey"):void 0,children:[e.jsx(y,{name:"bolt",size:13}),m.state==="busy"?t("int.testing"):t("int.test")]})]}),e.jsxs("div",{className:"card-body grid-2",children:[e.jsxs("div",{className:"field",children:[e.jsx("label",{htmlFor:"int-host",children:t("int.host")}),e.jsx("input",{id:"int-host",className:"input mono",value:N,onChange:s=>I(s.target.value),"aria-describedby":"int-host-h"}),e.jsx("span",{className:"hint",id:"int-host-h",children:t("int.hostHint",{listen:_||"–"})})]}),e.jsxs("div",{className:"field",children:[e.jsx("label",{htmlFor:"int-key",children:t("int.key")}),e.jsx("input",{id:"int-key",className:"input mono",type:"password",autoComplete:"off",value:j,placeholder:l?l.name:t("int.keyPh"),onChange:s=>G(s.target.value),"aria-describedby":"int-key-h"}),e.jsx("span",{className:"hint",id:"int-key-h",children:k.note||t("int.keyHint")})]}),e.jsxs("div",{className:"field",children:[e.jsx("label",{htmlFor:"int-model",children:t("int.model")}),e.jsx(B,{id:"int-model",value:$,onChange:U,models:d,emptyLabel:t("int.noModels")})]}),C==="claude"&&e.jsxs("div",{className:"field",children:[e.jsx("label",{htmlFor:"int-fast",children:t("int.fastModel")}),e.jsx(B,{id:"int-fast",value:M,onChange:w,models:d,emptyLabel:t("int.noModels")})]})]}),m.state==="err"&&e.jsx("div",{style:{padding:"0 18px 18px"},children:e.jsxs("div",{className:"alert err",role:"alert",children:[e.jsx(y,{name:"alert",style:{flex:"none",marginTop:2}}),e.jsx("pre",{children:m.msg})]})})]}),e.jsx("div",{className:"stack",children:Y[C].map(s=>e.jsxs("div",{className:"snippet",children:[e.jsxs("div",{className:"snippet-head",children:[e.jsx(y,{name:s.title.includes("/")||s.title.includes("\\")||s.title.includes(".")?"edit":"playground",size:14,className:"faint"}),e.jsx("span",{className:"s-title grow ellipsis",children:s.title}),e.jsx(ee,{text:s.code,className:"btn xs"})]}),s.note&&e.jsx("p",{className:"snippet-note",children:s.note}),e.jsx("pre",{className:"code",tabIndex:0,"aria-label":s.title,children:s.code})]},s.title))})]})}export{ae as default};
