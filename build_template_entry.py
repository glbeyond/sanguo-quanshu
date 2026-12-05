# -*- coding: utf-8 -*-
# 同一份数据生成 template_entry.md 与 template_entry.html（单文件、离线、可直接用于静态网页发布）
import html, re, os
OUT = os.path.dirname(os.path.abspath(__file__))
TITLE = "三国全书 · 通用资料录入模板"
SUB = "v0.1 草案 · 适用于任何来源层级（正史、注释、演义、民间、戏曲、游戏、影视、论文、网页、笔记）"
NOTE = "本页是模板设计，不录入任何资料正文。所有示例值均为占位，一律“待核对”；〔方括号〕表示待填或待核对，不得凭记忆补写引文、卷数、页码。"

# ---------------- 基础枚举 ----------------
LAYERS = [
 ("L1","原始史料","三国志正文、后汉书、资治通鉴、诏令奏表碑刻等","历史"),
 ("L2","注释与引文","裴松之注、注中所引佚书（须勾选“佚书引文”）","历史"),
 ("L3","后世文学与传说","三国演义、评书、戏曲曲艺、民间故事、地方传说","演义 / 民间 / 艺术"),
 ("L4","现代作品","影视、动漫、插画、游戏及其设定资料","艺术 / 游戏"),
 ("L5","现代研究与整理","论文专著、点校本、百科与网络文章、私人研究笔记","研究（逐条再判体系）"),
]
SYSTEMS = "历史 / 演义 / 民间 / 艺术 / 游戏 / 研究"
DIFFS = [
 ("基准","本栏作为比较起点（默认取成文最早或最接近事件的来源）","—"),
 ("一致","核心事实与基准栏相同（措辞不同不算差异）","可直接合并证据"),
 ("表述差异","事实相同，称谓、详略、措辞不同","记别名或备注"),
 ("改写","本栏改动了时间、地点、人物、过程或结果之一","必须写明“改了什么”"),
 ("增补","本栏新增了基准栏没有的情节或细节，且已有核对依据表明属后出创作","需填“核对范围与依据”"),
 ("无载","已查范围内未见记载；只表示“没查到”，不等于否定","必须写明查过哪些资料；不得直接写成增补"),
 ("省略","基准栏有载，本栏未载","记录即可"),
 ("归属转移","同一行为、言论或器物被归到另一个人或另一事件","两边各建记录并互相链接"),
 ("数量不一致","数字不同；先判断统计口径是否相同","数量记录必须带口径"),
 ("来源依赖","本栏引自或转述其他栏，不构成独立证据","同步填写“同源标记”"),
 ("待核对","默认值；尚未做核对","核对前不得升级为增补或否定"),
]
STATUS_K = "已知 / 推定 / 有争议 / 史料不详 / 尚未整理"
STATUS_R = "待审 / 通过 / 退回 / 存疑"

COMMON = [
 ("编号","●","永久公开编号，改名不变。真实库由系统分配；模板里用 XXX-DEMO-0001 占位","PER 人物 · FOR 势力 · OFF 官职 · EVT 事件 · LOC 地点 · OBJ 器物 · ALL 典故言论 · SRC 作品 · GAM 游戏 · DSP 争议"),
 ("名称 / 别名","●","标准名 + 字号、别称、旧称；每个称谓可单独带出处和适用时间",""),
 ("知识体系","●","本条断言属于哪套体系：历史 / 演义 / 民间 / 艺术 / 游戏 / 研究。按“这句话”判，不按“书名”判",""),
 ("来源层级","●","L1–L5 单选；L2 另勾“佚书引文”",""),
 ("出处","●","作品编号 · 版本 · 卷/篇/回 · 段落编号（TXT）· 页码（印刷页与扫描页分开）。网页写网址、获取日期、修订版本",""),
 ("时间","○","原文纪年 · 公元年 · 精度（日/月/年/约）· 是否推定。原文写“建安十三年”就原样存，再填公元年","人物生卒、事件起止、作品成书年代等按各类型专有字段填"),
 ("状态","●","知识状态：%s；审核状态：%s" % (STATUS_K, STATUS_R),""),
 ("同源标记","○","本条是否引自或转述别处：同源组编号 · 引自何处 · 是否独立来源。来源为 L2–L5 的引用型资料时必填",""),
]

A_SRC = "SRC-DEMO-0001《三国演义》· 毛本〔出版信息待填〕· 第一回 · TXT-DEMO-A-P〔段号〕· 页码〔待填〕"
B_SRC = "SRC-DEMO-0002《三国志》· 先主传〔卷次待核对〕· 底本〔待填〕· TXT-DEMO-B-P〔段号〕"

def cx(prefix, name, system="演义", layer="L3", src=A_SRC, time="原文纪年〔待录入〕· 公元〔待核对〕· 精度〔—〕· 推定〔待定〕", sg="SG-DEMO-0001 · 引自〔演义是否取材于 L1 某段，待考〕· 独立来源〔待定〕", num=None):
    return {
     "编号": num or f"{prefix}-DEMO-0001",
     "名称 / 别名": name,
     "知识体系": system,
     "来源层级": layer,
     "出处": src,
     "时间": time,
     "状态": "知识状态：尚未整理 · 审核状态：待审",
     "同源标记": sg,
    }

# ---------------- 10 种资料卡 ----------------
# fields: (名称, 必填, 说明, 示例)
CARDS = []
def card(**k): CARDS.append(k)

card(key="person", title="人物", prefix="PER", tk="TK-025/028/040/041",
 intro="同一个人在不同体系下是不同的“分身”（历史刘备、演义刘备……），挂在同一个统一入口下，彼此独立记录、互相链接。本卡录入的是“本批次来源里的这个人”。",
 common=cx("PER","刘备 〔字号、别名待核对〕"),
 fields=[
  ("姓名 / 字号 / 别名","●","标准名 + 字、号、乳名、尊称；每个称谓带出处","刘备；字〔玄德·待核对〕；别名〔待核对〕"),
  ("生卒","○","原样写来源所述，附精度；来源没写就写“来源未载”，不推算","〔本批次来源是否记载，待核对〕· 精度〔—〕"),
  ("籍贯","○","籍贯 ≠ 出生地；带时期的行政归属","〔涿郡涿县，待核对〕"),
  ("身份标签","○","多选标签，不排他：政治 / 军事 / 谋士 / 文化 / 技术 / 女性 / 无名人物等","〔宗室、义军首领，示例〕"),
  ("简介（带出处）","●","一两句，每句须能落到段落编号；不抄长段原文","〔一句话概述〕· 依据 TXT-DEMO-A-P〔段号〕"),
  ("原文评价","○","来源里别人对他的评价，原文引用只记段落编号","〔无 / 待填〕"),
 ],
 note="统一入口：UNI-DEMO-〔待定〕。同名同姓先走消歧（姓名字号、时代、籍贯、势力），疑似同人只建“候选”，不自动合并。",
 more=("本批次候选人物（以原文为准，先建红链接）","关羽、张飞、张角、张宝、张梁、刘焉、邹靖〔候选，是否出现待核对〕"),
 alt=[("示例 B（L1 · 历史分身）","PER-DEMO-0002 · 刘备 · 体系=历史 · L1 · 《三国志·先主传》〔卷次待核对〕· 籍贯与宗室出身〔待核对〕· 与 PER-DEMO-0001 同属统一入口 UNI-DEMO-〔待定〕")])

