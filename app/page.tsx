"use client";

import { useEffect, useMemo, useState } from "react";

type Entry = {
  id: string;
  title: string;
  module: string;
  tags: string[];
  historicalPrototype: string;
  original: string;
  translation: string;
  logic: string;
  modernScene: string;
  steps: string;
  source: string;
  searchable: string;
};

type ImaNotice = {
  prompt: string;
  copied: boolean;
};

const ACCESS_CODE = "369";
const IMA_SHARE_URL = "https://ima.qq.com/wiki/?shareId=88cc07b3d264d31cdb4d41bafc74b48addb73e92f5ed521d43a4e0417fddf835";
const modules = ["全部", "识局", "自保", "借力", "站队", "用人", "成事", "退场", "守成", "翻盘"];
const featuredTitles = ["沛公处置子婴", "郭嘉谏曹操待刘备", "孙膑围魏救赵", "魏文侯礼贤"];
const quickThemes = ["新规难推", "人才去留", "坚持或止损", "关系修复", "应对挑战", "家庭沟通"];
const topicOptions = ["自动研判", "规则信任", "人才去留", "资源分配", "关系修复", "胜后处置", "风险判断", "其他"];
const directionOptions = ["不限", "稳健", "进取", "守势"];
const actionWindows = ["七日", "一月", "一季"];
const riskLevels = ["低", "中", "高"];

function normalize(text: string) {
  return text.toLocaleLowerCase().replace(/[“”‘’。、，；：？！「」『』（）()\s]/gu, "");
}

function queryTokens(text: string) {
  const normalized = normalize(text);
  const tokens = new Set<string>();
  for (let index = 0; index < normalized.length - 1; index += 1) tokens.add(normalized.slice(index, index + 2));
  for (let index = 0; index < normalized.length - 2; index += 1) tokens.add(normalized.slice(index, index + 3));
  return [...tokens];
}

function scoreEntry(entry: Entry, query: string) {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return 0;
  const title = normalize(entry.title);
  const tags = normalize(entry.tags.join(""));
  const modern = normalize(entry.modernScene);
  const logic = normalize(entry.logic);
  const steps = normalize(entry.steps);
  const body = normalize(entry.searchable);
  let score = 0;
  if (title.includes(normalizedQuery)) score += 14;
  if (tags.includes(normalizedQuery)) score += 10;
  if (modern.includes(normalizedQuery)) score += 7;
  if (body.includes(normalizedQuery)) score += 4;
  for (const token of queryTokens(query)) {
    if (title.includes(token)) score += 3.8;
    if (tags.includes(token)) score += 3.4;
    if (modern.includes(token)) score += 2.7;
    if (logic.includes(token)) score += 1.8;
    if (steps.includes(token)) score += 1.7;
  }
  return score;
}

