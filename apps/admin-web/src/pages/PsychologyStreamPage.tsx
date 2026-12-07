import { useEffect, useMemo, useState } from "react";
import { StatCard } from "../components/StatCard";
import { deletePsychologyConversation, loadPsychologyFeed } from "../services/backendApi";
import type { PsychologyFeedData } from "../types/admin";

const HIDDEN_CONVERSATIONS_STORAGE_KEY = "elderguard.admin.hiddenConversationIds";

function moodLabel(mood: string) {
  switch (mood) {
    case "urgent":
      return "紧急";
    case "low":
      return "低落";
    case "anxious":
      return "焦虑";
    case "lonely":
      return "孤独";
    default:
      return "平稳";
  }
}

function modelLabel(usedFallback: boolean) {
  return usedFallback ? "规则兜底" : "DeepSeek";
}

function loadStringList(storageKey: string) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function PsychologyStreamPage() {
  const [data, setData] = useState<PsychologyFeedData | null>(null);
  const [updatedAt, setUpdatedAt] = useState("--");
  const [hiddenConversationIds, setHiddenConversationIds] = useState<string[]>(() =>
    typeof window === "undefined" ? [] : loadStringList(HIDDEN_CONVERSATIONS_STORAGE_KEY)
  );

  const refresh = async () => {
    const result = await loadPsychologyFeed();
    setData(result);
    setUpdatedAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
  };

  useEffect(() => {
    let active = true;

    const safeRefresh = async () => {
      try {
        const result = await loadPsychologyFeed();
        if (!active) {
          return;
        }
        setData(result);
        setUpdatedAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
      } catch (error) {
        console.error("Failed to load psychology feed", error);
      }
    };

    safeRefresh();
    const timer = window.setInterval(safeRefresh, 5000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        HIDDEN_CONVERSATIONS_STORAGE_KEY,
        JSON.stringify(hiddenConversationIds)
      );
    }
  }, [hiddenConversationIds]);

  const visibleConversations = useMemo(() => {
    return data?.conversations.filter((item) => !hiddenConversationIds.includes(item.id)) ?? [];
  }, [data, hiddenConversationIds]);

  const handleDeleteConversation = async (conversationId: string) => {
    setHiddenConversationIds((current) =>
      current.includes(conversationId) ? current : [...current, conversationId]
    );
    setData((current) =>
      current
        ? {
            ...current,
            conversations: current.conversations.filter((item) => item.id !== conversationId),
            stats: {
              total: current.conversations.filter((item) => item.id !== conversationId).length,
              highRisk: current.conversations.filter(
                (item) =>
                  item.id !== conversationId && (item.riskLevel === "L3" || item.riskLevel === "L4")
              ).length,
              deepseekUsed: current.conversations.filter(
                (item) => item.id !== conversationId && !item.usedFallback
              ).length,
              fallbackUsed: current.conversations.filter(
                (item) => item.id !== conversationId && item.usedFallback
              ).length
            }
          }
        : current
    );

    try {
      await deletePsychologyConversation(conversationId);
      await refresh();
    } catch (error) {
      console.error("Failed to delete psychology conversation", error);
    }
  };

  if (!data) {
    return (
      <section className="card">
        <h3 className="section-title">实时心理分析流</h3>
        <p>正在加载最新心理对话分析...</p>
      </section>
    );
  }

  return (
    <div className="grid">
      <section className="card">
        <h3 className="section-title">实时心理分析流</h3>
        <p className="kpi-footnote">
          所有老人端心理对话都会先进入这里。页面按 5 秒轮询刷新，普通对话保留分析记录，
          高风险对话会额外升级为正式预警。
        </p>
        <div className="status-rail">
          <div className="meta-pill">最近刷新 {updatedAt}</div>
          <div className="meta-pill">全部对话 {visibleConversations.length} 条</div>
          <div className="meta-pill">
            高风险{" "}
            {visibleConversations.filter((item) => item.riskLevel === "L3" || item.riskLevel === "L4")
              .length}{" "}
            条
          </div>
        </div>
      </section>

      <div className="grid cols-4">
        <StatCard
          title="心理对话总数"
          value={String(visibleConversations.length)}
          note="展示进入分析流的全部记录"
        />
        <StatCard
          title="高风险对话"
          value={String(
            visibleConversations.filter((item) => item.riskLevel === "L3" || item.riskLevel === "L4")
              .length
          )}
          note="L3 / L4 会同步进入正式预警"
        />
        <StatCard
          title="DeepSeek 分析"
          value={String(visibleConversations.filter((item) => !item.usedFallback).length)}
          note="成功调用大模型完成分析的记录数"
        />
        <StatCard
          title="规则兜底"
          value={String(visibleConversations.filter((item) => item.usedFallback).length)}
          note="大模型不可用时的本地规则分析数"
        />
      </div>

      <section className="card">
        <h3 className="section-title">分析时间流</h3>
        <div className="profile-list">
          {visibleConversations.length === 0 ? (
            <div className="list-item">
              <div>
                <strong>暂无新的心理对话</strong>
                <p>等待老人端发起心理对话后，这里会自动更新。</p>
              </div>
            </div>
          ) : (
            visibleConversations.map((item) => (
              <div key={item.id} className="list-item">
                <div>
                  <strong>
                    {item.elderName} · {item.riskLevel} · {moodLabel(item.mood)}
                  </strong>
                  <p>{item.familySummary}</p>
                  <span>老人摘要：{item.elderSummary}</span>
                  <div className="tag-row">
                    {item.keywords.map((keyword) => (
                      <span key={keyword} className="tag info">
                        {keyword}
                      </span>
                    ))}
                    <span className={`tag ${item.usedFallback ? "warning" : "success"}`}>
                      {modelLabel(item.usedFallback)}
                    </span>
                    <span className="tag info">{item.modelName}</span>
                    {item.alertId ? (
                      <span className="tag danger">已升级正式预警</span>
                    ) : (
                      <span className="tag success">仅分析记录</span>
                    )}
                  </div>
                </div>
                <div className="item-side">
                  <strong>{item.createdAt}</strong>
                  <span>{item.followUpFocus}</span>
                  <button
                    type="button"
                    className="danger-button"
                    onClick={() => handleDeleteConversation(item.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