card(key="force", title="势力 / 组织", prefix="FOR", tk="TK-136/137/071",
 intro="势力、军事集团、官署、军队、联盟、起义队伍都放这里；家族不单独建档，作为人物关系记录。",
 common=cx("FOR","黄巾军 / 黄巾 〔别名待核对〕"),
 fields=[
  ("名称","●","正式名 + 简称 + 史料称谓","黄巾军〔待核对〕"),
  ("类型","●","十选一：正式王朝 / 独立政权 / 地方割据 / 诸侯集团 / 政治派系 / 军事集团 / 临时联盟 / 起义势力 / 周边政治实体 / 虚构势力","起义势力〔示例〕"),
  ("起止","○","起、止各带精度；未知写“未考”","起：约 184 年前后〔示例，待核对〕；止：〔待填〕"),
  ("前身 / 后继","○","链接到其他势力；政治继承、血缘继承分开记","〔待填〕"),
  ("领导者","○","链接人物，按时期分段记，不是一个固定名字","〔张角，链接 PER，待核对〕"),
  ("政治中心","○","都城、治所、驻地；不适用就写“不适用”","〔不适用 / 待核对〕"),
 ],
 more=("本批次候选","涿郡乡勇〔刘备等所募〕、幽州官军〔候选，待核对〕"))

card(key="office", title="官职爵位", prefix="OFF", tk="TK-047/011",
 intro="只存“官职这个东西”本身；谁在什么时候担任，放“履历记录”。",
 common=cx("OFF","太守 〔示例，待核对〕"),
 fields=[
  ("名称","●","官职、爵位、封号、谥号的标准名 + 别称","太守〔示例〕"),
  ("类别","●","官 / 爵 / 谥（必选一）","官"),
  ("所属政权","●","链接势力，随时代可变","东汉〔示例，待核对〕"),
  ("职责简述","○","一句话，带出处","〔待填〕"),
 ],
 more=("本批次候选","校尉、都尉〔候选，是否出现待核对〕"),
 alt=[("示例 B（L1）","OFF-DEMO-0002 · 〔先主传中提到的任官，名称待核对〕· 类别=官 · 体系=历史")])

card(key="event", title="事件（含战争）", prefix="EVT", tk="TK-065/094/095/084",
 intro="战争、战役、战斗、政治、外交、灾害、人事、个人事件统一为“事件”；战绩不另建类，只是“参与记录”的查询结果。",
 common=cx("EVT","桃园结义 〔别名待核对〕"),
 fields=[
  ("名称 / 别名","●","名称可由编辑概括，但要与来源原名区分并标注","桃园结义〔来源原名待核对〕"),
  ("类型","●","战争 / 战役 / 战斗 / 政治 / 外交 / 人事 / 经济 / 社会 / 灾害 / 文化 / 个人 等","个人事件〔示例〕"),
  ("上下级事件","○","上级、下级事件链接；战事建议只用战争/战役/战斗三级","上级：〔无〕"),
  ("起止时间","○","起、止各带“原文纪年 / 公元 / 精度 / 推定”","〔待录入〕"),
  ("地点","○","链接地点条目","〔桃园，链接 LOC，待核对〕"),
  ("结果","○","战事类取七值：胜利 / 失败 / 僵持 / 局部胜利 / 结果复杂 / 中止或未交战 / 无法确定；其他事件自由描述","〔三人结为异姓兄弟——本批次来源所述〕"),
  ("原因 / 影响","○","带出处；原因与影响分开写","〔待填〕"),
 ],
 more=("同批次另一条（战斗类示例）","EVT-DEMO-0002 · 与黄巾军交战〔涿郡一带〕· 类型=战斗 · 结果=胜利〔示例，待核对〕· 参与者见“参与记录”"),
 alt=[("示例 B（L1）","EVT-DEMO-0003 · 从军讨伐黄巾 · 体系=历史 · L1 · 《三国志·先主传》〔卷次待核对〕· 结果〔待核对〕")])

card(key="place", title="地点", prefix="LOC", tk="TK-125/126/129/130",
 intro="一个物理地点可以改名、换行政区；行政区和城址分开。位置不确定就老实写不确定，不编坐标。",
 common=cx("LOC","涿郡 / 涿县 〔待核对〕"),
 fields=[
  ("古名 / 别名","●","来源原样名称 + 异体字 + 后世称呼","涿郡；别：涿县〔待核对〕"),
  ("类型","●","州 / 郡 / 县 / 城 / 关 / 山 / 河 / 遗址 / 其他","郡〔示例〕"),
  ("所属行政区（带时期）","●","必须写“哪个时期”的上级","幽州〔东汉时期，待核对〕"),
  ("现代对应","○","现代行政区或位置，附依据","〔河北涿州一带，大致对应，待核对〕"),
  ("位置精度","●","明确 / 大致 / 待考 三选一","大致〔示例〕"),
  ("坐标","○","仅在精度为“明确”或有考证来源时填","〔不填：精度不足〕"),
 ],
 more=("本批次候选","桃园〔演义地点，是否有现实对应待核对〕、楼桑村〔候选，待核对〕"))

card(key="object", title="器物", prefix="OBJ", tk="TK-157/158/164",
 intro="兵器、坐骑、宝物、器械、生活用品合并为“器物”，用类型区分。“类型”（剑）和“具体器物”（某把剑）要分开。",
 common=cx("OBJ","青龙偃月刀 〔本批次是否出现待核对〕"),
 fields=[
  ("名称","●","来源原称 + 别名；以原文用字为准","青龙偃月刀〔原文称谓待核对〕"),
  ("类型","●","兵器 / 防具 / 坐骑 / 宝物 / 器械 / 生活器物 / 其他，可加子类","兵器·长兵器〔示例〕"),
  ("最早出处","○","当前已核验的最早记载；没核验就写“待考据”","〔待考据〕"),
  ("真实性","●","四选一：考古实物 / 文献记载 / 传说 / 虚构（文学器物）","虚构（文学器物）〔历史依据待核对〕"),
  ("外观描述（原文）","○","只记段落编号；需要引文时必须从原始资料复制，不凭记忆","TXT-DEMO-A-P〔段号〕；引文〔待录入〕"),
 ],
 more=("同批次候选","雌雄双股剑〔原文写作“雌雄一对剑”？待核对〕、丈八蛇矛〔原文称谓待核对〕"),
 note="器物“体系”字段用于区分文学器物与历史器物；持有者放“持有记录”，不写进本卡。")

card(key="lore", title="典故言论", prefix="ALL", tk="TK-171/172/173/174",
 intro="成语、典故、名言、诗文、谚语。一个典故涉及三个不同时间，不能混。",
 common=cx("ALL","桃园结义（典故）〔成语写法待核对〕"),
 fields=[
  ("名称","●","当前常用名 + 异称","桃园结义"),
  ("类型","●","成语 / 典故 / 名言 / 诗文 / 谚语 / 歇后语 / 民间故事","典故〔示例〕"),
  ("原文或故事","●","故事梗概；若收誓词/名句，只记段落编号，原文从资料复制","〔梗概待填〕；誓词原文〔待从来源录入〕"),
  ("最早可考出处","○","已核验的最早文献；未核验写“待考据”","〔待考据〕"),
  ("三个时间","●","故事发生时间 / 首次记载时间 / 固定名称形成时间；各写原文纪年与精度，未知写“未考”","发生〔演义设定，待核对〕/ 记载〔待考〕/ 名称成形〔待考〕"),
  ("版本差异","○","不同版本、不同作品里的差别，各带出处","〔毛本与其他版本，待核对〕"),
  ("误传标记","○","否 / 待定 / 是（并写明错在哪里）","待定"),
 ])

