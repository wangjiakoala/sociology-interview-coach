'use client';

import { useRef, useState } from 'react';
import { ArrowRight, CheckCheck, Download, FileUp, Plus, Save, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FieldNote, PageHeading } from '@/components/course-ui';
import { inputClass } from '@/components/form-controls';
import { InterviewRecordForm } from '@/components/interview-record-form';

import { makeId, type CourseState, type Evidence, type InterviewRow, type InterviewSource } from '@/lib/course';
import type { ImportedInterviewRecord } from '@/lib/interview-import';
import type { StateUpdater } from '@/lib/store';
import { downloadPost } from '@/lib/stream';

function rowsFromQuestions(state: CourseState): InterviewRow[] {
  const questions = state.questions;
  return Array.from({ length: Math.max(10, questions.length) }, (_, index) => ({
    id: makeId('row'),
    number: String(index + 1),
    question: questions[index] ?? '',
    quote: '',
    follow: '',
    verified: false,
  }));
}

function newSource(state: CourseState): InterviewSource {
  return {
    key: makeId('source'),
    name: `访谈记录 ${state.sources.length + 1}`,
    type: 'online',
    respondent: '',
    interviewNumber: `A${String(state.sources.length + 1).padStart(2, '0')}`,
    identity: '',
    age: '',
    date: '',
    location: state.venue,
    method: '面对面',
    recording: '否',
    recordingConsent: '否',
    interviewer: '',
    purposeConsent: false,
    anonymousConsent: false,
    withdrawConsent: false,
    consent: false,
    observation: '',
    verify: '',
    recontact: '',
    rows: rowsFromQuestions(state),
    raw: '',
    savedAt: '',
  };
}

function parseTranscript(raw: string, source: InterviewSource): InterviewRow[] {
  const lines = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const rows: InterviewRow[] = [];
  let question = '';
  for (const line of lines) {
    if (/^(问|Q|访谈者|采访者| interviewer)[:：\s]/i.test(line)) {
      question = line.replace(/^(问|Q|访谈者|采访者| interviewer)[:：\s]*/i, '');
    } else if (/^(答|A|受访者)[:：\s]/i.test(line)) {
      const quote = line.replace(/^(答|A|受访者)[:：\s]*/i, '');
      rows.push({ id: makeId('row'), number: String(rows.length + 1), question: question || `第 ${rows.length + 1} 问`, quote, follow: '', verified: false });
      question = '';
    }
  }
  if (!rows.length && raw.trim()) {
    return [{ id: makeId('row'), number: '1', question: '导入记录（请补充对应问题）', quote: raw.trim(), follow: '', verified: false }];
  }
  return rows.length ? rows : source.rows;
}

