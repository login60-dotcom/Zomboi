import Phaser from 'phaser';
import { audioEngine } from '../core/AudioEngine';
import { DEPTH_LAYERS } from '../core/GameConfig';
import type {
  DynamicEventKind,
  DynamicEventSnapshot,
  EvacuationSnapshot,
  EvacuationState,
  QuestSnapshot,
  Vector2,
} from '../types';

export interface MissionCallbacks {
  onQuestReward: (cash: number, scrap: number, xp: number, title: string) => void;
  onEventReward: (cash: number, scrap: number, xp: number, title: string) => void;
  onAirdropOpen: (x: number, y: number) => void;
  onHordeSurge: (count: number) => void;
  onExtractionComplete: (bonusCash: number, bonusScrap: number, questsCompleted: number) => void;
}

interface QuestBeaconNode {
  x: number;
  y: number;
  collected: boolean;
  progress: number;
}

interface ActiveEventState {
  kind: DynamicEventKind;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  progress: number;
  captureDuration: number;
  timeLeft: number;
  totalTime: number;
  rewardGiven: boolean;
}

// Hand-verified open avenue intersections well clear of buildings and parked vehicles
const EVENT_ANCHORS: Vector2[] = [
  { x: 355, y: 900 },
  { x: 2055, y: 900 },
  { x: 1200, y: 270 },
  { x: 1200, y: 1530 },
  { x: 740, y: 900 },
  { x: 1680, y: 900 },
  { x: 355, y: 270 },
  { x: 2055, y: 270 },
  { x: 355, y: 1530 },
  { x: 2055, y: 1530 },
];

const EVAC_ANCHORS: Vector2[] = [
  { x: 2055, y: 900 },
  { x: 355, y: 900 },
  { x: 1200, y: 270 },
  { x: 1200, y: 1530 },
];

const BEACON_POOL_ANCHORS: Vector2[] = [
  { x: 355, y: 270 },
  { x: 2055, y: 270 },
  { x: 355, y: 1530 },
  { x: 2055, y: 1530 },
  { x: 740, y: 900 },
  { x: 1680, y: 900 },
];

const EVAC_REQUIRED_QUESTS = 2;
const EVAC_HOLD_SECONDS = 5.0;
const EVAC_RADIUS = 76;
const BEACON_RADIUS = 56;
const EVENT_RADIUS = 68;
const FIRST_EVENT_DELAY = 20;
const EVENT_INTERVAL = 38;

/**
 * Manages Stage 8 run objectives (randomized quests + black-box beacons),
 * dynamic urban events (airdrop, radio transponder, horde surge),
 * and the glowing helipad evacuation extraction sequence.
 */
export class MissionSystem {
  private readonly scene: Phaser.Scene;
  private readonly callbacks: MissionCallbacks;
  private readonly worldGraphics: Phaser.GameObjects.Graphics;
  private readonly compassGraphics: Phaser.GameObjects.Graphics;
  private readonly evacLabel: Phaser.GameObjects.Text;
  private readonly eventLabel: Phaser.GameObjects.Text;

  private quests: QuestSnapshot[] = [];
  private beacons: QuestBeaconNode[] = [];
  private activeEvent: ActiveEventState | null = null;
  private nextEventTimer = FIRST_EVENT_DELAY;
  private eventSequence = 0;

  private evacPos: Vector2 = { x: 2055, y: 900 };
  private evacState: EvacuationState = 'locked';
  private evacHoldSeconds = 0;
  private evacSurgeTriggered = false;
  private lastPlayerX = 1200;
  private lastPlayerY = 900;

