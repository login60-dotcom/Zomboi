import Phaser from 'phaser';
import type {
  BuildingDef,
  CombatObstacleRect,
  MapDistrictData,
  MinimapData,
  MinimapRect,
  ObstacleMaterial,
  PropDef,
  Vector2,
  VehicleDef,
} from '../types';

export interface RayHit {
  x: number;
  y: number;
  t: number;
  material: ObstacleMaterial;
}

/**
 * Manages Arcade Physics static obstacle colliders, exports minimap geometry,
 * and performs fast ray-segment checks against solid cover for bullets & auto-aim.
 */
export class CollisionSystem {
  private readonly scene: Phaser.Scene;
  readonly staticGroup: Phaser.Physics.Arcade.StaticGroup;
  private minimapObstacles: MinimapRect[] = [];
  private combatRects: CombatObstacleRect[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.staticGroup = scene.physics.add.staticGroup();
  }

  private addStaticRect(
    x: number,
    y: number,
    w: number,
    h: number,
    material: ObstacleMaterial
  ): void {
    const zone = this.scene.add.zone(x + w / 2, y + h / 2, w, h);
    this.scene.physics.add.existing(zone, true);
    const body = zone.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(w, h);
    body.updateFromGameObject();
    this.staticGroup.add(zone);
    this.combatRects.push({ x, y, w, h, material });
  }

  registerBuilding(b: BuildingDef): void {
    this.addStaticRect(b.x + 2, b.y + 4, b.w - 4, b.h - 4, 'concrete');
    this.minimapObstacles.push({
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      kind: 'building',
    });
  }

  registerVehicle(v: VehicleDef): void {
    const isBox = v.kind === 'ambulance' || v.kind === 'van';
    const rawW = isBox ? 142 : 118;
    const rawH = isBox ? 64 : 58;
    const cos = Math.abs(Math.cos(v.rotation));
    const sin = Math.abs(Math.sin(v.rotation));
    const isMostlyVertical = sin > cos;

    const colW = isMostlyVertical ? rawH * 0.9 : rawW * 0.88;
    const colH = isMostlyVertical ? rawW * 0.88 : rawH * 0.9;

    this.addStaticRect(v.x - colW / 2, v.y - colH / 2, colW, colH, 'metal');
    this.minimapObstacles.push({
      x: v.x,
      y: v.y,
      w: rawW,
      h: rawH,
      rotation: v.rotation,
      kind: 'vehicle',
    });
  }

  registerProp(p: PropDef): void {
    if (!p.collidable) return;
    const rot = p.rotation ?? 0;
    const vertical = Math.abs(Math.sin(rot)) > Math.abs(Math.cos(rot));

    switch (p.kind) {
      case 'barrier': {
        const w = vertical ? 20 : 72;
        const h = vertical ? 72 : 20;
        this.addStaticRect(p.x - w / 2, p.y - h / 2, w, h, 'concrete');
        this.minimapObstacles.push({ x: p.x, y: p.y, w, h, kind: 'barrier' });
        break;
      }
      case 'sandbags': {
        const w = vertical ? 22 : 62;
        const h = vertical ? 62 : 22;
        this.addStaticRect(p.x - w / 2, p.y - h / 2, w, h, 'concrete');
        this.minimapObstacles.push({ x: p.x, y: p.y, w, h, kind: 'barrier' });
        break;
      }
      case 'dumpster': {
        const w = vertical ? 36 : 64;
        const h = vertical ? 64 : 36;
        this.addStaticRect(p.x - w / 2, p.y - h / 2, w, h, 'metal');
        break;
      }
      case 'crate': {
        this.addStaticRect(p.x - 18, p.y - 18, 36, 36, 'wood');
        break;
      }
      case 'barrel_fire':
      case 'barrel_rust': {
        this.addStaticRect(p.x - 12, p.y - 12, 24, 24, 'metal');
        break;
      }
      case 'lamp': {
        this.addStaticRect(p.x - 7, p.y - 7, 14, 14, 'metal');
        break;
      }
      case 'fence_h': {
        // Chain-link fences stop player movement but visually stay slim
        this.addStaticRect(p.x - 46, p.y - 6, 92, 12, 'metal');
        this.minimapObstacles.push({ x: p.x, y: p.y, w: 92, h: 12, kind: 'barrier' });
        break;
      }
      case 'fence_v': {
        this.addStaticRect(p.x - 6, p.y - 46, 12, 92, 'metal');
        this.minimapObstacles.push({ x: p.x, y: p.y, w: 12, h: 92, kind: 'barrier' });
        break;
      }
      default:
        break;
    }
  }

  /** Fast slab-intersection test returning the closest obstacle hit along segment (x1,y1)->(x2,y2) */
  raycastSegment(x1: number, y1: number, x2: number, y2: number): RayHit | null {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let closestT = 1.0001;
    let hitMaterial: ObstacleMaterial = 'concrete';

    for (let i = 0; i < this.combatRects.length; i++) {
      const r = this.combatRects[i];
      let tmin = 0;
      let tmax = closestT;

      if (Math.abs(dx) < 1e-6) {
        if (x1 < r.x || x1 > r.x + r.w) continue;
      } else {
        const invD = 1 / dx;
        let t1 = (r.x - x1) * invD;
        let t2 = (r.x + r.w - x1) * invD;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dy) < 1e-6) {
        if (y1 < r.y || y1 > r.y + r.h) continue;
      } else {
        const invD = 1 / dy;
        let t1 = (r.y - y1) * invD;
        let t2 = (r.y + r.h - y1) * invD;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (tmin >= 0 && tmin < closestT) {
        closestT = tmin;
        hitMaterial = r.material;
      }
    }

    if (closestT <= 1) {
      return {
        x: x1 + dx * closestT,
        y: y1 + dy * closestT,
        t: closestT,
        material: hitMaterial,
      };
    }
    return null;
  }

  hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    return this.raycastSegment(x1, y1, x2, y2) === null;
  }

  buildMinimapData(map: MapDistrictData, targets: Vector2[] = []): MinimapData {
    return {
      worldWidth: map.worldWidth,
      worldHeight: map.worldHeight,
      obstacles: this.minimapObstacles,
      roads: map.roads.map((r) => ({
        x: r.x,
        y: r.y,
        w: r.w,
        h: r.h,
        kind: 'road',
      })),
      fires: map.props
        .filter((p) => p.kind === 'barrel_fire')
        .map((p) => ({ x: p.x, y: p.y })),
      targets,
      spawn: { ...map.spawn },
    };
  }

  bindSurvivor(survivorObject: Phaser.GameObjects.GameObject): void {
    this.scene.physics.add.collider(survivorObject, this.staticGroup);
  }
}