async function copyPrompt(text: string) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.readOnly = true;
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  textarea.style.left = "0";
  textarea.style.width = "1px";
  textarea.style.height = "1px";
  textarea.style.padding = "0";
  textarea.style.border = "0";
  textarea.style.opacity = "0.01";
  textarea.style.fontSize = "16px";
  textarea.style.zIndex = "-1";
  document.body.appendChild(textarea);
  textarea.focus({ preventScroll: true });
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  document.body.removeChild(textarea);
  if (copied) return true;
  if (window.isSecureContext && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function EntryCard({ entry, rank }: { entry: Entry; rank: number }) {
  return (
    <article className="entry-card">
      <div className="entry-card-topline">
        <span className="entry-rank">{String(rank).padStart(2, "0")}</span>
        <span className="module-tag">{entry.module}</span>
        <span className="entry-source">{entry.source || "通鉴案例"}</span>
      </div>
      <h3>{entry.title}</h3>
      <div className="tag-row">{entry.tags.slice(0, 4).map((tag) => <span key={tag}>{tag}</span>)}</div>
      <p className="entry-scene">{entry.modernScene || "暂无场景描述"}</p>
      <div className="action-strip"><span>历史动作</span><p>{entry.steps || entry.logic || "暂无动作记录"}</p></div>
      <details>
        <summary>展开完整内容（原文、译文与分析）</summary>
        <div className="detail-copy">
          {entry.modernScene && <p><strong>场景描述</strong>{entry.modernScene}</p>}
          {entry.steps && <p><strong>历史动作</strong>{entry.steps}</p>}
          {entry.logic && <p><strong>决策逻辑</strong>{entry.logic}</p>}
          {entry.historicalPrototype && <p><strong>历史原型</strong>{entry.historicalPrototype}</p>}
          {entry.original && <p><strong>原文</strong>{entry.original}</p>}
          {entry.translation && <p><strong>译文</strong>{entry.translation}</p>}
          {entry.source && <p><strong>出处</strong>{entry.source}</p>}
        </div>
      </details>
    </article>
  );
}

export default function Home() {
  const [unlocked, setUnlocked] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [query, setQuery] = useState("");
  const [activeModule, setActiveModule] = useState("全部");
  const [quickTheme, setQuickTheme] = useState("");
  const [topic, setTopic] = useState("自动研判");
  const [customTopic, setCustomTopic] = useState("");
  const [direction, setDirection] = useState("不限");
  const [actionWindow, setActionWindow] = useState("七日");
  const [riskLevel, setRiskLevel] = useState("中");
  const [searchError, setSearchError] = useState("");
  const [imaNotice, setImaNotice] = useState<ImaNotice | null>(null);

  useEffect(() => {
    fetch("./data/entries.json").then((response) => response.json()).then((data: Entry[]) => setEntries(data)).catch(() => setEntries([]));
  }, []);

  const unlock = () => {
    if (code === ACCESS_CODE) {
      window.sessionStorage.setItem("tongjian-unlocked", "yes");
      setUnlocked(true);
      setError("");
    } else {
      setError("口令不正确，请再试一次");
      setCode("");
    }
  };

  const filteredEntries = useMemo(() => {
    const scoped = activeModule === "全部" ? entries : entries.filter((entry) => entry.module === activeModule);
    const scored = scoped.map((entry) => ({ entry, score: scoreEntry(entry, query) }));
    if (!query.trim()) {
      const featured = featuredTitles.map((title) => scoped.find((entry) => entry.title === title)).filter((entry): entry is Entry => Boolean(entry));
      const featuredIds = new Set(featured.map((entry) => entry.id));
      return [...featured, ...scoped.filter((entry) => !featuredIds.has(entry.id))];
    }
    return scored.filter((item) => item.score > 0).sort((a, b) => b.score - a.score).map((item) => item.entry);
  }, [activeModule, entries, query]);

  const moduleCounts = useMemo(() => Object.fromEntries(modules.slice(1).map((module) => [module, entries.filter((entry) => entry.module === module).length])), [entries]);

  const searchAnswer = async () => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setSearchError("先写下你正在迟疑的事，再开始搜索");
      return;
    }
    const resolvedTopic = topic === "自动研判" ? "自动研判（请从问题中提取主题）" : topic === "其他" ? customTopic.trim() || "其他（未填写具体主题）" : topic;
    const constrainedPrompt = [
      `我正在面对：${trimmedQuery}`,
      quickTheme && `场景线索：${quickTheme}`,
      `处境主题：${resolvedTopic}`,
      `处事倾向：${direction}`,
      `行动窗口：${actionWindow}`,
      `失误代价：${riskLevel}`,
      "请结合《资治通鉴》中的历史案例回答：先判断局面，再给出按先后顺序排列的下一步；如果条件不足，请明确指出不要贸然行动。",
    ].filter(Boolean).join("\n");
    let copied = false;
    try {
      copied = await copyPrompt(constrainedPrompt);
    } catch {
      copied = false;
    }
    setImaNotice({ prompt: constrainedPrompt, copied });
  };

  const copyAgain = async () => {
    if (!imaNotice) return;
    const copied = await copyPrompt(imaNotice.prompt);
    setImaNotice({ ...imaNotice, copied });
  };

  const goToIma = () => {
    window.location.assign(IMA_SHARE_URL);
  };

  if (!unlocked) {
    return (
      <main className="gate-page">
        <div className="gate-brand"><span className="seal">鉴</span><span>通鉴智鉴</span><em>HISTORY AS A MIRROR</em></div>
        <div className="gate-side-note">鉴<br />于往事<br /><br />有资<br />于治道</div>
        <section className="gate-card">
          <div className="gate-symbol">鉴</div>
          <p className="eyebrow">私人史鉴 · 入门有戒</p>
          <h1>以史为鉴，<br />照见当下。</h1>
          <p className="gate-intro">此处不论吉凶，不代你决断。只借千年史事，照一照眼前的处境与下一步。</p>
          <label htmlFor="access-code" className="code-label">⌑ 输入三位访问口令</label>
          <div className="code-row">
            <input id="access-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 3))} onKeyDown={(event) => event.key === "Enter" && unlock()} inputMode="numeric" autoComplete="one-time-code" maxLength={3} placeholder="·　·　·" aria-describedby="code-help" />
            <button type="button" onClick={unlock} aria-label="进入通鉴智鉴">→</button>
          </div>
          <p id="code-help" className="gate-help">本地口令校验，输入内容不会上传。</p>
          {error && <p className="gate-error" role="alert">{error}</p>}
        </section>
        <footer className="gate-footer">LOCAL ARCHIVE · PRIVATE BY DESIGN</footer>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="seal small">鉴</span><div><strong>通鉴智鉴</strong><span>以史为鉴 · 照见当下</span></div></div>
        <div className="topbar-note">司马光编年通史 · 柏杨译本蒸馏</div>
        <button type="button" className="lock-button" onClick={() => { window.sessionStorage.removeItem("tongjian-unlocked"); setUnlocked(false); }}>锁定</button>
      </header>
      <div className="app-content">
        <section className="main-column">
          <div className="hero-copy"><p className="eyebrow">写下你正在迟疑的事</p><h1>借千年一鉴，<br /><span>照眼前一步。</span></h1><p>从真实史事中，匹配相似处境、关键抉择与代价，给出一条能执行、能复核，也允许停止的下一步。</p></div>
          <div className="search-panel">
            <label htmlFor="search">我的疑问</label>
            <textarea id="search" className="question-input" value={query} onChange={(event) => { setQuery(event.target.value); setSearchError(""); }} placeholder="例如：我接手团队三个月，规定一直推不动。大家表面答应，实际仍按旧办法做。我担心强硬推进会失去信任，应该先从哪里入手？" maxLength={800} aria-label="输入你的疑问" />
            {searchError && <p className="search-error" role="alert">{searchError}</p>}
            <div className="question-meta"><span>建议 20–300 字 · 请勿填写密码等敏感信息</span><span>{query.length} / 800</span></div>
            <div className="constraint-intro"><span>没有头绪？借一问起笔</span></div>
            <div className="quick-themes">{quickThemes.map((theme) => <button key={theme} type="button" className={quickTheme === theme ? "quick-theme active" : "quick-theme"} onClick={() => { setQuickTheme(theme); if (!query.trim()) setQuery(theme); }}>{theme}</button>)}</div>
            <div className="constraint-divider" />
            <div className="constraint-fields">
              <label className="select-field" htmlFor="topic">处境主题 <small>自动研判也会参考文字线索</small><select id="topic" value={topic} onChange={(event) => { setTopic(event.target.value); if (event.target.value !== "其他") setCustomTopic(""); }}>{topicOptions.map((option) => <option key={option}>{option}</option>)}</select>{topic === "其他" && <input className="custom-topic-input" value={customTopic} onChange={(event) => setCustomTopic(event.target.value)} placeholder="请输入你要面对的困境主题" aria-label="自定义困境主题" />}</label>
              <div className="constraint-pair">
                <fieldset><legend>处事倾向</legend><div className="segmented-control">{directionOptions.map((option) => <button key={option} type="button" className={direction === option ? "segment active" : "segment"} onClick={() => setDirection(option)}>{option}</button>)}</div></fieldset>
                <fieldset><legend>行动窗口</legend><div className="segmented-control">{actionWindows.map((option) => <button key={option} type="button" className={actionWindow === option ? "segment active" : "segment"} onClick={() => setActionWindow(option)}>{option}</button>)}</div></fieldset>
              </div>
              <fieldset className="risk-field"><legend><span>失误代价</span><small>高风险会增加边界提示</small></legend><div className="segmented-control">{riskLevels.map((option) => <button key={option} type="button" className={riskLevel === option ? "segment active" : "segment"} onClick={() => setRiskLevel(option)}>{option}</button>)}</div></fieldset>
            </div>
            <button type="button" className="search-submit" onClick={searchAnswer}><span aria-hidden="true">✧</span> 检索史事，生成鉴言 <span aria-hidden="true">→</span></button>
          </div>
          <section className="module-filter" aria-label="按模块筛选"><div className="module-filter-heading"><span>九大模块</span><small>和历史案例一起浏览</small></div><nav>{modules.map((module) => <button key={module} type="button" className={activeModule === module ? "module-button active" : "module-button"} onClick={() => setActiveModule(module)}><span>{module}</span>{module !== "全部" && <small>{moduleCounts[module] ?? 0}</small>}</button>)}</nav></section>
          <div className="results-heading"><div><p className="eyebrow">{query ? "检索结果" : "全部案例"}</p><h2>{activeModule === "全部" ? "可供借鉴的历史动作" : `${activeModule} · 可供借鉴的历史动作`}</h2></div><span>{query ? `${filteredEntries.length} 条相近案例` : `${filteredEntries.length} 条案例`}</span></div>
          {query && filteredEntries.length === 0 ? <div className="empty-state"><span className="empty-seal">鉴</span><h3>本地历史案例暂无直接匹配</h3><p>点击“搜索答案”后，将直接进入 ima 知识库生成回答。</p></div> : <div className="entry-grid">{filteredEntries.map((entry, index) => <EntryCard key={entry.id} entry={entry} rank={index + 1} />)}</div>}
        </section>
        <aside className="stat-rail"><div className="vertical-mark">以史为鉴<br /><span>照见当下</span></div><div className="stat"><strong>294</strong><span>卷</span><small>司马光编年通史</small></div><div className="stat"><strong>1362</strong><span>年</span><small>上起战国 · 下迄五代</small></div><div className="stat"><strong>110</strong><span>则</span><small>独立深读历史案例</small></div></aside>
      </div>
      {imaNotice && <div className="ima-notice-backdrop">
        <section className="ima-notice" role="dialog" aria-modal="true" aria-labelledby="ima-notice-title">
          <div className={imaNotice.copied ? "ima-notice-symbol success" : "ima-notice-symbol warning"}>{imaNotice.copied ? "✓" : "!"}</div>
          <p className="eyebrow">即将前往 ima 知识库</p>
          <h2 id="ima-notice-title">{imaNotice.copied ? "问题已复制" : "自动复制未成功"}</h2>
          <p className="ima-notice-copy">{imaNotice.copied ? "问题已复制，可粘贴至 ima 知识库问答。" : "浏览器未允许自动复制，请先复制下方问题，再粘贴至 ima 知识库问答。"}</p>
          {!imaNotice.copied && <textarea className="copy-fallback" readOnly value={imaNotice.prompt} onFocus={(event) => event.currentTarget.select()} aria-label="待复制的问题" />}
          <div className="ima-notice-actions">
            <button type="button" className="ima-notice-secondary" onClick={() => setImaNotice(null)}>返回页面</button>
            {!imaNotice.copied && <button type="button" className="ima-notice-secondary" onClick={copyAgain}>重新复制</button>}
            <button type="button" className="ima-notice-primary" onClick={goToIma}>前往 ima 知识库 <span aria-hidden="true">→</span></button>
          </div>
        </section>
      </div>}
    </main>
  );
}
