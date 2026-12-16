import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {getLlama,LlamaCompletion} from 'node-llama-cpp';
const llama=await getLlama({build:'never',gpu:'auto'});
const model=await llama.loadModel({modelPath:fileURLToPath(new URL('./qwen.gguf',import.meta.url))});
const context=await model.createContext({contextSize:16384});
const sequence=context.getSequence();
const generator=new LlamaCompletion({contextSequence:sequence});
let busy=false;
createServer(async(req,res)=>{
  const fail=(error,status=400)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify({error}))};
  if(req.headers.origin||req.headers.host!=='127.0.0.1:3191')return fail('本地调用限定',403);
  if(req.url==='/health')return res.end('qwen3-local');
  if(req.method!=='POST'||req.url!=='/coach'||req.headers['content-type']!=='application/json')return fail('请求无效');
  let raw='';req.setEncoding('utf8');
  for await(const part of req){raw+=part;if(raw.length>300000)return fail('请减少材料',413)}
  if(busy)return fail('助教正在处理另一条请求，请稍后再试。',429);
  busy=true;
  const abort=new AbortController();
  res.on('close',()=>abort.abort());
  const send=data=>res.write('data: '+JSON.stringify(data)+'\n\n');
  try{
    const {messages,mode}=JSON.parse(raw);
    const prompt=messages.map(m=>'<|im_start|>'+m.role+'\n'+m.content.replaceAll('<|','＜|')+'<|im_end|>\n').join('')+'<|im_start|>assistant\n<think>\n\n</think>\n\n';
    const tokens=model.tokenize(prompt,true);
    const maxTokens=Math.min(mode==='report'?6000:mode==='chat'?850:3000,context.contextSize-tokens.length-20);
    if(maxTokens<600)return fail('材料超过本地模型上下文，请减少引用材料或对话历史。',413);
    res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store'});
    await sequence.clearHistory();
    const result=await generator.generateCompletionWithMeta(tokens,{maxTokens,temperature:0.36,topP:0.85,signal:abort.signal,onTextChunk:content=>send({type:'delta',content}),customStopTriggers:['<|im_end|>','<|im_start|>']});
    send(result.metadata.stopReason==='maxTokens'?{type:'error',error:'回复达到本地模型长度限制，请缩短任务后重试。'}:{type:'done'});
    res.end();
  }catch{
    if(!res.headersSent)return fail('本地模型请求失败',500);
    if(!abort.signal.aborted){send({type:'error',error:'本地推理中断，请重试。'});res.end()}
  }finally{busy=false}
}).listen(3191,'127.0.0.1',()=>console.log('Qwen ready',llama.gpu));
