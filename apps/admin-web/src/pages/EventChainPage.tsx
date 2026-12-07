import { useEffect, useState } from 'react';
import { fetchJson } from '../services/backendApi';

interface ScamEvent {
  id: string;
  elderId: string;
  type: string;
  source: string;
  weight: number;
  metadata: Record<string, any>;
  timestamp: string;
  index?: number;
  cumulativeScore?: number;
  timeLabel?: string;
}

interface ChainResult {
  hasChain: boolean;
  totalScore: number;
  level: string;
  eventCount: number;
}

interface ChainConfig {
  weights: Record<string, number>;
  threshold: number;
  windowHours: number;
}

interface ChainData {
  elderId: string;
  config: ChainConfig;
  chainResult: ChainResult;
  timeline: ScamEvent[];
  threshold: number;
  windowHours: number;
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  'unknown_call': '未知来电',
  'open_bank_app': '打开银行App',
  'verification_hit': '核验命中'
};

const LEVEL_COLORS: Record<string, string> = {
  'none': '#6b7280',
  'L2': '#f59e0b',
  'L3': '#f97316',
  'L4': '#ef4444'
};

export function EventChainPage() {
  const [elderId, setElderId] = useState('elder-001');
  const [chainData, setChainData] = useState<ChainData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadChainData = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchJson<ChainData>(`/scam/chain/${elderId}`);
      setChainData(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (elderId) {
      loadChainData();
    }
  }, [elderId]);

  return (
    <div className="page-content">
      <h1>诈骗事件链可视化</h1>

      <div className="control-panel">
        <label>
          老人ID:
          <input
            type="text"
            value={elderId}
            onChange={(e) => setElderId(e.target.value)}
            placeholder="输入老人ID"
          />
        </label>
        <button onClick={loadChainData} disabled={loading}>
          {loading ? '加载中...' : '刷新'}
        </button>
      </div>

      {error && (
        <div className="error-message">
          <strong>错误:</strong> {error}
        </div>
      )}

      {chainData && (
        <>
          {/* Summary Card */}
          <div className="summary-card">
            <div className="summary-header">
              <h2>事件链状态</h2>
              <span
                className="level-badge"
                style={{ backgroundColor: LEVEL_COLORS[chainData.chainResult.level] }}
              >
                {chainData.chainResult.level}
              </span>
            </div>

            <div className="summary-stats">
              <div className="stat">
                <span className="stat-label">事件总数</span>
                <span className="stat-value">{chainData.chainResult.eventCount}</span>
              </div>
              <div className="stat">
                <span className="stat-label">累计分数</span>
                <span className="stat-value">{chainData.chainResult.totalScore}</span>
              </div>
              <div className="stat">
                <span className="stat-label">阈值</span>
                <span className="stat-value">{chainData.threshold}</span>
              </div>
              <div className="stat">
                <span className="stat-label">是否形成链</span>
                <span className="stat-value">
                  {chainData.chainResult.hasChain ? '是' : '否'}
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="progress-container">
              <div className="progress-label">
                <span>分数进度</span>
                <span>{chainData.chainResult.totalScore} / {chainData.threshold}</span>
              </div>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min(100, (chainData.chainResult.totalScore / chainData.threshold) * 100)}%`,
                    backgroundColor: LEVEL_COLORS[chainData.chainResult.level]
                  }}
                />
                <div
                  className="threshold-marker"
                  style={{ left: '100%' }}
                />
              </div>
            </div>
          </div>

          {/* Timeline */}
          <div className="timeline-section">
            <h2>事件时间线</h2>
            <p className="timeline-info">
              时间窗口: {chainData.windowHours} 小时
            </p>

            {chainData.timeline.length === 0 ? (
              <div className="empty-state">
                暂无事件记录
              </div>
            ) : (
              <div className="timeline">
                {chainData.timeline.map((event) => (
                  <div key={event.id} className="timeline-item">
                    <div className="timeline-marker" />
                    <div className="timeline-content">
                      <div className="timeline-header">
                        <span className="event-index">#{event.index}</span>
                        <span className="event-type">
                          {EVENT_TYPE_LABELS[event.type] || event.type}
                        </span>
                        <span className="event-weight">
                          +{event.weight} 分
                        </span>
                      </div>

                      <div className="timeline-body">
                        <div className="event-meta">
                          <span>来源: {event.source}</span>
                          <span>时间: {event.timeLabel}</span>
                        </div>

                        {event.metadata && Object.keys(event.metadata).length > 0 && (
                          <div className="event-metadata">
                            {Object.entries(event.metadata).map(([key, value]) => (
                              <span key={key} className="metadata-tag">
                                {key}: {String(value)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="timeline-footer">
                        <span className="cumulative-score">
                          累计分数: {event.cumulativeScore}
                        </span>
                        {event.cumulativeScore && event.cumulativeScore >= chainData.threshold && (
                          <span className="chain-triggered">
                            触发事件链!
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Config Panel */}
          <div className="config-panel">
            <h2>链检测配置</h2>
            <div className="config-grid">
              <div className="config-item">
                <span className="config-label">阈值</span>
                <span className="config-value">{chainData.threshold}</span>
              </div>
              <div className="config-item">
                <span className="config-label">时间窗口</span>
                <span className="config-value">{chainData.windowHours} 小时</span>
              </div>
              <div className="config-item">
                <span className="config-label">未知来电权重</span>
                <span className="config-value">{chainData.config.weights.unknown_call}</span>
              </div>
              <div className="config-item">
                <span className="config-label">银行App权重</span>
                <span className="config-value">{chainData.config.weights.open_bank_app}</span>
              </div>
              <div className="config-item">
                <span className="config-label">核验命中L2权重</span>
                <span className="config-value">{chainData.config.weights.verification_hit_l2}</span>
              </div>
              <div className="config-item">
                <span className="config-label">核验命中L3权重</span>
                <span className="config-value">{chainData.config.weights.verification_hit_l3}</span>
              </div>
              <div className="config-item">
                <span className="config-label">核验命中L4权重</span>
                <span className="config-value">{chainData.config.weights.verification_hit_l4}</span>
              </div>
            </div>
          </div>
        </>
      )}

      <style>{`
        .page-content {
          padding: 20px;
          max-width: 1200px;
          margin: 0 auto;
        }

        h1 {
          margin-bottom: 24px;
          color: #1f2937;
        }

        h2 {
          margin: 0 0 16px 0;
          color: #374151;
          font-size: 1.25rem;
        }

        .control-panel {
          display: flex;
          gap: 12px;
          margin-bottom: 24px;
          align-items: center;
        }

        .control-panel label {
          display: flex;
          gap: 8px;
          align-items: center;
        }

        .control-panel input {
          padding: 8px 12px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 14px;
        }

        .control-panel button {
          padding: 8px 16px;
          background: #3b82f6;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
        }

        .control-panel button:disabled {
          background: #9ca3af;
          cursor: not-allowed;
        }

        .error-message {
          padding: 12px;
          background: #fee2e2;
          border: 1px solid #ef4444;
          border-radius: 6px;
          color: #991b1b;
          margin-bottom: 16px;
        }

        .summary-card {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 24px;
          margin-bottom: 24px;
        }

        .summary-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }

        .level-badge {
          padding: 6px 12px;
          border-radius: 6px;
          color: white;
          font-weight: 600;
          font-size: 14px;
        }

        .summary-stats {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
          margin-bottom: 20px;
        }

        .stat {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .stat-label {
          font-size: 12px;
          color: #6b7280;
        }

        .stat-value {
          font-size: 24px;
          font-weight: 600;
          color: #1f2937;
        }

        .progress-container {
          margin-top: 20px;
        }

        .progress-label {
          display: flex;
          justify-content: space-between;
          margin-bottom: 8px;
          font-size: 14px;
          color: #6b7280;
        }

        .progress-bar {
          position: relative;
          height: 24px;
          background: #f3f4f6;
          border-radius: 12px;
          overflow: hidden;
        }

        .progress-fill {
          height: 100%;
          border-radius: 12px;
          transition: width 0.3s ease;
        }

        .threshold-marker {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 2px;
          background: #ef4444;
        }

        .timeline-section {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 24px;
          margin-bottom: 24px;
        }

        .timeline-info {
          color: #6b7280;
          font-size: 14px;
          margin-bottom: 20px;
        }

        .empty-state {
          text-align: center;
          padding: 40px;
          color: #9ca3af;
        }

        .timeline {
          position: relative;
          padding-left: 32px;
        }

        .timeline::before {
          content: '';
          position: absolute;
          left: 11px;
          top: 0;
          bottom: 0;
          width: 2px;
          background: #e5e7eb;
        }

        .timeline-item {
          position: relative;
          margin-bottom: 24px;
        }

        .timeline-marker {
          position: absolute;
          left: -32px;
          top: 8px;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: #3b82f6;
          border: 3px solid white;
          box-shadow: 0 0 0 2px #e5e7eb;
        }

        .timeline-content {
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 16px;
        }

        .timeline-header {
          display: flex;
          gap: 12px;
          align-items: center;
          margin-bottom: 12px;
        }

        .event-index {
          font-size: 12px;
          color: #6b7280;
          font-weight: 600;
        }

        .event-type {
          font-weight: 600;
          color: #1f2937;
        }

        .event-weight {
          padding: 2px 8px;
          background: #dbeafe;
          color: #1e40af;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 600;
        }

        .timeline-body {
          margin-bottom: 12px;
        }

        .event-meta {
          display: flex;
          gap: 16px;
          font-size: 14px;
          color: #6b7280;
          margin-bottom: 8px;
        }

        .event-metadata {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .metadata-tag {
          padding: 4px 8px;
          background: #e5e7eb;
          border-radius: 4px;
          font-size: 12px;
          color: #374151;
        }

        .timeline-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-top: 12px;
          border-top: 1px solid #e5e7eb;
        }

        .cumulative-score {
          font-size: 14px;
          font-weight: 600;
          color: #374151;
        }

        .chain-triggered {
          padding: 4px 12px;
          background: #fee2e2;
          color: #991b1b;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 600;
        }

        .config-panel {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 24px;
        }

        .config-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 16px;
        }

        .config-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .config-label {
          font-size: 12px;
          color: #6b7280;
        }

        .config-value {
          font-size: 18px;
          font-weight: 600;
          color: #1f2937;
        }
      `}</style>
    </div>
  );
}