card(key="source", title="作品 / 文献", prefix="SRC", tk="TK-194/195/199/200/204",
 intro="所有来源——史书、注释、小说、论文、游戏、网页——都先在这里有一条“作品”，再有版本，再有段落。批次表单里选的就是它。",
 common=cx("SRC","三国演义",system="演义",layer="L3",
   src="（本条是来源作品自身；出处栏填书目或介绍性资料）",time="成书年代：〔待核对〕· 内容年代：〔待核对〕",
   sg="—（原创性来源）· 是否另有祖本〔待核对〕"),
 fields=[
  ("名称","●","正式名 + 简称 + 别名","三国演义"),
  ("类型 / 来源层级","●","史书 / 注释 / 小说 / 戏曲 / 论文 / 游戏 / 网页 / 笔记 …；层级 L1–L5","章回小说 / L3"),
  ("作者 / 注者","●","原作者、注者、编者、整理者分开写","〔通行署名与评改者，待核对〕"),
  ("成书年代与内容年代","○","“成书时间”和“所记述的历史时间”必须分开","成书〔待核对〕；内容〔约 184–280，待核对〕"),
  ("版本 / 底本","●","底本、整理本、出版信息；不知道写“版本不详”，不猜","毛本〔出版信息待填〕"),
  ("结构","○","卷 / 篇 / 章 / 回 / 节；段落编号规则","回目体〔回数待核对〕；段号 TXT-DEMO-A-P01…"),
  ("保存状态","●","完整 / 残缺 / 佚失（仅存引文）","完整"),
  ("版权","●","公有领域 / 受保护 / 开放许可 / 待查；原文与现代整理本分别写","〔原文：公有领域；整理本：待核查〕"),
 ],
 more=("同类示例条目","三国志（L1）· 裴松之注（L2）· 后汉书（L1）· 资治通鉴（L1）· 某游戏设定集（L4）· 某网页文章（L5）〔均为示例，待核对〕"),
 alt=[("示例 B（L1）","SRC-DEMO-0002 · 三国志 · 类型=史书 · L1 · 注者=〔裴松之，待核对〕· 版本〔待填〕 · 结构=卷/传")])

card(key="game", title="游戏条目", prefix="GAM", tk="TK-188/189/043",
 intro="只存“作品内部设定”，永远不进历史层；不同游戏、不同版本各建各的，不互相覆盖。",
 common=cx("GAM","某游戏 · 关羽 〔示例，待核对〕",system="游戏",layer="L4",
   src="SRC-DEMO-0003〔某游戏〕· 版本〔待填〕· 载体：游戏内 / 官方资料 / 玩家整理〔选一〕",
   time="发行时间〔待核对〕· 精度〔—〕",sg="SG-DEMO-0003 · 数据来源〔官方 / 导入表格〕· 独立来源〔待定〕"),
 fields=[
  ("游戏名及版本","●","游戏 + 具体版本；版本变更各自一条","〔游戏名〕· 〔版本〕"),
  ("对应人物","●","链接人物条目（体系=游戏的分身）","关羽 · PER-DEMO-0003〔示例〕"),
  ("属性 / 技能（原样）","●","按来源原样录入，不换算、不平均、不拿去评价历史人物","〔数值与技能名待导入〕"),
  ("来源","●","官方资料 / 玩家整理 / 数据表；写明获取方式与日期","〔待填〕"),
 ],
 note="游戏条目不能作为“基准栏”，只能作为并列栏参与对照。",
 alt=[("示例 C（L4 · 单独成批）","BAT-DEMO-C · 来源=某游戏设定表（L4）· 体系=游戏 · 抽取：GAM 条目若干 + 一条“来源对照”，不产生历史类条目")])

card(key="dispute", title="争议", prefix="DSP", tk="TK-282/283/284/287",
 intro="来源之间说法不同、且不能靠“版本/口径不同”解释掉时才建争议。争议是独立条目，可以长期开放，允许结论是“目前无法确定”。",
 common=cx("DSP","桃园结义是否史实",system="研究",layer="L5",
   src="争议自身由各说法的出处共同支撑（见下表“各说法”）",
   time="（按各说法分别标注）",sg="见各说法同源标记"),
 fields=[
  ("问题描述","●","一句话写清“争的是什么”","三人是否真有结义为兄弟这件事〔措辞待核对〕"),
  ("类型","●","身份 / 时间 / 地理 / 数量 / 人物关系 / 行为归属 / 战争结果 / 器物真实性 / 文献真实性 / 言论作品 / 历史因果 / 历史评价","人物关系争议〔示例〕"),
  ("各说法 + 出处","●","每个说法一行：说法、来源层级、出处、同源标记","见下表"),
  ("当前处理","●","并存 / 暂采某说（须写理由）/ 无法确定","并存，暂不采信任一说〔示例〕"),
  ("状态","●","开放 / 暂定 / 已结（可重开）","开放"),
 ],
 claims=[
  ("说法 A","L3","毛本第一回 · TXT-DEMO-A-P〔段号〕","三人结义为异姓兄弟〔摘要，待核对〕","独立〔待定〕"),
  ("说法 B","L1","《三国志》先主传 / 关羽传 / 张飞传〔卷次待核对〕","〔已查范围内未见结义记载；另有关系亲密一类记载，待核对〕","独立"),
  ("说法 C","L5","〔某网页或论文，待定〕","〔转述 A 或 B，待核对〕","来源依赖〔待定〕"),
 ],
 note="“无载”≠“虚构”：说法 B 目前只能记为“已查范围内未见”，要升级为“增补（后出创作）”，需要在“核对范围与依据”里写明查过哪些资料。")

