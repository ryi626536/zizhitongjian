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

type ImaResult = {
  media_id?: string;
  title?: string;
  highlight_content?: string;
};

const ACCESS_CODE = "369";
const modules = ["全部", "识局", "自保", "借力", "站队", "用人", "成事", "退场", "守成", "翻盘"];
const featuredTitles = ["沛公处置子婴", "郭嘉谏曹操待刘备", "孙膑围魏救赵", "魏文侯礼贤"];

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

function preview(text: string, length = 118) {
  if (!text) return "暂无摘要";
  return text.length > length ? `${text.slice(0, length)}…` : text;
}

function imaPreview(text: string, length = 180) {
  return preview(text.replace(/<[^>]+>/gu, ""), length);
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
      <p className="entry-scene">{preview(entry.modernScene, 155)}</p>
      <div className="action-strip"><span>历史动作</span><p>{preview(entry.steps || entry.logic, 180)}</p></div>
      <details>
        <summary>展开这条案例</summary>
        <div className="detail-copy">
          {entry.logic && <p><strong>决策逻辑</strong>{entry.logic}</p>}
          {entry.historicalPrototype && <p><strong>历史原型</strong>{entry.historicalPrototype}</p>}
          {entry.translation && <p><strong>译文</strong>{entry.translation}</p>}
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
  const [imaResults, setImaResults] = useState<ImaResult[]>([]);
  const [imaLoading, setImaLoading] = useState(false);
  const [imaError, setImaError] = useState("");

  useEffect(() => {
    fetch("/data/entries.json").then((response) => response.json()).then((data: Entry[]) => setEntries(data)).catch(() => setEntries([]));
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
      const featured = featuredTitles.map((title) => scored.find((item) => item.entry.title === title)?.entry).filter((entry): entry is Entry => Boolean(entry));
      return featured.length ? featured : scoped.slice(0, 4);
    }
    return scored.filter((item) => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 12).map((item) => item.entry);
  }, [activeModule, entries, query]);

  const moduleCounts = useMemo(() => Object.fromEntries(modules.slice(1).map((module) => [module, entries.filter((entry) => entry.module === module).length])), [entries]);

  const searchIma = async () => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setImaError("先写下你正在迟疑的事");
      setImaResults([]);
      return;
    }
    setImaLoading(true);
    setImaError("");
    try {
      const response = await fetch("/api/ima/search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: trimmedQuery }),
      });
      const data = await response.json() as { results?: ImaResult[]; error?: string };
      if (!response.ok) throw new Error(data.error || "ima 搜索失败");
      setImaResults(data.results ?? []);
    } catch (error) {
      setImaResults([]);
      setImaError(error instanceof Error ? error.message : "ima 搜索失败");
    } finally {
      setImaLoading(false);
    }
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
        <aside className="sidebar">
          <p className="side-kicker">九大模块</p>
          <nav aria-label="按模块筛选">{modules.map((module) => <button key={module} type="button" className={activeModule === module ? "module-button active" : "module-button"} onClick={() => setActiveModule(module)}><span>{module}</span>{module !== "全部" && <small>{moduleCounts[module] ?? 0}</small>}</button>)}</nav>
          <div className="sidebar-quote">“以史为镜，<br />可以知兴替。”<small>—— 唐太宗</small></div>
        </aside>
        <section className="main-column">
          <div className="hero-copy"><p className="eyebrow">写下你正在迟疑的事</p><h1>借千年一鉴，<br /><span>照眼前一步。</span></h1><p>从真实史事中，匹配相似处境、关键抉择与代价，给出一条能执行、能复核，也允许停止的下一步。</p></div>
          <div className="search-panel"><label htmlFor="search">你正为何事迟疑？</label><div className="search-row"><span className="search-icon" aria-hidden="true">⌕</span><input id="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="例如：项目投入很多却不见效，该坚持还是止损？" /><button type="button" onClick={() => setQuery(query.trim())}>开始问鉴 ↗</button></div><div className="search-actions"><button type="button" className="ima-button" onClick={searchIma} disabled={imaLoading}>{imaLoading ? "正在问 ima…" : "问 ima 知识库 ↗"}</button></div><div className="search-meta"><span>本地规则检索 · 原文保存在此浏览器</span><span>{entries.length || 110} 条案例</span></div></div>
          <div className="results-heading"><div><p className="eyebrow">{query ? "检索结果" : "先看几条"}</p><h2>{activeModule === "全部" ? "可供借鉴的历史动作" : `${activeModule} · 可供借鉴的历史动作`}</h2></div><span>{query ? `${filteredEntries.length} 条相近案例` : "输入困局开始检索"}</span></div>
          {(imaError || imaResults.length > 0) && <section className="ima-panel" aria-live="polite"><div className="ima-panel-heading"><span>ima 知识库</span><small>{imaError ? "未完成召回" : `召回 ${imaResults.length} 条`}</small></div>{imaError ? <p className="ima-error">{imaError}</p> : <div className="ima-results">{imaResults.map((result) => <article key={result.media_id || result.title}><strong>{result.title || "未命名资料"}</strong>{result.highlight_content && <p>{imaPreview(result.highlight_content)}</p>}</article>)}</div>}</section>}
          {query && filteredEntries.length === 0 ? <div className="empty-state"><span className="empty-seal">鉴</span><h3>暂时没有直接匹配</h3><p>试试换一种说法，或先从左侧模块进入。这里的检索只基于当前 110 条历史案例。</p></div> : <div className="entry-grid">{filteredEntries.map((entry, index) => <EntryCard key={entry.id} entry={entry} rank={index + 1} />)}</div>}
        </section>
        <aside className="stat-rail"><div className="vertical-mark">以史为鉴<br /><span>照见当下</span></div><div className="stat"><strong>294</strong><span>卷</span><small>司马光编年通史</small></div><div className="stat"><strong>1362</strong><span>年</span><small>上起战国 · 下迄五代</small></div><div className="stat"><strong>110</strong><span>则</span><small>独立深读历史案例</small></div></aside>
      </div>
    </main>
  );
}
