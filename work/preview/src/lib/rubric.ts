import {LEARNING_EVALUATION_DIMENSIONS} from './course'

export const levels=['优秀','良好','合格','待改进'] as const
const standards = [
 ['范围明确，概念和进入途径清楚','问题可答，对象可达，概念联系略浅','经修改可做，范围仍需收窄','选题无法落地或仍预设结论'],
 ['问法中立，顺序自然，能深入追问','覆盖主要问题，个别问法可优化','题量达标，部分问题重复或封闭','核心问题缺失或诱导严重'],
 ['过程清楚，有针对性追问和调整','访谈完整，追问深度不均','完成访谈，过程可核查，追问有限','经核实未完成必要访谈'],
 ['原话、代号与语境准确对应','主要材料可核对，标记略有疏漏','基本可追溯，局部需整理','核心材料严重不符或无法对应'],
 ['发现有依据，概念准确，有独立解释和边界','主要发现成立，讨论或比较略浅','回答了问题，个别结论需补依据','核心内容缺失或结论与材料相反'],
 ['能解释修改取舍，反思具体，贡献清楚','落实主要反馈，有实质改动','完成主要环节，反思较简略','经核实关键任务未完成'],
]
export const rubric=LEARNING_EVALUATION_DIMENSIONS.map((d,i)=>({...d, standards:standards[i]}))
export function levelGuide(i:number){
 return levels.map((level,j)=>level+' · '+standards[i][j]).join('\n')
}
