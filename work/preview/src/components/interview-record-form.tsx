'use client';

import type { ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { InterviewRow, InterviewSource } from '@/lib/course';

const tableClass = 'w-full border-collapse border border-border/70 text-sm';
const headerCellClass = 'border border-border/70 bg-paper-warm/60 px-3 py-2 text-left font-bold';
const labelCellClass = 'w-[25%] border border-border/70 bg-paper-warm/30 px-3 py-2 font-semibold';
const valueCellClass = 'border border-border/70 p-0 align-top';
const inputClass = 'min-h-10 rounded-none border-0 bg-transparent px-3 py-2 shadow-none focus-visible:ring-1';
const textareaClass = 'min-h-24 resize-y rounded-none border-0 bg-transparent px-3 py-2 leading-6 shadow-none focus-visible:ring-1';

function ChoiceGroup({ label, options, selected, onSelect }: {
  label: string;
  options: readonly string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-x-6 gap-y-2 px-3 py-2" role="group" aria-label={label}>
      {options.map(option => (
        <button
          key={option}
          type="button"
          aria-pressed={selected === option}
          onClick={() => onSelect(option)}
          className={`inline-flex items-center gap-2 text-sm ${selected === option ? 'font-bold text-foreground' : 'text-muted-foreground'}`}
        >
          <span aria-hidden="true">{selected === option ? '■' : '□'}</span>
          <span>{option}</span>
        </button>
      ))}
    </div>
  );
}

export function InterviewRecordForm({ topic, source, onPatch, onPatchRow, section }: {
  topic: string;
  source: InterviewSource;
  onPatch: (patch: Partial<InterviewSource>) => void;
  onPatchRow: (rowId: string, patch: Partial<InterviewRow>) => void;
  section: number;
}) {
  const rows = Array.from({ length: Math.max(10, source.rows.length) }, (_, index): InterviewRow => source.rows[index] ?? {
    id: `${source.key}-empty-${index}`,
    number: String(index + 1),
    question: '',
    quote: '',
    follow: '',
    verified: false,
  });
  const updateRow = (row: InterviewRow, index: number, patch: Partial<InterviewRow>) => {
    onPatchRow(row.id, { number: String(index + 1), ...patch });
  };
  const basicRows: Array<{ label: string; content: ReactNode }> = [
    { label: '受访者代号*', content: <Input aria-label="受访者代号" value={source.respondent} onChange={event => onPatch({ respondent: event.target.value })} className={inputClass} /> },
    { label: '访谈编号*', content: <Input aria-label="访谈编号" value={source.interviewNumber} onChange={event => onPatch({ interviewNumber: event.target.value })} className={inputClass} /> },
    { label: '身份或类别*', content: <Input aria-label="身份或类别" value={source.identity} onChange={event => onPatch({identity:event.target.value})} className={inputClass} /> },
    { label: '年龄段（选填）', content: <Input aria-label="年龄段" value={source.age} onChange={event => onPatch({age:event.target.value})} className={inputClass} /> },
    { label: '访谈时间*', content: <Input aria-label="访谈时间" type="text" value={source.date} onChange={event => onPatch({ date: event.target.value })} placeholder="如：2026-12-09 15:30—15:55" className={inputClass} /> },
    { label: '访谈地点*', content: <Input aria-label="访谈地点" value={source.location} onChange={event => onPatch({ location: event.target.value })} className={inputClass} /> },
    {
      label: '访谈方式',
      content: <ChoiceGroup label="访谈方式" options={['面谈', '线上', '电话']} selected={source.method === '面对面' ? '面谈' : source.method === '电话' ? '电话' : '线上'} onSelect={value => onPatch({ method: value === '面谈' ? '面对面' : value === '电话' ? '电话' : '视频' })} />,
    },
    {
      label: '是否录音*',
      content: <ChoiceGroup label="是否录音" options={['是', '否']} selected={source.recording} onSelect={value => onPatch({ recording: value as '是' | '否' })} />,
    },
    { label: '访谈人代号*', content: <Input placeholder="如 S01，不填姓名或学号" aria-label="访谈人" value={source.interviewer} onChange={event => onPatch({ interviewer: event.target.value })} className={inputClass} /> },
  ];

  const consentRows: Array<{ label: string; content: ReactNode }> = [
    {
      label: '已告知研究目的和用途',
      content: <ChoiceGroup label="已告知研究目的和用途" options={['是']} selected={source.purposeConsent ? '是' : ''} onSelect={() => onPatch({ purposeConsent: !source.purposeConsent })} />,
    },
    {
      label: '已说明匿名处理方式',
      content: <ChoiceGroup label="已说明匿名处理方式" options={['是']} selected={source.anonymousConsent ? '是' : ''} onSelect={() => onPatch({ anonymousConsent: !source.anonymousConsent })} />,
    },
    {
      label: '受访者同意录音',
      content: <ChoiceGroup label="受访者同意录音" options={['是', '否']} selected={source.recordingConsent} onSelect={value => onPatch({ recordingConsent: value as '是' | '否' })} />,
    },
    {
      label: '受访者知道可以拒绝或退出',
      content: <ChoiceGroup label="受访者知道可以拒绝或退出" options={['是']} selected={source.withdrawConsent ? '是' : ''} onSelect={() => onPatch({ withdrawConsent: !source.withdrawConsent })} />,
    },
  ];

  return (
    <div className="rounded-sm bg-card p-1 sm:p-3">
      <div className="mb-6 text-center">
        <h3 className="font-serif text-xl font-bold">{topic || '社会学访谈'}　访谈记录表</h3>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">实地采访时使用；带星号为必填栏目，所有信息使用代号，不填写真实姓名和学号</p>
      </div>

      {section === 1 && <section className="mb-6">
        <h4 className="mb-2 font-serif text-base font-bold">一、访谈基本信息</h4>
        <div className="overflow-x-auto">
          <table className={`${tableClass} record-pairs`}>
            <thead><tr><th className={headerCellClass}>项目</th><th className={headerCellClass}>内容</th></tr></thead>
            <tbody>{basicRows.map(row => <tr key={row.label}><th scope="row" className={labelCellClass}>{row.label}</th><td className={valueCellClass}>{row.content}</td></tr>)}</tbody>
          </table>
        </div>
      </section>}

      {section === 2 && <section className="mb-6">
        <h4 className="mb-2 font-serif text-base font-bold">二、知情同意确认</h4>
        <div className="overflow-x-auto">
          <table className={`${tableClass} record-pairs`}>
            <thead><tr><th className={headerCellClass}>确认事项</th><th className={headerCellClass}>勾选</th></tr></thead>
            <tbody>{consentRows.map(row => <tr key={row.label}><th scope="row" className={labelCellClass}>{row.label}</th><td className={valueCellClass}>{row.content}</td></tr>)}</tbody>
          </table>
        </div>
      </section>}

      {section === 3 && <section className="mb-6">
        <h4 className="mb-2 font-serif text-base font-bold">三、访谈记录</h4>
        <div className="overflow-x-auto">
          <table className={`${tableClass} quote-sheet`}>
            <thead><tr><th className={`${headerCellClass} w-14 text-center`}>题号</th><th className={`${headerCellClass} w-[30%]`}>问题</th><th className={`${headerCellClass} w-[38%]`}>受访者回答记录</th><th className={headerCellClass}>追问与现场备注</th></tr></thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.id}>
                  <th scope="row" className="border border-border/70 bg-paper-warm/30 px-2 py-3 text-center">{index + 1}</th>
                  <td className={valueCellClass}><Textarea aria-label={`第 ${index + 1} 题问题`} value={row.question} onChange={event => updateRow(row, index, { question: event.target.value })} className={textareaClass} /></td>
                  <td className={valueCellClass}>
                    <Textarea aria-label={`第 ${index + 1} 题受访者回答`} value={row.quote} onChange={event => updateRow(row, index, { quote: event.target.value })} className={textareaClass} />
                    <label className="flex items-center gap-2 border-t border-border/50 px-3 py-2 text-xs text-muted-foreground">
                      <Checkbox checked={row.verified} onCheckedChange={checked => updateRow(row, index, { verified: checked === true })} />
                      已与录音或现场笔记逐字核对
                    </label>
                  </td>
                  <td className={valueCellClass}><Textarea aria-label={`第 ${index + 1} 题追问与现场备注`} value={row.follow} onChange={event => updateRow(row, index, { follow: event.target.value })} className={textareaClass} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>}

      {section === 4 && <section>
        <h4 className="mb-2 font-serif text-base font-bold">四、访谈小结</h4>
        <div className="overflow-x-auto">
          <table className={`${tableClass} record-pairs`}>
            <thead><tr><th className={headerCellClass}>项目</th><th className={headerCellClass}>内容</th></tr></thead>
            <tbody>
              <tr><th scope="row" className={labelCellClass}>现场观察</th><td className={valueCellClass}><Textarea aria-label="现场观察" value={source.observation} onChange={event => onPatch({ observation: event.target.value })} className={textareaClass} /></td></tr>
              <tr><th scope="row" className={labelCellClass}>需要核实的事项</th><td className={valueCellClass}><Textarea aria-label="需要核实的事项" value={source.verify} onChange={event => onPatch({ verify: event.target.value })} className={textareaClass} /></td></tr>
              <tr><th scope="row" className={labelCellClass}>后续是否需要再联系</th><td className={valueCellClass}><Textarea aria-label="后续是否需要再联系" value={source.recontact} onChange={event => onPatch({ recontact: event.target.value })} className={textareaClass} /></td></tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">说明：记录空间不够时可另附页，并在对应题号标注；访谈结束后及时整理，录音与本表编号保持一致。</p>
      </section>}

      {section === 2 && <label className="mt-5 flex items-center gap-3 rounded-md bg-primary/5 p-3 text-sm font-semibold">
        <Checkbox checked={source.consent} onCheckedChange={checked => onPatch({ consent: checked === true })} />
        受访者已理解上述内容并同意参与本次访谈（系统引用前确认）
      </label>}
    </div>
  );
}