# ---------------- 5 种关系记录 ----------------
TAIL = ["体系","层级","出处（段落）","状态","同源"]
TAIL_EX = ["演义","L3","TXT-DEMO-A-P〔段〕","尚未整理 / 待审","SG-DEMO-0001"]
RELS = [
 dict(name="通用陈述", tk="TK-029/030/031", use="任何“甲 — 关系 — 乙或某个值”：籍贯、字、父子、领导者、记载于……每一行是一条独立知识。",
  cols=["记录号","主体","关系（词表）","客体或值","限定（时间 · 地点 · 体系）"],
  rows=[["FACT-DEMO-0001","刘备","籍贯","涿郡涿县〔待核对〕","东汉时期〔待核对〕"],
        ["FACT-DEMO-0002","黄巾军","领导者","张角〔待核对〕","约 184 年前后〔待核对〕"],
        ["FACT-DEMO-0003","桃园结义（典故）","演绎自","〔L1 某段或“史无所本”，待考据〕","—"]],
  extra="关系词表先用 15–20 个：父/母/子/配偶/兄弟 · 效忠/任职/归降 · 参战/指挥/击败/斩杀/俘虏 · 籍贯/驻守/死于 · 记载于/引自 · 演绎自/改编自。"),
 dict(name="参与记录", tk="TK-053/070/086", use="人物或势力参与事件。战绩就是对它的统计：不单独存“战绩”。",
  cols=["记录号","事件","参与者","角色","功劳归属","结果"],
  rows=[["PAR-DEMO-0001","桃园结义","刘备 / 关羽 / 张飞〔待核对〕","〔参与者〕","不适用","〔见事件结果〕"],
        ["PAR-DEMO-0002","与黄巾军交战（涿郡）","刘备〔待核对〕","〔统帅 / 副将 / 谋士 / 参与，待核对〕","〔共同指挥，示例〕","胜利〔示例〕"]],
  extra="功劳归属五选一：个人直接完成 / 独立指挥完成 / 共同指挥完成 / 参与完成 / 间接促成。参战 ≠ 指挥 ≠ 亲手击杀。"),
 dict(name="履历记录", tk="TK-016/046/047", use="人物与势力、官职、主公之间随时间变化的关系；势力归属与官职任免都是它。",
  cols=["记录号","人物","对象（势力 / 官职 / 主公）","关系类型","起止"],
  rows=[["CAR-DEMO-0001","刘备","刘焉〔幽州太守，待核对〕","〔受募 / 效力，待核对〕","〔待填〕"],
        ["CAR-DEMO-0002","刘备","〔先主传所载任官，待核对〕","任职〔示例〕","〔待核对〕"]],
  extra="关系类型示例：任职 / 代理 / 兼任 / 效忠 / 归降 / 被迫归附 / 名义臣属。同一时期允许多条并存。"),
 dict(name="持有记录", tk="TK-060/162/165", use="器物在人物之间的流转：拥有、使用、赠予、夺取、遗失。",
  cols=["记录号","器物","人物","方式","时间"],
  rows=[["HLD-DEMO-0001","青龙偃月刀","关羽〔待核对〕","〔拥有 / 使用，待核对〕","〔待填〕"]],
  extra="拥有 ≠ 每场战斗都用。方式要区分所有者、实际持有者、使用者、保管者。"),
 dict(name="数量记录", tk="TK-073/085/276", use="兵力、人口、损失等一切数字。数字必须带统计口径。",
  cols=["记录号","对象","数字","统计口径","争议标记"],
  rows=[["QTY-DEMO-0001","涿郡乡勇人数〔示例〕","〔数字待从来源录入〕","宣称兵力〔名义 / 宣称 / 动员 / 实际参战〕","否〔待定〕"]],
  extra="不同口径的数字不能互相替代，不取平均，不自动取最大值。"),
]

# ---------------- 对照组 ----------------
CMP = [
 dict(id="CMP-DEMO-0001", obj="桃园结义是否见于各来源", cols=[
   ("L3","毛本第一回 · TXT-DEMO-A-P〔段〕","演义","〔三人结义的叙述摘要，待录入〕","基准","—","待核对"),
   ("L1","《三国志》先主传等〔卷次待核对〕","历史","〔已查范围内未见结义记载；另有“关系亲密”一类记载，待核对〕","无载〔预判〕","独立","待核对"),
   ("L5","〔某网页 / 论文，待定〕","研究","〔转述演义情节，待核对〕","来源依赖〔预判〕","引自 L3","待核对")],
   remark="此组基准栏取 L3，是因为问题是“演义说了什么、别处有没有”。基准栏可以任意选，选择理由记在备注。关联争议：DSP-DEMO-0001。"),
 dict(id="CMP-DEMO-0002", obj="刘备出身与籍贯", cols=[
   ("L1","《三国志》先主传〔卷次待核对〕","历史","〔籍贯与宗室出身，待核对〕","基准","—","待核对"),
   ("L3","毛本第一回 · TXT-DEMO-A-P〔段〕","演义","〔籍贯与宗室出身，待核对〕","一致〔预判〕","可能取材于 L1〔待考〕","待核对")],
   remark="一致时只合并证据，不增加新条目；同源标记记“可能取材”，不当作独立证据。"),
 dict(id="CMP-DEMO-0003", obj="参与黄巾战事的经过", cols=[
   ("L1","《三国志》先主传〔卷次待核对〕","历史","〔从军讨黄巾的记载，待核对〕","基准","—","待核对"),
   ("L3","毛本第一回 · TXT-DEMO-A-P〔段〕","演义","〔与黄巾军交战的叙述，待核对〕","改写〔预判〕：改了〔人物 / 经过 / 结果，待写明〕","可能取材于 L1","待核对"),
   ("L4","〔某游戏剧情或设定，待定〕","游戏","〔战役设定，待定〕","待核对","独立〔待定〕","待核对")],
   remark="“改写”必须写明改了什么；游戏栏只并列，不当基准。"),
 dict(id="CMP-DEMO-0004", obj="青龙偃月刀（器物）", cols=[
   ("L1","《三国志》关羽传等〔卷次待核对〕","历史","〔已查范围内未载此名，待核对〕","基准（无载）","—","待核对"),
   ("L3","毛本第一回〔本回是否出现待核对〕","演义","〔器物描述，待录入〕","无载〔预判，相对 L1〕","—","待核对"),
   ("L4","〔某游戏道具，待定〕","游戏","〔道具设定，待定〕","待核对","—","待核对")],
   remark="基准栏本身“无载”时，用来记录“已查范围”。真实性字段（OBJ）由此组结论支撑。"),
]

# ---------------- 批次表单与段落索引 ----------------
BATCH_GROUPS = [
 ("一 来源身份",[
   ("批次编号","●","BAT-DEMO-0001（系统生成）"),
   ("作品","●","选已有 SRC 条目，或新建（见“作品 / 文献”卡）"),
   ("来源类型","●","史书正文 / 注释 / 佚书引文 / 出土或碑刻 / 小说 / 戏曲曲艺 / 民间传说 / 影视 / 游戏 / 论文专著 / 点校整理本 / 百科网页 / 私人笔记"),
   ("来源层级","●","L1 – L5 单选；L2 另勾“佚书引文”"),
   ("默认知识体系","●","默认值，可被每个条目覆盖；混合资料（如网页文章）选“混合，逐段判定”"),
 ]),
 ("二 版本与载体",[
   ("版本 / 底本","●","底本与出版信息；不明写“版本不详”"),
   ("整理者 / 译者","○","现代点校、校注、白话译文必须写"),
   ("载体与获取","●","影印 / 电子文本 / 纸质 / 网页 / 游戏内 / 视频；获取方式、日期"),
   ("L0 原始资料引用","●","原文保存位置或文件指纹（SHA-256）；原文不抄进条目"),
 ]),
 ("三 范围与定位",[
   ("范围","●","卷 / 篇 / 回 / 节；网页写网址与修订版本；游戏写版本与菜单路径"),
   ("段落编号","●","按规则 TXT-<作品>-<版本>-<章回>-P<序号>；印刷页码与扫描页码分开记"),
 ]),
 ("四 权利",[
   ("版权状态","●","公有领域 / 受保护 / 开放许可（写协议）/ 待查"),
   ("可公开展示","●","是 / 否 / 仅摘要与链接"),
 ]),
 ("五 同源声明",[
   ("本来源声称引用自","○","作品 + 位置；没有就写“无”"),
   ("同源组","○","SG-xxxx；与已有来源同源时填同一组"),
 ]),
 ("六 提供人备注",[
   ("备注","○","为什么录这份、重点想看什么、已知问题、待办。自由文本，不进正式知识"),
 ]),
 ("七 处理设定",[
   ("录入范围","●","整篇 / 选段（写段号）"),
   ("是否混合体系","●","是则逐段判定体系，不整篇指定一个"),
   ("录入人 · 日期 · 批次状态","●","草稿 / 抽取中 / 待审 / 已提交"),
 ]),
]