export function InterviewStep({ state, update, log, onNext, section, go }: {
  state: CourseState;
  update: (updater: StateUpdater) => void;
  log: (text: string) => void;
  onNext: (confirmed?: boolean) => void;
  section: number; go: (section:number)=>void;
}) {
  const [activeKey, setActiveKey] = useState(state.sources[0]?.key ?? '');
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const source = state.sources.find(item => item.key === activeKey) ?? state.sources[0];

  const replacing=useRef<InterviewSource | null>(null)
  function addSource(){
    const created=newSource(state)
    update(prev=>({...prev,sources:[...prev.sources,created]}))
    setActiveKey(created.key)
    go(1)
  }
  function pick(replace:InterviewSource|null=null){
    replacing.current=replace
    fileRef.current?.click()
  }
  function save(next:number){
    if(!source)return
    patchSource({savedAt:new Date().toISOString()})
    go(next)
  }

  function patchSource(patch: Partial<InterviewSource>) {
    if (!source) return;
    update(previous => ({
      ...previous,
      sources: previous.sources.map(item => item.key === source.key ? { ...item, ...patch } : item),
      ...(Object.keys(patch).some(k=>k!=='savedAt') && previous.records.some(r=>r.sourceKey===source.key) ? {
        records: previous.records.filter(r=>r.sourceKey!==source.key),
        reportStatus:'草稿' as const,
      } : {}),
    }));
  }

  function patchRow(rowId: string, patch: Partial<InterviewRow>) {
    if (!source) return;
    const rows = Array.from({ length: Math.max(10, source.rows.length) }, (_, index): InterviewRow => source.rows[index] ?? {
      id: `${source.key}-empty-${index}`,
      number: String(index + 1),
      question: '',
      quote: '',
      follow: '',
      verified: false,
    });
    patchSource({ rows: rows.map(row => row.id === rowId ? { ...row, ...patch, verified: patch.quote !== undefined || patch.question !== undefined ? false : (patch.verified ?? row.verified) } : row) });
  }

  function removeSource(key: string) {
    const target = state.sources.find(item => item.key === key);
    if (!target || !window.confirm(`删除“${target.name}”及其中已确认的原话？此操作不可撤销。`)) return;
    const remaining = state.sources.filter(item => item.key !== key);
    update(previous => ({
      ...previous,
      sources: remaining,
      records: previous.records.filter(record => record.sourceKey !== key),
      reportFileKeys: previous.reportFileKeys.filter(item => item !== key),
    }));
    setActiveKey(remaining[0]?.key ?? '');
  }

  async function importWord(file: File) {
    const replace=replacing.current
    if(replace&&!window.confirm('将替换当前记录并移除其已确认原话，是否继续？')){if(fileRef.current)fileRef.current.value='';return}
    setImporting(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/import', { method: 'POST', body: form });
      const result = await response.json() as {
        text?: string;
        name?: string;
        interview?: ImportedInterviewRecord;
        error?: string;
      };
      if (!response.ok || !result.text) throw new Error(result.error || '文档读取失败');

      const target = newSource(state);
      if(replace)target.key=replace.key;
      const rows: InterviewRow[] = result.interview
        ? result.interview.rows.map(row => ({ ...row, id: makeId('row'), verified: false }))
        : parseTranscript(result.text, target);
      const imported: InterviewSource = result.interview
        ? {
            ...target,
            ...result.interview,
            key: target.key,
            name: result.name || target.name,
            type: 'upload',
            rows,
            raw: result.text,
            savedAt: '',
          }
        : { ...target, type: 'upload', name: result.name || target.name, raw: result.text, rows, savedAt: '' };

      update(previous => ({
        ...previous,
        records: previous.records.filter(r=>r.sourceKey!==imported.key),
        sources: previous.sources.some(item => item.key === imported.key)
          ? previous.sources.map(item => item.key === imported.key ? imported : item)
          : [...previous.sources, imported],
      }));
      setActiveKey(imported.key);go(1);
      log(result.interview ? `按母版回填访谈记录：${result.name || file.name}` : `导入 Word 访谈记录：${result.name || file.name}`);
      toast.success(result.interview
        ? '已回填基本信息、知情同意、逐题回答与访谈小结，请逐项核对'
        : '文本已提取，请逐条核对原话后再确认引用');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function sourceValidationError(target: InterviewSource): string | null {
    const label = target.name || target.interviewNumber || target.respondent || '未命名访谈';
    if (!target.respondent.trim() || !target.date || !target.interviewNumber.trim()) {
      return `“${label}”缺少受访者代号、访谈编号或实际访谈日期。`;
    }
    if (!target.identity.trim() || !target.location.trim() || !target.interviewer.trim()) return '请填写身份或类别、访谈地点和访谈人代号。';
    if ([state.cover.name.trim(), state.cover.number.trim()].includes(target.interviewer.trim())) return '访谈人请使用代号，如 S01。';
    if (!target.purposeConsent || !target.anonymousConsent || !target.withdrawConsent || !target.consent) {
      return `“${label}”尚未逐项确认用途、匿名、退出权与最终知情同意。`;
    }
    if (target.recording === '是' && target.recordingConsent !== '是') {
      return `“${label}”包含录音，但尚未确认录音授权。`;
    }
    return null;
  }

  function validateCurrentSource(): boolean {
    if (!source) return false;
    const error = sourceValidationError(source);
    if (error) toast.error(error);
    return !error;
  }

  function buildEvidence(target: InterviewSource, rows: InterviewRow[]): Evidence[] {
    const stamp = target.date.replace(/\D/g, '').slice(0, 8);
    return rows.map((row, index) => ({
      citation: `${target.interviewNumber}-${stamp}-${String(row.number || index + 1).padStart(2, '0')}`,
      sourceKey: target.key,
      sourceName: target.name,
      respondent: target.respondent,
      identity: target.identity,
      age: target.age,
      method: target.method,
      interviewer: target.interviewer,
      location: target.location,
      date: target.date,
      question: row.question,
      quote: row.quote.trim(),
      follow: row.follow,
      consent: true,
    }));
  }

  function confirmEvidence() {
    if (!source || !validateCurrentSource()) return;
    const rows = source.rows.filter(row => row.verified && row.quote.trim());
    if (!rows.length) return toast.error('请至少勾选一条已逐字核对的原话。');
    const evidence = buildEvidence(source, rows);
    update(previous => ({
      ...previous,
      records: [...previous.records.filter(record => record.sourceKey !== source.key), ...evidence],
      reportFileKeys: previous.reportFileKeys.includes(source.key) ? previous.reportFileKeys : [...previous.reportFileKeys, source.key],
    }));
    log(`确认 ${evidence.length} 条可追溯访谈原话`);
    toast.success(`已确认 ${evidence.length} 条原话，可用于报告`);
  }

  function confirmAllAndFinish() {
    if (!source) return;

    const candidates = state.sources;
    for (const item of candidates) {
      const error = sourceValidationError(item);
      if (error) {
        setActiveKey(item.key);
        go(nextPart(item));toast.error(error);
        return;
      }
      if (!item.rows.some(row => row.quote.trim())) {
        setActiveKey(item.key);
        go(3);toast.error(`“${item.name || item.respondent || item.interviewNumber}”还没有填写受访者回答。`);
        return;
      }
    }
    if (!candidates.length) return toast.error('请先上传并保存至少一份访谈表单。');

    if(!window.confirm('确认已核对全部 '+candidates.length+' 份访谈的所有非空回答（含未勾选项），并将它们用于报告？'))return
    const confirmedAt = new Date().toISOString();
    const candidateKeys = candidates.map(item => item.key);
    const candidateKeySet = new Set(candidateKeys);
    const evidence = candidates.flatMap(item => buildEvidence(item, item.rows.filter(row => row.quote.trim())));
    const respondentCount = new Set(evidence.map(record => record.respondent)).size;
    update(previous => ({
      ...previous,
      sources: previous.sources.map(item => candidateKeySet.has(item.key) ? {
        ...item,
        savedAt: item.savedAt || confirmedAt,
        rows: item.rows.map(row => ({ ...row, verified: Boolean(row.quote.trim()) })),
      } : item),
      records: [...previous.records.filter(record => !candidateKeySet.has(record.sourceKey)), ...evidence],
      reportFileKeys: Array.from(new Set([...previous.reportFileKeys, ...candidateKeys])),
    }));
    log(`一键确认 ${candidates.length} 份访谈、${respondentCount} 位受访者的 ${evidence.length} 条原话并进入最终报告`);
    toast.success(`已确认 ${candidates.length} 份访谈、${respondentCount} 位受访者，正在进入最终报告与评价`);
    onNext(true);
  }

  async function exportRecordTemplate() {
    if (!source) return toast.error('请先新建并填写一份访谈记录。');
    setExporting(true);
    try {
      await downloadPost(
        '/api/export',
        { kind: 'record', state, sourceKey: source.key },
        `${source.respondent || source.interviewNumber || '访谈记录'}-访谈记录表.docx`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导出失败');
    } finally {
      setExporting(false);
    }
  }

  async function exportRecords() {
    setExporting(true);
    try {
      await downloadPost('/api/export', { kind: 'evidence', state }, `${state.topic || '社会学访谈'}-原话索引.docx`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导出失败');
    } finally {
      setExporting(false);
    }
  }


  const titles=['访谈清单','基本信息','知情同意','逐题原话','访谈小结','材料汇总']
  function nextPart(item:InterviewSource){
    if(!item.respondent.trim()||!item.date||!item.interviewNumber.trim()||!item.identity.trim()||!item.location.trim()||!item.interviewer.trim()||[state.cover.name.trim(),state.cover.number.trim()].includes(item.interviewer.trim()))return 1
    if(sourceValidationError(item))return 2
    if(!item.rows.some(r=>r.quote.trim())||item.rows.some(r=>r.quote.trim()&&!r.verified))return 3
    return 4
  }
  const choose=(item:InterviewSource,part:number)=>{setActiveKey(item.key);go(part)}
  const start=<div className="flex flex-wrap gap-2">
    <Button disabled={importing} onClick={()=>pick()}><FileUp/>{importing?'正在读取…':'上传访谈表'}</Button>
    <Button disabled={importing} variant="outline" onClick={addSource}><Plus/>新建访谈记录</Button>
  </div>
  const list=<div className="interviews">
    <div className="iv-top"><div><strong>{state.sources.length} 份记录　·　{state.records.length} 条已确认原话</strong>
    <p>{state.mode==='个人'?'个人访谈 2–3 人':'小组访谈 3–5 人'}，每位受访者单独填写一份。</p></div>{section===0&&start}</div>
    {state.sources.map((item,i)=>{
      const part=nextPart(item),answers=item.rows.filter(r=>r.quote.trim()),confirmed=state.records.filter(r=>r.sourceKey===item.key).length
      return <article key={item.key}>
        <div><strong>{item.respondent||'记录 '+(i+1)}</strong>　<span>{item.interviewNumber||'未填编号'}</span>
        <p>{item.name}　{item.date}</p></div>
        <div><span>{confirmed?'已确认 '+confirmed+' 条':part===1?'待补基本信息':part===2?'待核对同意':!answers.length?'待填原话':part===3?'待核对原话':'待汇总'}</span>
        <p>已核对 {answers.filter(r=>r.verified).length} / {answers.length} 条原话</p></div>
        <Button variant="outline" onClick={()=>choose(item,confirmed?1:part)}>{confirmed?'查看记录':'继续核对'}<ArrowRight/></Button>
        <details><summary>管理</summary><div className="iv-edit">
          <Input aria-label="记录名称" value={item.name} onChange={e=>update({sources:state.sources.map(x=>x.key===item.key?{...x,name:e.target.value}:x)})}/>
          <Button variant="outline" disabled={importing} onClick={()=>{setActiveKey(item.key);pick(item)}}>替换文件</Button>
          <Button variant="ghost" disabled={importing} onClick={()=>removeSource(item.key)}><Trash2/>删除记录</Button></div></details>
      </article>
    })}
  </div>
  return <>
    <PageHeading step={3} title={titles[section]} action={source&&<div className="flex flex-wrap gap-2">
      <Button variant="ghost" size="sm" onClick={exportRecordTemplate} disabled={exporting}><Download/>导出访谈记录表</Button>
      {section===5&&<Button variant="outline" disabled={!state.records.length} onClick={exportRecords}>导出原话索引</Button>}
    </div>}/>
    <input ref={fileRef} type="file" accept=".docx" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void importWord(f)}}/>
    {!source&&section!==5?<div className="iv-empty"><Upload/><h3>开始第一份访谈</h3><p>已有填写好的 Word 表格可上传 DOCX，也可以直接在线填写。</p>{start}</div>:section===0?<>
    {list}
    <div className="leaf-actions"><span>核对好各份访谈后，再统一选择报告材料。</span><Button onClick={()=>go(5)}>查看材料汇总<ArrowRight/></Button></div>
    </>:section===5?<>
    {list}
    <div className="iv-edit my-5">
      <Button variant="outline" onClick={()=>go(0)}>返回清单</Button>
      {source&&<Button variant={state.records.length?'outline':'default'} onClick={confirmAllAndFinish}><CheckCheck/>确认全部回答并进入报告</Button>}
      {!!state.records.length&&<Button onClick={()=>onNext()}>仅用已确认原话进入报告<ArrowRight/></Button>}
    </div>
          {state.records.length > 0 ? <section className="rounded-2xl border border-primary/20 bg-primary/5 p-5"><h3 className="font-serif text-2xl font-bold text-primary">已确认证据库 · {state.records.length} 条</h3><div className="mt-3 space-y-3">{state.records.slice().reverse().map(record => <blockquote key={`${record.sourceKey}-${record.citation}`} className="border-l-2 border-primary bg-card/70 p-3 text-sm leading-6"><p>“{record.quote}”</p><footer className="mt-2 text-xs text-muted-foreground">[{record.citation}] {record.respondent} · {record.date}</footer></blockquote>)}</div></section> : <FieldNote>尚未确认访谈原话。请在“逐题原话”中核对内容，或在这里完成整份确认。</FieldNote>}
    </>:source&&<>
    <div className="iv-switch"><label>当前访谈<select aria-label="切换访谈" value={source.key} onChange={e=>setActiveKey(e.target.value)}>{state.sources.map((x,i)=><option key={x.key} value={x.key}>{x.respondent||'记录 '+(i+1)} · {x.name}</option>)}</select></label><span>核对 {section} / 4</span></div>
    {state.records.some(r=>r.sourceKey===source.key)&&<FieldNote>报告保留上次确认的原话。修改材料后，请重新确认原话以更新报告。</FieldNote>}
    <InterviewRecordForm topic={state.topic} source={source} onPatch={patchSource} onPatchRow={patchRow} section={section}/>
    {section===3&&<>
            {source.raw && <details className="rounded-2xl border border-border p-4"><summary className="cursor-pointer text-sm font-semibold">查看上传文件的原始文本</summary><Textarea value={source.raw} onChange={event => patchSource({ raw: event.target.value })} rows={8} className={`${inputClass} mt-3`} /><Button variant="outline" size="sm" className="mt-2" onClick={() => patchSource({ rows: parseTranscript(source.raw, source) })}>按普通“问 / 答”文本重新识别</Button></details>}
      <Button variant="outline" onClick={confirmEvidence}><Save/>确认本份已勾选原话</Button></>}
    <div className="leaf-actions"><Button variant="ghost" onClick={()=>go(section-1)}>← {titles[section-1]}</Button>
      <Button onClick={()=>save(section===4?0:section+1)}>{section===4?'保存并返回清单':'保存并继续 · '+titles[section+1]}<ArrowRight/></Button></div>
    </>}
  </>
}
