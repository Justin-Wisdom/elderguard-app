import { useEffect, useState } from "react";
import { loadAdminProfile } from "../services/backendApi";
import type { AdminProfileData } from "../types/admin";

export function AdminProfilePage() {
  const [profile, setProfile] = useState<AdminProfileData | null>(null);

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      try {
        const result = await loadAdminProfile();
        if (active) {
          setProfile(result);
        }
      } catch (error) {
        console.error("Failed to load admin profile", error);
      }
    };

    refresh();
    return () => {
      active = false;
    };
  }, []);

  if (!profile) {
    return (
      <section className="card">
        <h3 className="section-title">管理员个人页</h3>
        <p>正在加载管理员信息与最近操作记录...</p>
      </section>
    );
  }

  return (
    <div className="grid">
      <section className="profile-hero">
        <div>
          <div className="dashboard-kicker">ADMIN PROFILE</div>
          <h3>{profile.displayName}</h3>
          <p>
            账号 `{profile.username}` · 角色 {profile.role} · 负责范围 {profile.pilotScope}
          </p>
        </div>
        <div className="profile-hero-badges">
          <span className="tag success">管理端在线</span>
          <span className="tag info">
            最近登录 {profile.recentLoginAt ?? "暂无记录"}
          </span>
        </div>
      </section>

      <div className="grid cols-4">
        <section className="card">
          <h3 className="section-title">负责老人</h3>
          <div className="kpi-value">{profile.managedElderCount}</div>
          <p className="kpi-footnote">当前纳入个人管理范围的老人数量。</p>
        </section>
        <section className="card">
          <h3 className="section-title">接入设备</h3>
          <div className="kpi-value">{profile.managedDeviceCount}</div>
          <p className="kpi-footnote">包括摄像头、睡眠伴侣和联动设备。</p>
        </section>
        <section className="card">
          <h3 className="section-title">未闭环预警</h3>
          <div className="kpi-value">{profile.openAlertCount}</div>
          <p className="kpi-footnote">仍需回访或确认结果的风险事件。</p>
        </section>
        <section className="card">
          <h3 className="section-title">启用规则</h3>
          <div className="kpi-value">{profile.activeRuleCount}</div>
          <p className="kpi-footnote">当前参与平台判断与通知的策略条数。</p>
        </section>
      </div>

      <div className="dashboard-bottom-grid">
        <section className="card">
          <h3 className="section-title">负责老人范围</h3>
          <div className="profile-list">
            {profile.managedElders.map((elder) => (
              <div key={elder.id} className="list-item">
                <div>
                  <strong>{elder.name}</strong>
                  <p>{elder.livingType}</p>
                </div>
                <div className="item-side">
                  <span>{elder.id}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h3 className="section-title">账号与操作说明</h3>
          <div className="profile-list">
            <div className="list-item">
              <div>
                <strong>权限定位</strong>
                <p>可查看三类风险看板、维护老人档案、管理预警和调整策略。</p>
              </div>
            </div>
            <div className="list-item">
              <div>
                <strong>协作方式</strong>
                <p>老人端与设备采集数据，后端分析，管理端进行统一复核与处置。</p>
              </div>
            </div>
            <div className="list-item">
              <div>
                <strong>审计要求</strong>
                <p>关键新增、编辑、登录与预警处理动作均应写入审计流。</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="card">
        <h3 className="section-title">最近操作记录</h3>
        <div className="profile-list">
          {profile.recentAudits.length === 0 ? (
            <div className="list-item">
              <div>
                <strong>暂无操作记录</strong>
                <p>后续登录、档案编辑和预警处置会显示在这里。</p>
              </div>
            </div>
          ) : (
            profile.recentAudits.map((audit) => (
              <div key={audit.id} className="list-item">
                <div>
                  <strong>{audit.type}</strong>
                  <p>{audit.detail}</p>
                </div>
                <div className="item-side">
                  <span>{audit.createdAt}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