BATCHES = [
 ("示例 A · L3","《三国演义》毛本 第一回",
  [("来源类型","小说（章回体）"),("层级 / 默认体系","L3 / 演义"),("作品","SRC-DEMO-0001《三国演义》"),("版本","毛本〔出版信息待填〕"),
   ("范围","第一回《宴桃园豪杰三结义 斩黄巾英雄首立功》，全回"),("段落编号","TXT-DEMO-A-P01 … P〔n〕"),
   ("版权","原文：公有领域〔待核对〕；整理本：〔待查〕"),("同源声明","可能取材于 L1，具体段落〔待考〕"),
   ("提供人备注","〔示例：本回用来测试“历史与演义并列”〕")]),
 ("示例 B · L1","《三国志·先主传》选段",
  [("来源类型","史书正文"),("层级 / 默认体系","L1 / 历史"),("作品","SRC-DEMO-0002《三国志》"),("版本","〔底本待填〕"),
   ("范围","先主传〔卷次待核对〕，选段 P01 – P〔n〕"),("段落编号","TXT-DEMO-B-P01 …"),
   ("版权","原文：公有领域；点校本：〔待查〕"),("同源声明","—（原始史料）"),
   ("提供人备注","〔示例：对照 A，看出身与黄巾战事〕")]),
 ("示例 C · L4","某游戏 · 人物设定表",
  [("来源类型","游戏设定"),("层级 / 默认体系","L4 / 游戏"),("作品","SRC-DEMO-0003〔某游戏〕"),("版本","〔游戏版本待填〕"),
   ("范围","〔人物条目 n 条〕，段落编号用条目序号"),("段落编号","TXT-DEMO-C-P01 …"),
   ("版权","〔游戏数据：受保护，仅内部使用〕"),("同源声明","数据表来源〔官方 / 玩家整理，待填〕"),
   ("提供人备注","〔示例：只入游戏层，不进历史层〕")]),
]

PARAS = [
 ("TXT-DEMO-A-P01","〔开篇议论〕","叙述 / 评论","—","〔示例分段，待按原文划分〕"),
 ("TXT-DEMO-A-P02","〔黄巾起事〕","叙述","FOR-DEMO-0001 黄巾军","段落类型取：史书记载 / 人物发言 / 引用其他文献 / 评论 / 假设"),
 ("TXT-DEMO-A-P03","〔榜文与人物出场〕","叙述 / 人物发言","PER-DEMO-0001 刘备；LOC-DEMO-0001 涿郡","〔待核对〕"),
 ("TXT-DEMO-A-P04","〔三人相遇〕","叙述","PER 关羽、张飞（候选）","〔待核对〕"),
 ("TXT-DEMO-A-P05","〔结义情节〕","叙述 / 人物发言","EVT-DEMO-0001 桃园结义；ALL-DEMO-0001","誓词不抄入，只记段号"),
 ("TXT-DEMO-A-P06","〔备办兵器〕","叙述","OBJ-DEMO-0001 青龙偃月刀（候选）等","〔待核对〕"),
 ("TXT-DEMO-A-P07","〔出战黄巾〕","叙述","EVT-DEMO-0002；PAR-DEMO-0002","〔待核对〕"),
 ("TXT-DEMO-B-P01","〔先主传：出身〕","史书记载","PER-DEMO-0002 刘备（历史）","示例 B，L1"),
 ("TXT-DEMO-B-P02","〔先主传：从军〕","史书记载","EVT-DEMO-0003；OFF-DEMO-0002；CAR-DEMO-0002","示例 B，L1"),
]

FLOW = [
 ("1 登记来源批次","填“录入批次表单”：作品、版本、层级、范围、版权、同源声明、提供人备注","批次编号"),
 ("2 保存原文并分段","原文存入 L0（文件指纹），按规则切段并编号；条目里只引段号，不抄长文","TXT 段落清单"),
 ("3 通读并标注段落性质","每段标：史书记载 / 人物发言 / 引用其他文献 / 评论 / 假设；混合资料逐段判体系","段落索引"),
 ("4 抽取资料条目","先实体（10 种卡），再记录（5 种表）。不确定写〔待核对〕，无依据的字段留空，不编","条目与记录草稿"),
 ("5 消歧与查重","先查已有编号：同名、别名、异体字；疑似同一实体只建“候选”，不自动合并；新实体建红链接","匹配结果"),
 ("6 建对照组","同一对象在不同来源层级的说法并列，标差异类型与同源关系","对照组"),
 ("7 处理争议","对照出现“说法不同且不能用口径解释”时建争议条目；允许“并存”","争议条目"),
 ("8 自检并提交","跑下面的自检清单；全部通过后状态设为“待审”，提交审核","待审批次"),
]

CHECK = [
 "每个条目与记录都有：出处、来源层级、知识体系、状态，缺一项不得提交。",
 "知识体系按“断言”判，不按书名判；网页、论文里的演义或游戏内容要拆出来单独标。",
 "不确定写〔待核对〕或把状态设为“史料不详 / 尚未整理”，不留空充数，也不估算。",
 "条目里不抄长段原文；需要引文时从 L0 复制并标段号，不凭记忆。",
 "演义情节、游戏数值不得写进历史分身；不同游戏、不同版本不互相覆盖。",
 "同名同姓只建候选，不自动合并；合并需人工确认并保留旧编号重定向。",
 "对照组差异类型默认“待核对”；“无载”必须写查过的范围，不得直接写成“增补”。",
 "数量记录必须带统计口径；不同口径不比较、不平均。",
 "引用型来源（L2–L5）必须填同源标记，避免把转述当成多份独立证据。",
 "地点位置不确定时精度写“待考”，不填坐标；古代长度、重量保留原始单位。",
]

IA = [
 ("入口层","录入批次表单","来源是谁、什么层级、哪一版、哪一段、谁提供、能否公开、是否同源"),
 ("定位层","段落索引","把原文切成可引用的段落；记录每段抽出了哪些条目"),
 ("条目层","10 种资料卡","人物 · 势力/组织 · 官职爵位 · 事件 · 地点 · 器物 · 典故言论 · 作品/文献 · 游戏条目 · 争议"),
 ("记录层","5 种关系记录表","通用陈述 · 参与 · 履历 · 持有 · 数量（战绩、家族、任免、流转都在这里）"),
 ("对照层","来源对照组","同一对象在不同层级来源里的并列比较，标差异类型"),
 ("治理层","争议 + 自检","说法冲突与提交前检查"),
]

# ---------------- 渲染辅助 ----------------
def e(s): return html.escape(s, quote=True)
def ph(s):  # 占位符高亮
    s = e(s)
    return re.sub(r'(〔[^〕]*〕)', r'<span class="ph">\1</span>', s)
def mdesc(s): return s.replace("|","\\|").replace("\n","<br>")

