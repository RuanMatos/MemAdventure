export class LitRPGSystemUI {
  private open = false;
  private level = 1;
  private xp = 0;
  private xpToNext = 100;
  private hp = 120;
  private maxHp = 120;
  private qi = 100;
  private maxQi = 100;

  private stats = {
    STR: 12,
    AGI: 14,
    QI: 16,
    PER: 11,
  };

  private logs: string[] = [];

  private rootEl: HTMLDivElement;
  private systemPanelEl: HTMLDivElement;
  private hudHpFill: HTMLDivElement;
  private hudHpText: HTMLSpanElement;
  private hudQiFill: HTMLDivElement;
  private hudQiText: HTMLSpanElement;
  private hudRealmEl: HTMLSpanElement;
  private hudCamEl: HTMLSpanElement;

  private sysRealmEl: HTMLSpanElement;
  private sysLevelEl: HTMLSpanElement;
  private sysXpFill: HTMLDivElement;
  private sysXpText: HTMLSpanElement;
  private sysHpText: HTMLSpanElement;
  private sysQiText: HTMLSpanElement;
  private sysStatsEl: HTMLDivElement;
  private sysLogEl: HTMLDivElement;

  constructor() {
    this.injectStyles();

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'litrpg-root';

    // Center crosshair
    const crosshair = document.createElement('div');
    crosshair.className = 'litrpg-crosshair';
    this.rootEl.appendChild(crosshair);

    // Always-on minimal HUD (top-left)
    const hud = document.createElement('div');
    hud.className = 'litrpg-hud';
    hud.innerHTML = `
      <div class="litrpg-hud-header">
        <span class="litrpg-hud-realm"></span>
        <span class="litrpg-hud-cam">3RD PERSON</span>
      </div>
      <div class="litrpg-bar-row">
        <span class="litrpg-bar-label">HP</span>
        <div class="litrpg-bar-track"><div class="litrpg-bar-fill hp"></div></div>
        <span class="litrpg-bar-val hp-val"></span>
      </div>
      <div class="litrpg-bar-row">
        <span class="litrpg-bar-label">QI</span>
        <div class="litrpg-bar-track"><div class="litrpg-bar-fill qi"></div></div>
        <span class="litrpg-bar-val qi-val"></span>
      </div>
    `;
    this.rootEl.appendChild(hud);

    this.hudRealmEl = hud.querySelector('.litrpg-hud-realm') as HTMLSpanElement;
    this.hudCamEl = hud.querySelector('.litrpg-hud-cam') as HTMLSpanElement;
    this.hudHpFill = hud.querySelector('.litrpg-bar-fill.hp') as HTMLDivElement;
    this.hudHpText = hud.querySelector('.hp-val') as HTMLSpanElement;
    this.hudQiFill = hud.querySelector('.litrpg-bar-fill.qi') as HTMLDivElement;
    this.hudQiText = hud.querySelector('.qi-val') as HTMLSpanElement;

    // Controls hint (bottom-center)
    const controls = document.createElement('div');
    controls.className = 'litrpg-controls-hint';
    controls.textContent =
      'WASD Move  •  Mouse Look  •  V: 1st/3rd Person  •  Click / E: Qi Slash  •  Tab / K: [SYSTEM]';
    this.rootEl.appendChild(controls);

    // Holographic [SYSTEM] panel
    this.systemPanelEl = document.createElement('div');
    this.systemPanelEl.className = 'litrpg-system-panel hidden';
    this.systemPanelEl.innerHTML = `
      <div class="litrpg-sys-header">
        <div class="litrpg-sys-title">[ SYSTEM ] — HEAVENLY DAO INTERFACE</div>
        <button class="litrpg-sys-close" type="button">ESC / TAB</button>
      </div>
      <div class="litrpg-sys-grid">
        <div class="litrpg-sys-card">
          <div class="litrpg-card-title">CULTIVATION STATUS</div>
          <div class="litrpg-realm-badge"></div>
          <div class="litrpg-kv"><span>Level</span><span class="sys-level"></span></div>
          <div class="litrpg-kv"><span>Vitality (HP)</span><span class="sys-hp"></span></div>
          <div class="litrpg-kv"><span>Spirit Qi</span><span class="sys-qi"></span></div>
          <div class="litrpg-xp-wrap">
            <div class="litrpg-kv"><span>Dao Comprehension (XP)</span><span class="sys-xp-text"></span></div>
            <div class="litrpg-bar-track"><div class="litrpg-bar-fill xp"></div></div>
          </div>
          <div class="litrpg-card-title" style="margin-top: 14px;">ATTRIBUTES</div>
          <div class="litrpg-stats-grid"></div>
        </div>
        <div class="litrpg-sys-card">
          <div class="litrpg-card-title">MARTIAL & QI ARTS</div>
          <div class="litrpg-skills-list">
            <div class="litrpg-skill-item">
              <span class="skill-name">Azure Qi Slash</span>
              <span class="skill-cost">15 Qi • LMB / E</span>
            </div>
            <div class="litrpg-skill-item">
              <span class="skill-name">Cloud-Stepping Gait</span>
              <span class="skill-cost">Sprint • Shift</span>
            </div>
            <div class="litrpg-skill-item">
              <span class="skill-name">Meridian Circulation</span>
              <span class="skill-cost">Passive • +Qi Regen</span>
            </div>
            <div class="litrpg-skill-item">
              <span class="skill-name">Spirit Sense</span>
              <span class="skill-cost">Passive • +PER</span>
            </div>
          </div>
          <div class="litrpg-card-title" style="margin-top: 14px;">SYSTEM & COMBAT LOG</div>
          <div class="litrpg-log-box"></div>
        </div>
      </div>
    `;
    this.rootEl.appendChild(this.systemPanelEl);

    const closeBtn = this.systemPanelEl.querySelector('.litrpg-sys-close') as HTMLButtonElement;
    closeBtn.addEventListener('click', () => {
      if (this.open) this.toggle();
    });

    this.sysRealmEl = this.systemPanelEl.querySelector('.litrpg-realm-badge') as HTMLSpanElement;
    this.sysLevelEl = this.systemPanelEl.querySelector('.sys-level') as HTMLSpanElement;
    this.sysHpText = this.systemPanelEl.querySelector('.sys-hp') as HTMLSpanElement;
    this.sysQiText = this.systemPanelEl.querySelector('.sys-qi') as HTMLSpanElement;
    this.sysXpText = this.systemPanelEl.querySelector('.sys-xp-text') as HTMLSpanElement;
    this.sysXpFill = this.systemPanelEl.querySelector('.litrpg-bar-fill.xp') as HTMLDivElement;
    this.sysStatsEl = this.systemPanelEl.querySelector('.litrpg-stats-grid') as HTMLDivElement;
    this.sysLogEl = this.systemPanelEl.querySelector('.litrpg-log-box') as HTMLDivElement;

    document.body.appendChild(this.rootEl);

    this.logEvent('Heavenly Dao System initialized. Welcome, Cultivator.');
    this.render();
  }

  public toggle(): void {
    this.open = !this.open;
    this.systemPanelEl.classList.toggle('hidden', !this.open);
    this.render();
  }

  public isOpen(): boolean {
    return this.open;
  }

  public addXp(amount: number): void {
    if (amount <= 0) return;
    this.xp += amount;

    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(this.xpToNext * 1.45);
      this.maxHp += 25;
      this.maxQi += 20;
      this.hp = this.maxHp;
      this.qi = this.maxQi;
      this.stats.STR += 3;
      this.stats.AGI += 3;
      this.stats.QI += 4;
      this.stats.PER += 2;
      this.logEvent(`BREAKTHROUGH! Reached Level ${this.level} (${this.getRealmName()}).`);
    }

    this.render();
  }

  public useQi(amount: number): boolean {
    if (this.qi < amount) {
      this.logEvent('Insufficient Spirit Qi!');
      return false;
    }
    this.qi = Math.max(0, this.qi - amount);
    this.render();
    return true;
  }

  public regenQi(amount: number): void {
    if (amount <= 0 || this.qi >= this.maxQi) return;
    this.qi = Math.min(this.maxQi, this.qi + amount);
    this.render();
  }

  public setCameraMode(mode: '1st' | '3rd'): void {
    this.hudCamEl.textContent = mode === '1st' ? '1ST PERSON' : '3RD PERSON';
  }

  public logEvent(msg: string): void {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    this.logs.unshift(`[${hh}:${mm}:${ss}] ${msg}`);
    if (this.logs.length > 25) {
      this.logs.length = 25;
    }
    this.renderLogs();
  }

  private getRealmName(): string {
    if (this.level >= 9) return 'Nascent Soul';
    if (this.level >= 6) return 'Golden Core';
    if (this.level >= 3) return 'Foundation Establishment';
    return 'Qi Condensation';
  }

  private render(): void {
    const realm = this.getRealmName();
    const hpPct = Math.max(0, Math.min(100, (this.hp / this.maxHp) * 100));
    const qiPct = Math.max(0, Math.min(100, (this.qi / this.maxQi) * 100));
    const xpPct = Math.max(0, Math.min(100, (this.xp / this.xpToNext) * 100));

    this.hudRealmEl.textContent = `LV.${this.level} • ${realm.toUpperCase()}`;
    this.hudHpFill.style.width = `${hpPct}%`;
    this.hudHpText.textContent = `${Math.round(this.hp)}/${this.maxHp}`;
    this.hudQiFill.style.width = `${qiPct}%`;
    this.hudQiText.textContent = `${Math.round(this.qi)}/${this.maxQi}`;

    this.sysRealmEl.textContent = realm.toUpperCase();
    this.sysLevelEl.textContent = `${this.level}`;
    this.sysHpText.textContent = `${Math.round(this.hp)} / ${this.maxHp}`;
    this.sysQiText.textContent = `${Math.round(this.qi)} / ${this.maxQi}`;
    this.sysXpText.textContent = `${Math.round(this.xp)} / ${this.xpToNext}`;
    this.sysXpFill.style.width = `${xpPct}%`;

    this.sysStatsEl.innerHTML = Object.entries(this.stats)
      .map(
        ([k, v]) => `
        <div class="litrpg-stat-box">
          <span class="stat-key">${k}</span>
          <span class="stat-val">${v}</span>
        </div>`
      )
      .join('');
  }

  private renderLogs(): void {
    this.sysLogEl.innerHTML = this.logs
      .map((line) => `<div class="litrpg-log-line">${this.escapeHtml(line)}</div>`)
      .join('');
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  private injectStyles(): void {
    if (document.getElementById('litrpg-system-styles')) return;
    const style = document.createElement('style');
    style.id = 'litrpg-system-styles';
    style.textContent = `
      .litrpg-root {
        position: fixed;
        inset: 0;
        pointer-events: none;
        font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
        color: #e2f8ff;
        z-index: 30;
        user-select: none;
      }
      .litrpg-crosshair {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 6px;
        height: 6px;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        background: rgba(56, 189, 248, 0.85);
        box-shadow: 0 0 8px rgba(56, 189, 248, 0.9);
      }
      .litrpg-hud {
        position: absolute;
        top: 18px;
        left: 18px;
        width: 270px;
        padding: 12px 14px;
        background: linear-gradient(135deg, rgba(8, 19, 34, 0.78), rgba(13, 35, 58, 0.65));
        border: 1px solid rgba(56, 189, 248, 0.42);
        border-radius: 8px;
        backdrop-filter: blur(8px);
        box-shadow: 0 0 18px rgba(14, 165, 233, 0.18);
      }
      .litrpg-hud-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        margin-bottom: 8px;
        color: #7dd3fc;
      }
      .litrpg-hud-cam {
        padding: 2px 6px;
        border-radius: 4px;
        background: rgba(56, 189, 248, 0.16);
        border: 1px solid rgba(56, 189, 248, 0.35);
        color: #fde68a;
        font-size: 10px;
      }
      .litrpg-bar-row {
        display: grid;
        grid-template-columns: 24px 1fr 56px;
        align-items: center;
        gap: 8px;
        margin-top: 6px;
        font-size: 11px;
      }
      .litrpg-bar-label {
        font-weight: 700;
        color: #bae6fd;
      }
      .litrpg-bar-val {
        text-align: right;
        font-variant-numeric: tabular-nums;
        font-size: 11px;
        color: #e0f2fe;
      }
      .litrpg-bar-track {
        height: 8px;
        background: rgba(15, 23, 42, 0.85);
        border-radius: 999px;
        overflow: hidden;
        border: 1px solid rgba(148, 163, 184, 0.25);
      }
      .litrpg-bar-fill {
        height: 100%;
        transition: width 0.18s ease-out;
      }
      .litrpg-bar-fill.hp {
        background: linear-gradient(90deg, #e11d48, #fb7185);
        box-shadow: 0 0 8px rgba(244, 63, 94, 0.6);
      }
      .litrpg-bar-fill.qi {
        background: linear-gradient(90deg, #0284c7, #22d3ee);
        box-shadow: 0 0 8px rgba(34, 211, 238, 0.6);
      }
      .litrpg-bar-fill.xp {
        background: linear-gradient(90deg, #d97706, #fbbf24);
        box-shadow: 0 0 8px rgba(251, 191, 36, 0.55);
      }
      .litrpg-controls-hint {
        position: absolute;
        bottom: 16px;
        left: 50%;
        transform: translateX(-50%);
        padding: 7px 16px;
        border-radius: 999px;
        background: rgba(8, 19, 34, 0.72);
        border: 1px solid rgba(56, 189, 248, 0.35);
        backdrop-filter: blur(6px);
        font-size: 12px;
        letter-spacing: 0.04em;
        color: #bae6fd;
        white-space: nowrap;
      }
      .litrpg-system-panel {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: min(760px, 92vw);
        padding: 20px 22px;
        background: linear-gradient(145deg, rgba(6, 17, 32, 0.9), rgba(12, 34, 58, 0.85));
        border: 1px solid rgba(56, 189, 248, 0.65);
        border-radius: 12px;
        box-shadow: 0 0 36px rgba(14, 165, 233, 0.35), inset 0 0 24px rgba(56, 189, 248, 0.12);
        backdrop-filter: blur(14px);
        pointer-events: auto;
      }
      .litrpg-system-panel.hidden {
        display: none;
      }
      .litrpg-sys-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-bottom: 12px;
        margin-bottom: 14px;
        border-bottom: 1px solid rgba(56, 189, 248, 0.35);
      }
      .litrpg-sys-title {
        font-size: 15px;
        font-weight: 800;
        letter-spacing: 0.14em;
        color: #38bdf8;
        text-shadow: 0 0 10px rgba(56, 189, 248, 0.6);
      }
      .litrpg-sys-close {
        background: rgba(56, 189, 248, 0.15);
        border: 1px solid rgba(56, 189, 248, 0.45);
        color: #bae6fd;
        padding: 4px 10px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 11px;
        font-weight: 700;
      }
      .litrpg-sys-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
      @media (max-width: 680px) {
        .litrpg-sys-grid {
          grid-template-columns: 1fr;
        }
      }
      .litrpg-sys-card {
        background: rgba(15, 23, 42, 0.55);
        border: 1px solid rgba(56, 189, 248, 0.25);
        border-radius: 8px;
        padding: 14px;
      }
      .litrpg-card-title {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.12em;
        color: #7dd3fc;
        margin-bottom: 10px;
      }
      .litrpg-realm-badge {
        display: inline-block;
        padding: 5px 12px;
        margin-bottom: 10px;
        border-radius: 6px;
        background: linear-gradient(90deg, rgba(245, 158, 11, 0.22), rgba(56, 189, 248, 0.22));
        border: 1px solid rgba(251, 191, 36, 0.55);
        color: #fde68a;
        font-weight: 800;
        font-size: 13px;
        letter-spacing: 0.08em;
      }
      .litrpg-kv {
        display: flex;
        justify-content: space-between;
        font-size: 13px;
        padding: 4px 0;
        color: #cbd5e1;
      }
      .litrpg-kv span:last-child {
        color: #f8fafc;
        font-weight: 600;
      }
      .litrpg-xp-wrap {
        margin-top: 6px;
      }
      .litrpg-stats-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 8px;
      }
      .litrpg-stat-box {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px 10px;
        background: rgba(8, 19, 34, 0.75);
        border: 1px solid rgba(56, 189, 248, 0.25);
        border-radius: 6px;
      }
      .stat-key {
        font-size: 11px;
        font-weight: 700;
        color: #7dd3fc;
        letter-spacing: 0.08em;
      }
      .stat-val {
        font-size: 15px;
        font-weight: 800;
        color: #fde68a;
      }
      .litrpg-skills-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .litrpg-skill-item {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        padding: 6px 9px;
        background: rgba(8, 19, 34, 0.65);
        border-left: 2px solid #22d3ee;
        border-radius: 4px;
      }
      .skill-name {
        font-weight: 600;
        color: #e0f2fe;
      }
      .skill-cost {
        color: #94a3b8;
        font-size: 11px;
      }
      .litrpg-log-box {
        height: 140px;
        overflow-y: auto;
        padding: 8px;
        background: rgba(2, 6, 23, 0.65);
        border: 1px solid rgba(56, 189, 248, 0.2);
        border-radius: 6px;
        font-family: Consolas, monospace;
        font-size: 11px;
        line-height: 1.45;
        color: #a5f3fc;
      }
      .litrpg-log-line {
        margin-bottom: 3px;
      }
    `;
    document.head.appendChild(style);
  }
}