  constructor(scene: Phaser.Scene, callbacks: MissionCallbacks) {
    this.scene = scene;
    this.callbacks = callbacks;

    this.worldGraphics = scene.add.graphics().setDepth(DEPTH_LAYERS.DECALS + 5);
    this.compassGraphics = scene.add.graphics().setDepth(DEPTH_LAYERS.PROPS_HIGH + 8);

    this.evacLabel = scene.add
      .text(0, 0, 'ЭВАКУАЦИЯ', {
        fontFamily: 'Oswald, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#6ee7b7',
        stroke: '#06120e',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH_LAYERS.PROPS_HIGH + 6)
      .setVisible(false);

    this.eventLabel = scene.add
      .text(0, 0, '', {
        fontFamily: 'Manrope, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0d0f12',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH_LAYERS.PROPS_HIGH + 6)
      .setVisible(false);

    this.generateRunMissions();
  }

  private generateRunMissions(): void {
    const killTarget = 12 + Math.floor(Math.random() * 5); // 12..16
    const contTarget = 3 + Math.floor(Math.random() * 2); // 3..4
    const useSurviveQuest = Math.random() < 0.35;

    this.quests = [
      {
        id: 'q_kill',
        title: `Зачистить ${killTarget} зомби`,
        kind: 'kill_zombies',
        current: 0,
        target: killTarget,
        rewardCash: 110,
        rewardScrap: 3,
        rewardXp: 95,
        completed: false,
      },
      {
        id: 'q_cont',
        title: `Открыть ${contTarget} ящика`,
        kind: 'open_containers',
        current: 0,
        target: contTarget,
        rewardCash: 95,
        rewardScrap: 3,
        rewardXp: 80,
        completed: false,
      },
    ];

    this.beacons = [];
    if (useSurviveQuest) {
      this.quests.push({
        id: 'q_survive',
        title: 'Выжить 60 секунд',
        kind: 'survive_time',
        current: 0,
        target: 60,
        rewardCash: 120,
        rewardScrap: 4,
        rewardXp: 100,
        completed: false,
      });
    } else {
      const shuffled = [...BEACON_POOL_ANCHORS].sort(() => Math.random() - 0.5);
      const chosen = shuffled.slice(0, 2);
      this.beacons = chosen.map((pt) => ({
        x: pt.x,
        y: pt.y,
        collected: false,
        progress: 0,
      }));
      this.quests.push({
        id: 'q_beacons',
        title: 'Собрать 2 чёрных ящика',
        kind: 'collect_beacons',
        current: 0,
        target: 2,
        rewardCash: 135,
        rewardScrap: 4,
        rewardXp: 110,
        completed: false,
      });
    }

    // Choose evacuation pad well away from spawn
    this.evacPos = EVAC_ANCHORS[Math.floor(Math.random() * EVAC_ANCHORS.length)];
    this.evacState = 'locked';
    this.evacHoldSeconds = 0;
    this.evacSurgeTriggered = false;
    this.activeEvent = null;
    this.nextEventTimer = FIRST_EVENT_DELAY;
    this.eventSequence = 0;
    this.evacLabel.setVisible(false);
    this.eventLabel.setVisible(false);
  }

  onZombieKilled(): void {
    this.advanceQuest('kill_zombies', 1);
  }

  onContainerOpened(): void {
    this.advanceQuest('open_containers', 1);
  }

  private advanceQuest(kind: QuestSnapshot['kind'], delta: number): void {
    let changed = false;
    for (let i = 0; i < this.quests.length; i++) {
      const q = this.quests[i];
      if (q.kind !== kind || q.completed) continue;
      q.current = Math.min(q.target, q.current + delta);
      if (q.current >= q.target) {
        q.completed = true;
        audioEngine.playQuestComplete();
        this.callbacks.onQuestReward(q.rewardCash, q.rewardScrap, q.rewardXp, q.title);
      }
      changed = true;
    }
    if (changed) {
      this.checkEvacUnlock();
    }
  }

  private setQuestAbsolute(kind: QuestSnapshot['kind'], val: number): void {
    for (let i = 0; i < this.quests.length; i++) {
      const q = this.quests[i];
      if (q.kind !== kind || q.completed) continue;
      const next = Math.min(q.target, Math.floor(val));
      if (next !== q.current) {
        q.current = next;
        if (q.current >= q.target) {
          q.completed = true;
          audioEngine.playQuestComplete();
          this.callbacks.onQuestReward(q.rewardCash, q.rewardScrap, q.rewardXp, q.title);
          this.checkEvacUnlock();
        }
      }
    }
  }

  getQuestsCompleted(): number {
    let n = 0;
    for (let i = 0; i < this.quests.length; i++) {
      if (this.quests[i].completed) n++;
    }
    return n;
  }

  private checkEvacUnlock(): void {
    if (this.evacState !== 'locked') return;
    if (this.getQuestsCompleted() >= EVAC_REQUIRED_QUESTS) {
      this.evacState = 'available';
      this.evacLabel.setPosition(this.evacPos.x, this.evacPos.y - 54);
      this.evacLabel.setVisible(true);
      audioEngine.playEventAlert();
      this.spawnPopup(this.lastPlayerX, this.lastPlayerY - 36, 'ЭВАКУАЦИЯ ОТКРЫТА!', '#34d399');
    }
  }

  private triggerNextEvent(playerX: number, playerY: number): void {
    const roll = this.eventSequence % 3;
    this.eventSequence++;

    // Prefer an anchor at moderate distance from the survivor
    const sorted = [...EVENT_ANCHORS].sort((a, b) => {
      const da = Math.abs(Math.hypot(a.x - playerX, a.y - playerY) - 620);
      const db = Math.abs(Math.hypot(b.x - playerX, b.y - playerY) - 620);
      return da - db;
    });
    const spot = sorted[Math.floor(Math.random() * Math.min(3, sorted.length))];

    if (roll === 0) {
      this.activeEvent = {
        kind: 'airdrop',
        title: 'Сброс припасов',
        subtitle: 'Заберите груз на точке',
        x: spot.x,
        y: spot.y,
        progress: 0,
        captureDuration: 1.15,
        timeLeft: 40,
        totalTime: 40,
        rewardGiven: false,
      };
      this.eventLabel.setText('СБРОС ПРИПАСОВ');
      this.eventLabel.setColor('#fde047');
      this.eventLabel.setPosition(spot.x, spot.y - 46);
      this.eventLabel.setVisible(true);
      audioEngine.playEventAlert();
      this.spawnPopup(playerX, playerY - 34, 'СОБЫТИЕ: СБРОС ПРИПАСОВ', '#fde047');
    } else if (roll === 1) {
      this.activeEvent = {
        kind: 'radio_beacon',
        title: 'Радиосигнал SOS',
        subtitle: 'Удержите маяк для взлома',
        x: spot.x,
        y: spot.y,
        progress: 0,
        captureDuration: 2.6,
        timeLeft: 42,
        totalTime: 42,
        rewardGiven: false,
      };
      this.eventLabel.setText('РАДИОМАЯК');
      this.eventLabel.setColor('#38bdf8');
      this.eventLabel.setPosition(spot.x, spot.y - 46);
      this.eventLabel.setVisible(true);
      audioEngine.playEventAlert();
      this.spawnPopup(playerX, playerY - 34, 'СОБЫТИЕ: РАДИОСИГНАЛ', '#38bdf8');
    } else {
      this.activeEvent = {
        kind: 'horde_surge',
        title: 'Прорыв орды',
        subtitle: 'Переживите натиск заражённых',
        x: playerX,
        y: playerY,
        progress: 0,
        captureDuration: 1,
        timeLeft: 18,
        totalTime: 18,
        rewardGiven: false,
      };
      this.eventLabel.setVisible(false);
      audioEngine.playEventAlert();
      this.callbacks.onHordeSurge(7);
      this.spawnPopup(playerX, playerY - 34, 'ТРЕВОГА: ПРОРЫВ ОРДЫ!', '#f87171');
    }
  }

  private spawnPopup(x: number, y: number, text: string, color: string): void {
    const t = this.scene.add
      .text(x, y, text, {
        fontFamily: 'Oswald, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color,
        stroke: '#0b0d10',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH_LAYERS.PROPS_HIGH + 10);

    this.scene.tweens.add({
      targets: t,
      y: y - 34,
      alpha: 0,
      duration: 1450,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  update(dt: number, timeMs: number, playerX: number, playerY: number, timeSurvived: number): void {
    this.lastPlayerX = playerX;
    this.lastPlayerY = playerY;
    this.worldGraphics.clear();
    this.compassGraphics.clear();

    const pulse = 0.85 + Math.sin(timeMs * 0.005) * 0.15;

    // 1. Track survival-time quest if active
    this.setQuestAbsolute('survive_time', timeSurvived);

    // 2. Update & draw black-box quest beacons
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      if (b.collected) continue;

      const dist = Math.hypot(playerX - b.x, playerY - b.y);
      this.worldGraphics.fillStyle(0x38bdf8, 0.16 * pulse);
      this.worldGraphics.fillCircle(b.x, b.y, 26 * pulse);
      this.worldGraphics.lineStyle(2.2, 0x38bdf8, 0.88);
      this.worldGraphics.strokeCircle(b.x, b.y, 17);
      // Small diamond core
      this.worldGraphics.fillStyle(0xe0f2fe, 0.96);
      this.worldGraphics.beginPath();
      this.worldGraphics.moveTo(b.x, b.y - 8);
      this.worldGraphics.lineTo(b.x + 8, b.y);
      this.worldGraphics.lineTo(b.x, b.y + 8);
      this.worldGraphics.lineTo(b.x - 8, b.y);
      this.worldGraphics.closePath();
      this.worldGraphics.fill();

      if (dist <= BEACON_RADIUS) {
        b.progress += dt / 0.65;
        this.worldGraphics.lineStyle(3.5, 0x38bdf8, 1);
        this.worldGraphics.beginPath();
        this.worldGraphics.arc(b.x, b.y, 26, -Math.PI / 2, -Math.PI / 2 + Math.min(1, b.progress) * Math.PI * 2);
        this.worldGraphics.stroke();

        if (b.progress >= 1) {
          b.collected = true;
          this.spawnPopup(b.x, b.y - 22, 'ЧЁРНЫЙ ЯЩИК +1', '#7dd3fc');
          this.advanceQuest('collect_beacons', 1);
        }
      } else if (b.progress > 0) {
        b.progress = Math.max(0, b.progress - dt * 1.4);
      }
    }

    // 3. Dynamic world event lifecycle
    if (this.activeEvent) {
      const ev = this.activeEvent;
      ev.timeLeft = Math.max(0, ev.timeLeft - dt);

      if (ev.kind === 'airdrop' || ev.kind === 'radio_beacon') {
        const color = ev.kind === 'airdrop' ? 0xfacc15 : 0x38bdf8;
        this.worldGraphics.fillStyle(color, 0.14 * pulse);
        this.worldGraphics.fillCircle(ev.x, ev.y, EVENT_RADIUS * 0.65 * pulse);
        this.worldGraphics.lineStyle(2.5, color, 0.85);
        this.worldGraphics.strokeCircle(ev.x, ev.y, EVENT_RADIUS * 0.52);

        // Expanding sonar wave
        const wave = ((timeMs * 0.0011) % 1) * EVENT_RADIUS;
        this.worldGraphics.lineStyle(1.8, color, (1 - wave / EVENT_RADIUS) * 0.65);
        this.worldGraphics.strokeCircle(ev.x, ev.y, wave);

        // Crate or transponder core
        this.worldGraphics.fillStyle(ev.kind === 'airdrop' ? 0x713f12 : 0x0c4a6e, 0.95);
        this.worldGraphics.fillRect(ev.x - 13, ev.y - 13, 26, 26);
        this.worldGraphics.lineStyle(2, color, 1);
        this.worldGraphics.strokeRect(ev.x - 13, ev.y - 13, 26, 26);

        const dist = Math.hypot(playerX - ev.x, playerY - ev.y);
        if (dist <= EVENT_RADIUS) {
          ev.progress = Math.min(1, ev.progress + dt / ev.captureDuration);
          this.worldGraphics.lineStyle(4.5, color, 1);
          this.worldGraphics.beginPath();
          this.worldGraphics.arc(
            ev.x,
            ev.y,
            EVENT_RADIUS * 0.58,
            -Math.PI / 2,
            -Math.PI / 2 + ev.progress * Math.PI * 2
          );
          this.worldGraphics.stroke();

          if (ev.progress >= 1 && !ev.rewardGiven) {
            ev.rewardGiven = true;
            if (ev.kind === 'airdrop') {
              this.callbacks.onAirdropOpen(ev.x, ev.y);
              this.callbacks.onHordeSurge(4);
            } else {
              audioEngine.playQuestComplete();
              this.callbacks.onEventReward(120, 4, 120, 'Радиосигнал расшифрован');
              this.spawnPopup(ev.x, ev.y - 24, '+$120 · +4 дет. · +120 XP', '#7dd3fc');
            }
            this.activeEvent = null;
            this.eventLabel.setVisible(false);
            this.nextEventTimer = EVENT_INTERVAL;
          }
        } else if (ev.progress > 0) {
          ev.progress = Math.max(0, ev.progress - dt * 0.45);
        }
      } else if (ev.kind === 'horde_surge') {
        ev.x = playerX;
        ev.y = playerY;
        ev.progress = 1 - ev.timeLeft / ev.totalTime;
        if (ev.timeLeft <= 0 && !ev.rewardGiven) {
          ev.rewardGiven = true;
          audioEngine.playQuestComplete();
          this.callbacks.onEventReward(85, 2, 90, 'Натиск отбит');
          this.spawnPopup(playerX, playerY - 30, 'НАТИСК ОТБИТ! +$85', '#4ade80');
          this.activeEvent = null;
          this.nextEventTimer = EVENT_INTERVAL;
        }
      }

      if (this.activeEvent && this.activeEvent.timeLeft <= 0) {
        this.activeEvent = null;
        this.eventLabel.setVisible(false);
        this.nextEventTimer = EVENT_INTERVAL;
      }
    } else if (this.evacState === 'locked') {
      this.nextEventTimer -= dt;
      if (this.nextEventTimer <= 0) {
        this.triggerNextEvent(playerX, playerY);
      }
    }

    // 4. Evacuation zone rendering & hold countdown
    if (this.evacState === 'available' || this.evacState === 'holding') {
      const ex = this.evacPos.x;
      const ey = this.evacPos.y;
      const dist = Math.hypot(playerX - ex, playerY - ey);

      // Emerald landing circle glow
      this.worldGraphics.fillStyle(0x10b981, (this.evacState === 'holding' ? 0.24 : 0.14) * pulse);
      this.worldGraphics.fillCircle(ex, ey, EVAC_RADIUS);
      this.worldGraphics.lineStyle(3, 0x34d399, 0.92);
      this.worldGraphics.strokeCircle(ex, ey, EVAC_RADIUS);

      // Inner landing crosshair ring & rotating sweep
      this.worldGraphics.lineStyle(1.8, 0x6ee7b7, 0.55);
      this.worldGraphics.strokeCircle(ex, ey, EVAC_RADIUS * 0.62);
      const sweepAngle = timeMs * 0.0022;
      this.worldGraphics.lineStyle(3, 0xa7f3d0, 0.85);
      this.worldGraphics.beginPath();
      this.worldGraphics.arc(ex, ey, EVAC_RADIUS - 6, sweepAngle, sweepAngle + 0.95);
      this.worldGraphics.stroke();

      // Letter H drawn crisply on the landing pad
      this.worldGraphics.fillStyle(0x6ee7b7, 0.88);
      this.worldGraphics.fillRect(ex - 16, ey - 18, 6, 36);
      this.worldGraphics.fillRect(ex + 10, ey - 18, 6, 36);
      this.worldGraphics.fillRect(ex - 12, ey - 3, 24, 6);

      if (dist <= EVAC_RADIUS) {
        if (this.evacState !== 'holding') {
          this.evacState = 'holding';
          if (!this.evacSurgeTriggered) {
            this.evacSurgeTriggered = true;
            this.callbacks.onHordeSurge(6);
            this.spawnPopup(ex, ey - 34, 'УДЕРЖИВАЙТЕ ЗОНУ!', '#34d399');
          }
        }
        this.evacHoldSeconds = Math.min(EVAC_HOLD_SECONDS, this.evacHoldSeconds + dt);
      } else {
        this.evacState = 'available';
        // Gentle decay so dodging around zombies feels fair
        this.evacHoldSeconds = Math.max(0, this.evacHoldSeconds - dt * 0.5);
      }

      if (this.evacHoldSeconds > 0) {
        const pct = Math.min(1, this.evacHoldSeconds / EVAC_HOLD_SECONDS);
        this.worldGraphics.lineStyle(6, 0x34d399, 1);
        this.worldGraphics.beginPath();
        this.worldGraphics.arc(ex, ey, EVAC_RADIUS + 6, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        this.worldGraphics.stroke();
      }

      if (this.evacHoldSeconds >= EVAC_HOLD_SECONDS) {
        this.evacState = 'complete';
        const qDone = this.getQuestsCompleted();
        const allBonusCash = qDone >= this.quests.length ? 80 : 0;
        const allBonusScrap = qDone >= this.quests.length ? 3 : 0;
        audioEngine.playExtractionSuccess();
        this.callbacks.onExtractionComplete(150 + allBonusCash, 5 + allBonusScrap, qDone);
      }
    }

    // 5. Orbiting directional compass chevron around the survivor
    this.drawCompassChevron(playerX, playerY);
  }

  private drawCompassChevron(px: number, py: number): void {
    let targetX: number | null = null;
    let targetY: number | null = null;
    let color = 0x34d399;

    if (this.evacState === 'available' || this.evacState === 'holding') {
      targetX = this.evacPos.x;
      targetY = this.evacPos.y;
      color = 0x34d399;
    } else if (this.activeEvent && (this.activeEvent.kind === 'airdrop' || this.activeEvent.kind === 'radio_beacon')) {
      targetX = this.activeEvent.x;
      targetY = this.activeEvent.y;
      color = this.activeEvent.kind === 'airdrop' ? 0xfacc15 : 0x38bdf8;
    } else {
      let bestDist: number = Number.POSITIVE_INFINITY;
      for (let i = 0; i < this.beacons.length; i++) {
        const b = this.beacons[i];
        if (b.collected) continue;
        const d = Math.hypot(b.x - px, b.y - py);
        if (d < bestDist) {
          bestDist = d;
          targetX = b.x;
          targetY = b.y;
          color = 0x38bdf8;
        }
      }
    }

    if (targetX === null || targetY === null) return;
    const dist = Math.hypot(targetX - px, targetY - py);
    if (dist < 100) return;

    const ang = Math.atan2(targetY - py, targetX - px);
    const orbitR = 54;
    const tipX = px + Math.cos(ang) * (orbitR + 8);
    const tipY = py + Math.sin(ang) * (orbitR + 8);
    const leftX = px + Math.cos(ang - 0.22) * orbitR;
    const leftY = py + Math.sin(ang - 0.22) * orbitR;
    const rightX = px + Math.cos(ang + 0.22) * orbitR;
    const rightY = py + Math.sin(ang + 0.22) * orbitR;

    this.compassGraphics.fillStyle(color, 0.92);
    this.compassGraphics.beginPath();
    this.compassGraphics.moveTo(tipX, tipY);
    this.compassGraphics.lineTo(leftX, leftY);
    this.compassGraphics.lineTo(rightX, rightY);
    this.compassGraphics.closePath();
    this.compassGraphics.fill();
  }

  getQuestsSnapshot(): QuestSnapshot[] {
    return this.quests.map((q) => ({ ...q }));
  }

  getBeaconPositions(): Vector2[] {
    const out: Vector2[] = [];
    for (let i = 0; i < this.beacons.length; i++) {
      if (!this.beacons[i].collected) {
        out.push({ x: this.beacons[i].x, y: this.beacons[i].y });
      }
    }
    return out;
  }

  getActiveEventSnapshot(): DynamicEventSnapshot | null {
    if (!this.activeEvent) return null;
    const ev = this.activeEvent;
    return {
      kind: ev.kind,
      title: ev.title,
      subtitle: ev.subtitle,
      x: ev.x,
      y: ev.y,
      progress: ev.progress,
      timeLeft: ev.timeLeft,
      totalTime: ev.totalTime,
    };
  }

  getEvacuationSnapshot(playerX: number, playerY: number): EvacuationSnapshot {
    const distPx = Math.hypot(this.evacPos.x - playerX, this.evacPos.y - playerY);
    return {
      state: this.evacState,
      x: this.evacPos.x,
      y: this.evacPos.y,
      holdProgress: Math.min(1, this.evacHoldSeconds / EVAC_HOLD_SECONDS),
      holdSeconds: this.evacHoldSeconds,
      requiredSeconds: EVAC_HOLD_SECONDS,
      questsDone: this.getQuestsCompleted(),
      questsRequired: EVAC_REQUIRED_QUESTS,
      questsTotal: this.quests.length,
      distMeters: Math.max(0, Math.round(distPx / 12)),
    };
  }

  reset(): void {
    this.worldGraphics.clear();
    this.compassGraphics.clear();
    this.generateRunMissions();
  }

  destroy(): void {
    this.worldGraphics.destroy();
    this.compassGraphics.destroy();
    this.evacLabel.destroy();
    this.eventLabel.destroy();
  }
}