# ================= Markdown =================
def build_md():
    L=[]
    w=L.append
    w(f"# {TITLE}\n")
    w(f"> {SUB}\n>\n> ⚠ {NOTE}\n")
    w("## 0. 总览\n")
    w("**设计目标**：项目所有者每次告知一份资料的来源，就用同一套页面把它录成结构化条目；来源可以是任何层级。页面只做“资料维度”，不含时光机、地图、图谱、AI 等高阶功能。\n")
    w("### 0.1 信息架构（从上到下，一次录入走一遍）\n")
    w("| 层 | 内容 | 作用 |\n|---|---|---|")
    for a,b,c in IA: w(f"| {a} | {b} | {c} |")
    w("\n### 0.2 录入流程\n")
    w("| 步骤 | 做什么 | 产出 |\n|---|---|---|")
    for a,b,c in FLOW: w(f"| {a} | {mdesc(b)} | {c} |")
    w("\n### 0.3 来源层级与知识体系\n")
    w("| 层级 | 名称 | 例子 | 通常对应的体系 |\n|---|---|---|---|")
    for a,b,c,d in LAYERS: w(f"| {a} | {b} | {c} | {d} |")
    w(f"\n知识体系共六种：{SYSTEMS}。**层级说明“来源是什么”，体系说明“这句话属于哪个世界”；两者分别填。** 一份 L5 网络文章里可能同时有历史、演义、游戏三种内容，所以体系要逐条判。\n")
    w("### 0.4 通用字段（每个条目与记录都带）\n")
    w("| 字段 | 必填 | 说明 | 备注 |\n|---|---|---|---|")
    for a,b,c,d in COMMON: w(f"| {a} | {b} | {mdesc(c)} | {mdesc(d)} |")
    w("\n●必填　○选填。**一个条目卡 = “某个批次的某个来源里，关于这个对象的抽取记录”**；同一对象被多个批次提到时，各批次分别追加，靠编号匹配到同一个实体，不互相覆盖。\n")

    w("## 1. 录入批次表单（入口：本次录入的资料来源）\n")
    for g,rows in BATCH_GROUPS:
        w(f"**{g}**\n\n| 字段 | 必填 | 说明 |\n|---|---|---|")
        for a,b,c in rows: w(f"| {a} | {b} | {mdesc(c)} |")
        w("")
    w("### 1.1 三个不同层级的示例批次（示例值，待核对）\n")
    for tag,name,rows in BATCHES:
        w(f"**{tag}：{name}**\n\n| 字段 | 示例值 |\n|---|---|")
        for a,b in rows: w(f"| {a} | {b} |")
        w("")
    w("### 1.2 段落索引（示例）\n")
    w("| 段落编号 | 内容类型（占位，不录正文） | 段落性质 | 抽取出的条目 | 备注 |\n|---|---|---|---|---|")
    for r in PARAS: w("| "+" | ".join(mdesc(x) for x in r)+" |")
    w("")

    w("## 2. 资料条目卡片（10 种）\n")
    w("每张卡：先是 8 个通用字段，再是该类型的专有字段（严格对应资料维度清单）。示例值取自 示例 A（《三国演义》第一回），个别卡附 B/C 跨层示例。争议卡也在此列出。\n")
    for i,c in enumerate(CARDS,1):
        w(f"### 2.{i} {c['title']}（{c['prefix']}）· {c['tk']}\n")
        w(f"{c['intro']}\n")
        w("| 字段 | 必填 | 说明 | 示例值（待核对） |\n|---|---|---|---|")
        for a,b,cc,d in COMMON:
            w(f"| 〔通用〕{a} | {b} | {mdesc(cc)} | {mdesc(c['common'][a])} |")
        for a,b,cc,d in c["fields"]:
            w(f"| **{a}** | {b} | {mdesc(cc)} | {mdesc(d)} |")
        w("")
        if "claims" in c:
            w("**各说法（并列）**\n\n| 说法 | 层级 | 出处 | 摘要 | 同源 |\n|---|---|---|---|---|")
            for r in c["claims"]: w("| "+" | ".join(mdesc(x) for x in r)+" |")
            w("")
        if c.get("more"): w(f"- **{c['more'][0]}**：{c['more'][1]}")
        for a,b in c.get("alt",[]): w(f"- **{a}**：{b}")
        if c.get("note"): w(f"- 备注：{c['note']}")
        w("")

    w("## 3. 关系记录（5 种表）\n")
    w("每张表末尾都带同样 5 个尾字段：" + " · ".join(TAIL) + "。示例行的尾字段均为：" + " / ".join(TAIL_EX) + "。\n")
    for i,r in enumerate(RELS,1):
        w(f"### 3.{i} {r['name']} · {r['tk']}\n{r['use']}\n")
        cols=r["cols"]+TAIL
        w("| "+" | ".join(cols)+" |\n|"+"---|"*len(cols))
        for row in r["rows"]: w("| "+" | ".join(mdesc(x) for x in row+TAIL_EX)+" |")
        w("| 〔空行〕 | "+" | ".join("" for _ in cols[1:])+" |")
        w(f"\n{r['extra']}\n")

    w("## 4. 来源对照区（任意层级之间）\n")
    w("**对照组**：同一个对象或断言，在 N（≥2）个来源里的说法并列成 N 栏。每栏都有：层级 · 出处 · 体系 · 说法摘要 · 与基准栏的差异类型 · 同源关系 · 核对状态。基准栏由录入者选，并写理由；游戏栏、网页栏都可以并列，但不能当基准。\n")
    w("### 4.1 差异类型（相对基准栏）\n")
    w("| 类型 | 含义 | 要求 |\n|---|---|---|")
    for a,b,c in DIFFS: w(f"| {a} | {b} | {c} |")
    w("")
    for i,g in enumerate(CMP,1):
        w(f"### 4.{i+1} {g['id']} · {g['obj']}（示例，待核对）\n")
        w("| 栏 | 层级 | 出处 | 体系 | 说法摘要 | 与基准差异 | 同源 | 核对状态 |\n|---|---|---|---|---|---|---|---|")
        for j,c in enumerate(g["cols"],1):
            w(f"| {j} | {c[0]} | {mdesc(c[1])} | {c[2]} | {mdesc(c[3])} | {mdesc(c[4])} | {mdesc(c[5])} | {c[6]} |")
        w(f"\n{g['remark']}\n")

    w("## 5. 争议\n")
    w("见 2.10 争议卡。对照组里出现“说法不同且不能用口径或版本解释”时，建争议条目并把对应对照组编号写进“各说法”。\n")
    w("## 6. 提交前自检清单\n")
    for i,x in enumerate(CHECK,1): w(f"{i}. {x}")
    w("\n---\n*模板草稿 v0.1。字段来源：资料维度清单（10 种资料 + 5 种关系记录 + 来源层级 L1–L5）。所有示例值为占位，待核对。*")
    open(os.path.join(OUT,"template_entry.md"),"w",encoding="utf-8").write("\n".join(L))

