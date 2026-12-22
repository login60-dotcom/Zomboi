import type { JoystickState, TouchInputState } from '../types';

function createEmptyJoystick(): JoystickState {
  return {
    active: false,
    x: 0,
    y: 0,
    magnitude: 0,
    angle: 0,
  };
}

/**
 * Shared touch input state read by Phaser scenes every frame without React re-renders.
 * Ready to accept right-thumb combat controls in Stages 2-4.
 */
class InputSystemImpl {
  readonly state: TouchInputState = {
    move: createEmptyJoystick(),
    sprint: false,
    fire: false,
    aim: createEmptyJoystick(),
    reload: false,
    grenade: false,
    mine: false,
    switchWeapon: false,
    medkit: false,
  };

  setMoveVector(x: number, y: number, active: boolean): void {
    const mag = Math.hypot(x, y);
    if (!active || mag < 0.08) {
      this.state.move.active = active;
      this.state.move.x = 0;
      this.state.move.y = 0;
      this.state.move.magnitude = 0;
      return;
    }

    const clampedMag = Math.min(1, mag);
    const nx = x / mag;
    const ny = y / mag;
    // Slight response curve for precise slow walking vs full jog
    const eased = Math.pow(clampedMag, 1.12);

    this.state.move.active = true;
    this.state.move.x = nx * eased;
    this.state.move.y = ny * eased;
    this.state.move.magnitude = eased;
    this.state.move.angle = Math.atan2(ny, nx);
  }

  resetMove(): void {
    this.state.move.active = false;
    this.state.move.x = 0;
    this.state.move.y = 0;
    this.state.move.magnitude = 0;
  }

  setSprint(pressed: boolean): void {
    this.state.sprint = pressed;
  }

  setFire(pressed: boolean): void {
    this.state.fire = pressed;
  }

  setAimVector(x: number, y: number, active: boolean): void {
    const mag = Math.hypot(x, y);
    if (!active || mag < 0.08) {
      this.state.aim.active = active;
      this.state.aim.x = 0;
      this.state.aim.y = 0;
      this.state.aim.magnitude = 0;
      return;
    }

    const clampedMag = Math.min(1, mag);
    const nx = x / mag;
    const ny = y / mag;
    this.state.aim.active = true;
    this.state.aim.x = nx * clampedMag;
    this.state.aim.y = ny * clampedMag;
    this.state.aim.magnitude = clampedMag;
    this.state.aim.angle = Math.atan2(ny, nx);
  }

  resetAim(): void {
    this.state.aim.active = false;
    this.state.aim.x = 0;
    this.state.aim.y = 0;
    this.state.aim.magnitude = 0;
  }

  requestReload(): void {
    this.state.reload = true;
  }

  consumeReload(): boolean {
    if (!this.state.reload) return false;
    this.state.reload = false;
    return true;
  }

  requestGrenade(): void {
    this.state.grenade = true;
  }

  consumeGrenade(): boolean {
    if (!this.state.grenade) return false;
    this.state.grenade = false;
    return true;
  }

  requestMine(): void {
    this.state.mine = true;
  }

  consumeMine(): boolean {
    if (!this.state.mine) return false;
    this.state.mine = false;
    return true;
  }

  requestSwitchWeapon(): void {
    this.state.switchWeapon = true;
  }

  consumeSwitchWeapon(): boolean {
    if (!this.state.switchWeapon) return false;
    this.state.switchWeapon = false;
    return true;
  }

  requestMedkit(): void {
    this.state.medkit = true;
  }

  consumeMedkit(): boolean {
    if (!this.state.medkit) return false;
    this.state.medkit = false;
    return true;
  }

  resetAll(): void {
    this.resetMove();
    this.resetAim();
    this.state.sprint = false;
    this.state.fire = false;
    this.state.reload = false;
    this.state.grenade = false;
    this.state.mine = false;
    this.state.switchWeapon = false;
    this.state.medkit = false;
  }
}

export const InputSystem = new InputSystemImpl();