# ================= HTML =================
CSS = """
:root{--bg:#f6f3ec;--card:#fffdf8;--ink:#2a2620;--sub:#6b6458;--line:#e2dccd;--accent:#8a3b2a;--l1:#2f6b4f;--l2:#1f6f78;--l3:#b5651d;--l4:#6a4c93;--l5:#5f6670;--ph:#fff1cf;--phb:#e7c36b}
@media(prefers-color-scheme:dark){:root{--bg:#171512;--card:#201d19;--ink:#ece6da;--sub:#a79f90;--line:#3a352d;--accent:#e0907c;--ph:#4a3d17;--phb:#8a7330}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.7 "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Noto Serif CJK SC",system-ui,sans-serif}
header{padding:28px 20px 18px;max-width:1120px;margin:0 auto}
h1{margin:0 0 4px;font-size:28px;letter-spacing:.04em}
.sub{color:var(--sub);margin:0 0 12px}
.warn{background:var(--ph);border:1px solid var(--phb);border-radius:8px;padding:10px 14px;font-size:14px}
nav{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(6px);border-bottom:1px solid var(--line)}
nav .in{max-width:1120px;margin:0 auto;padding:8px 20px;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:14px}
nav a{color:var(--accent);text-decoration:none}nav a:hover{text-decoration:underline}
nav label{margin-left:auto;color:var(--sub);cursor:pointer}
main{max-width:1120px;margin:0 auto;padding:8px 20px 60px}
h2{margin:36px 0 8px;font-size:21px;border-left:5px solid var(--accent);padding-left:10px}
h3{margin:22px 0 6px;font-size:17px}
p{margin:6px 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:14px 0;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.card>h3{margin-top:0;display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}
.pill{font-size:12px;border-radius:99px;padding:1px 9px;border:1px solid var(--line);color:var(--sub);background:transparent;white-space:nowrap}
.tag{font-size:12px;border-radius:5px;padding:1px 7px;color:#fff;white-space:nowrap}
.L1{background:var(--l1)}.L2{background:var(--l2)}.L3{background:var(--l3)}.L4{background:var(--l4)}.L5{background:var(--l5)}
.demo{margin-left:auto;font-size:12px;color:#8a5a00;background:var(--ph);border:1px dashed var(--phb);border-radius:5px;padding:1px 8px}
table{border-collapse:collapse;width:100%;font-size:13.5px;margin:8px 0}
th,td{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}
th{background:color-mix(in srgb,var(--card) 80%,var(--line));font-weight:600;white-space:nowrap}
.tw{overflow-x:auto}
tr.com td:first-child,tr.com td:nth-child(2){color:var(--sub)}
tr.com{background:color-mix(in srgb,var(--card) 92%,var(--line))}
td.req{text-align:center;color:var(--accent);width:34px}
.ph{background:var(--ph);border-bottom:1px dashed var(--phb);padding:0 2px;border-radius:3px}
.cols{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.col{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--card);border-top:4px solid var(--l5)}
.col.c-L1{border-top-color:var(--l1)}.col.c-L2{border-top-color:var(--l2)}.col.c-L3{border-top-color:var(--l3)}.col.c-L4{border-top-color:var(--l4)}.col.c-L5{border-top-color:var(--l5)}
.col .k{font-size:12px;color:var(--sub)}
.diff{display:inline-block;font-size:12px;border-radius:5px;padding:1px 8px;margin-top:6px;border:1px solid var(--line)}
.d-基准{background:#e7efe9;color:#244}.d-一致{background:#e1f0e4;color:#1d5a30}.d-无载{background:#fdeed0;color:#7a4d00}.d-改写,.d-增补{background:#fbe0d8;color:#8a2a14}.d-来源依赖{background:#e8e3f4;color:#47306e}.d-待核对{background:#eceae4;color:#555}.d-表述差异,.d-省略,.d-归属转移,.d-数量不一致{background:#e3ecf5;color:#244a70}
.flow{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));counter-reset:s}
.step{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px}
.step b{display:block;color:var(--accent)}
.step small{color:var(--sub)}
.ia{display:grid;grid-template-columns:90px 150px 1fr;gap:0;border:1px solid var(--line);border-radius:10px;overflow:hidden;font-size:14px}
.ia div{padding:7px 10px;border-bottom:1px solid var(--line);background:var(--card)}
.ia div.h{background:color-mix(in srgb,var(--card) 80%,var(--line));font-weight:600}
.ia div:nth-last-child(-n+3){border-bottom:0}
ol.chk{padding-left:22px}ol.chk li{margin:3px 0}
.more{font-size:13.5px;margin:4px 0}.more b{color:var(--accent)}
.note{font-size:13px;color:var(--sub);border-left:3px solid var(--line);padding-left:10px;margin:8px 0}
#hideex{position:absolute;opacity:0;pointer-events:none}
#hideex:checked ~ main .ex{visibility:hidden}
footer{max-width:1120px;margin:0 auto;padding:0 20px 40px;color:var(--sub);font-size:13px}
@media(max-width:720px){.ia{grid-template-columns:1fr}.ia div{border-bottom:1px solid var(--line)}}
@media print{nav,#hideex{display:none}body{background:#fff}.card{break-inside:avoid}}
"""

def layer_tag(l):
    return f'<span class="tag {l}">{l}</span>'

def build_html():
    H=[]; w=H.append
    w('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">')
    w(f'<title>{e(TITLE)}</title><meta name="description" content="三国全书通用资料录入模板：录入批次、资料条目卡、关系记录、来源对照"><style>{CSS}</style></head><body>')
    w('<input type="checkbox" id="hideex">')
    w(f'<header><h1>{e(TITLE)}</h1><p class="sub">{e(SUB)}</p><div class="warn">⚠ {ph(NOTE)}</div></header>')
    w('<nav><div class="in"><a href="#s0">总览与流程</a><a href="#s1">录入批次</a><a href="#s2">资料卡</a><a href="#s3">关系记录</a><a href="#s4">来源对照</a><a href="#s5">争议</a><a href="#s6">自检</a><label for="hideex" title="勾选后隐藏示例值，只看空白模板">☐ 隐藏示例值</label></div></nav><main>')

    # 0
    w('<h2 id="s0">0 总览与录入流程</h2>')
    w('<p>每次告知一份资料来源，就按下面的顺序走一遍：<b>先登记来源，再切段，再抽取条目与记录，再做来源对照，最后处理争议并自检。</b>来源可以是任何层级。</p>')
    w('<h3>信息架构</h3><div class="ia"><div class="h">层</div><div class="h">内容</div><div class="h">作用</div>')
    for a,b,c in IA: w(f'<div><b>{e(a)}</b></div><div>{e(b)}</div><div>{e(c)}</div>')
    w('</div>')
    w('<h3>录入流程（8 步）</h3><div class="flow">')
    for a,b,c in FLOW: w(f'<div class="step"><b>{e(a)}</b>{e(b)}<br><small>产出：{e(c)}</small></div>')
    w('</div>')
    w('<h3>来源层级（回答“这是什么来源”）与知识体系（回答“这句话属于哪个世界”）</h3><div class="tw"><table><tr><th>层级</th><th>名称</th><th>例子</th><th>通常对应的体系</th></tr>')
    for a,b,c,d in LAYERS: w(f'<tr><td>{layer_tag(a)}</td><td>{e(b)}</td><td>{e(c)}</td><td>{e(d)}</td></tr>')
    w(f'</table></div><p class="note">知识体系共六种：{e(SYSTEMS)}。层级与体系分别填。一份 L5 网络文章里可能同时有历史、演义、游戏三种内容，所以体系要<b>逐条</b>判，不能按书名整篇指定。</p>')
    w('<h3>通用字段（所有条目与记录都带）</h3><div class="tw"><table><tr><th>字段</th><th>必填</th><th>说明</th><th>备注</th></tr>')
    for a,b,c,d in COMMON: w(f'<tr><td><b>{e(a)}</b></td><td class="req">{b}</td><td>{ph(c)}</td><td>{e(d)}</td></tr>')
    w('</table></div><p class="note">●必填　○选填。一个条目卡 = “某个批次的某个来源里，关于这个对象的抽取记录”。同一对象被多个批次提到时，各批次分别追加，靠编号匹配到同一实体，不互相覆盖。</p>')

    # 1
    w('<h2 id="s1">1 录入批次表单：本次录入的资料来源</h2>')
    w('<div class="card"><h3>批次表单（空白模板）</h3><div class="tw"><table><tr><th>分组</th><th>字段</th><th>必填</th><th>说明</th></tr>')
    for g,rows in BATCH_GROUPS:
        for i,(a,b,c) in enumerate(rows):
            w(f'<tr>{"<td rowspan=%d><b>%s</b></td>"%(len(rows),e(g)) if i==0 else ""}<td>{e(a)}</td><td class="req">{b}</td><td>{e(c)}</td></tr>')
    w('</table></div></div>')
    w('<h3>三个不同层级的示例批次（示例值，待核对）</h3><div class="cols">')
    for tag,name,rows in BATCHES:
        lv=tag.split("·")[1].strip()
        w(f'<div class="col c-{lv}"><div class="k">{layer_tag(lv)} {e(tag)}</div><b>{e(name)}</b><table>')
        for a,b in rows: w(f'<tr><th>{e(a)}</th><td class="ex">{ph(b)}</td></tr>')
        w('</table></div>')
    w('</div>')
    w('<h3>段落索引（示例）</h3><div class="tw"><table><tr><th>段落编号</th><th>内容类型（占位，不录正文）</th><th>段落性质</th><th>抽取出的条目</th><th>备注</th></tr>')
    for r in PARAS:
        w('<tr>'+''.join(f'<td class="ex">{ph(x)}</td>' if i else f'<td>{e(x)}</td>' for i,x in enumerate(r))+'</tr>')
    w('</table></div>')

    # 2
    w('<h2 id="s2">2 资料条目卡片（10 种）</h2>')
    w('<p>每张卡先是 8 个通用字段（灰底），再是该类型专有字段。示例值取自示例 A（《三国演义》第一回），个别卡附 B/C 跨层级示例。</p>')
    for i,c in enumerate(CARDS,1):
        lvl=c["common"]["来源层级"].split()[0]
        w(f'<div class="card" id="c-{c["key"]}"><h3>2.{i} {e(c["title"])} <span class="pill">{c["prefix"]}</span> <span class="pill">{c["tk"]}</span> <span class="demo">示例值 · 待核对</span></h3>')
        w(f'<p>{e(c["intro"])}</p><div class="tw"><table><tr><th>字段</th><th>必填</th><th>说明</th><th>示例值</th></tr>')
        for a,b,cc,d in COMMON:
            v=c["common"][a]
            if a=="来源层级" and v in ("L1","L2","L3","L4","L5"): v_html=layer_tag(v)
            else: v_html=ph(v)
            w(f'<tr class="com"><td>通用 · {e(a)}</td><td class="req">{b}</td><td>{e(cc)}</td><td class="ex">{v_html}</td></tr>')
        for a,b,cc,d in c["fields"]:
            w(f'<tr><td><b>{e(a)}</b></td><td class="req">{b}</td><td>{e(cc)}</td><td class="ex">{ph(d)}</td></tr>')
        w('</table></div>')
        if "claims" in c:
            w('<p><b>各说法（并列）</b></p><div class="cols">')
            for r in c["claims"]:
                w(f'<div class="col c-{r[1]}"><div class="k">{e(r[0])} {layer_tag(r[1])}</div><div class="ex">{ph(r[2])}<br>{ph(r[3])}<br><small>同源：{ph(r[4])}</small></div></div>')
            w('</div>')
        if c.get("more"): w(f'<p class="more"><b>{e(c["more"][0])}：</b><span class="ex">{ph(c["more"][1])}</span></p>')
        for a,b in c.get("alt",[]): w(f'<p class="more"><b>{e(a)}：</b><span class="ex">{ph(b)}</span></p>')
        if c.get("note"): w(f'<p class="note">{ph(c["note"])}</p>')
        w('</div>')

    # 3
    w('<h2 id="s3">3 关系记录（5 种表）</h2>')
    w(f'<p>每张表末尾带同样的 5 个尾字段：{e(" · ".join(TAIL))}。</p>')
    for i,r in enumerate(RELS,1):
        cols=r["cols"]+TAIL
        w(f'<div class="card"><h3>3.{i} {e(r["name"])} <span class="pill">{r["tk"]}</span> <span class="demo">示例值 · 待核对</span></h3><p>{e(r["use"])}</p><div class="tw"><table><tr>'+''.join(f'<th>{e(x)}</th>' for x in cols)+'</tr>')
        for row in r["rows"]:
            w('<tr>'+''.join(f'<td class="ex">{ph(x)}</td>' for x in row+TAIL_EX)+'</tr>')
        w('<tr>'+''.join('<td>&nbsp;</td>' for _ in cols)+'</tr></table></div>')
        w(f'<p class="note">{e(r["extra"])}</p></div>')

    # 4
    w('<h2 id="s4">4 来源对照区（任意层级之间）</h2>')
    w('<p><b>对照组</b>：同一对象或断言在 N（≥2）个来源里的说法并列成 N 栏。每栏有：层级、出处、体系、说法摘要、与<b>基准栏</b>的差异类型、同源关系、核对状态。基准栏由录入者选并写理由；游戏栏、网页栏可以并列，但不能当基准。</p>')
    w('<h3>差异类型（相对基准栏）</h3><div class="tw"><table><tr><th>类型</th><th>含义</th><th>要求</th></tr>')
    for a,b,c in DIFFS: w(f'<tr><td><span class="diff d-{a}">{e(a)}</span></td><td>{e(b)}</td><td>{e(c)}</td></tr>')
    w('</table></div>')
    for g in CMP:
        w(f'<div class="card"><h3>{e(g["id"])} · {e(g["obj"])} <span class="demo">示例值 · 待核对</span></h3><div class="cols">')
        for j,c in enumerate(g["cols"],1):
            dkey=c[4].split("〔")[0].split("（")[0].strip()
            dkey="基准" if dkey.startswith("基准") else dkey
            w(f'<div class="col c-{c[0]}"><div class="k">栏 {j} · {layer_tag(c[0])} · 体系：{e(c[2])}</div><div class="ex"><b>出处</b>：{ph(c[1])}<br><b>说法</b>：{ph(c[3])}<br><span class="diff d-{e(dkey)}">{ph(c[4])}</span><br><small>同源：{ph(c[5])} · 核对：{e(c[6])}</small></div></div>')
        w(f'</div><p class="note">{ph(g["remark"])}</p></div>')

    # 5
    w('<h2 id="s5">5 争议</h2><p>争议卡见 <a href="#c-dispute" style="color:var(--accent)">2.10</a>。对照组里出现“说法不同且不能用口径或版本解释”时，建争议条目，并把对照组编号写进“各说法”。允许结论是“并存”或“目前无法确定”。</p>')
    w('<h2 id="s6">6 提交前自检清单</h2><div class="card"><ol class="chk">'+''.join(f'<li>{ph(x)}</li>' for x in CHECK)+'</ol></div></main>')
    w('<footer>模板草稿 v0.1 · 字段来源：资料维度清单（10 种资料 + 5 种关系记录 + 来源层级 L1–L5）· 所有示例值均为占位，待核对。</footer></body></html>')
    open(os.path.join(OUT,"template_entry.html"),"w",encoding="utf-8").write("".join(H))

build_md(); build_html()
print("ok")
