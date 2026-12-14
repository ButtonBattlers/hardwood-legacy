import * as THREE from 'three';
import { COURT } from '../sim/court';
import type { OneOnOneGame } from '../sim/game';

export type CameraMode = 'broadcast' | 'chase' | 'top';
const MODES: CameraMode[] = ['broadcast', 'chase', 'top'];
const PPM = 60;

function courtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 15 * PPM;
  c.height = 14 * PPM;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#c98e4b';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(0,0,0,0.05)';
  for (let x = 0; x < c.width; x += 18) if ((x / 18) % 2 === 0) g.fillRect(x, 0, 9, c.height);
  const X = (x: number) => (x + 7.5) * PPM;
  const Z = (z: number) => z * PPM;
  g.fillStyle = '#7a3b2e';
  g.fillRect(X(-2.45), 0, 4.9 * PPM, 5.8 * PPM);
  g.strokeStyle = '#f4f1ea';
  g.lineWidth = 4;
  g.strokeRect(X(-2.45), 0, 4.9 * PPM, 5.8 * PPM);
  g.beginPath(); g.arc(X(0), Z(5.8), 1.8 * PPM, 0, Math.PI * 2); g.stroke();
  const z1 = COURT.hoopZ + Math.sqrt(COURT.threeRadius ** 2 - 6.6 ** 2);
  const a0 = Math.atan2(z1 - COURT.hoopZ, 6.6);
  g.beginPath(); g.moveTo(X(-6.6), 0); g.lineTo(X(-6.6), Z(z1)); g.stroke();
  g.beginPath(); g.moveTo(X(6.6), 0); g.lineTo(X(6.6), Z(z1)); g.stroke();
  g.beginPath(); g.arc(X(0), Z(COURT.hoopZ), COURT.threeRadius * PPM, a0, Math.PI - a0); g.stroke();
  g.beginPath(); g.arc(X(0), Z(COURT.hoopZ), 1.25 * PPM, 0, Math.PI); g.stroke();
  g.beginPath(); g.moveTo(X(-0.9), Z(1.2)); g.lineTo(X(0.9), Z(1.2)); g.stroke();
  g.beginPath(); g.arc(X(0), Z(14), 1.8 * PPM, Math.PI, Math.PI * 2); g.stroke();
  g.strokeRect(2, 2, c.width - 4, c.height - 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class GameView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  mode: CameraMode = 'broadcast';
  private playerGroups: THREE.Group[] = [];
  private ball: THREE.Mesh;
  private look = new THREE.Vector3(0, 1, 5.5);

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x14161c);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(4, 14, 10);
    this.scene.add(sun);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 14), new THREE.MeshStandardMaterial({ map: courtTexture(), roughness: 0.6 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 7);
    this.scene.add(floor);
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x23262f }));
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, -0.02, 7);
    this.scene.add(apron);
    this.buildHoop();

    const colors = [0x2f7bff, 0xe5484d];
    for (let i = 0; i < 2; i++) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: colors[i] });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.3, 16), mat);
      body.position.y = 0.85;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe0b894 }));
      head.position.y = 1.65;
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      nose.position.set(0, 1.2, 0.3);
      grp.add(body, head, nose);
      this.scene.add(grp);
      this.playerGroups.push(grp);
    }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(COURT.ballRadius, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff7a1a }));
    this.scene.add(this.ball);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  private buildHoop(): void {
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, 0.05), white);
    board.position.set(0, 3.425, COURT.boardZ - 0.03);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(COURT.rimRadius, 0.02, 8, 24), new THREE.MeshStandardMaterial({ color: 0xff5a1f }));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(COURT.hoopX, COURT.hoopY, COURT.hoopZ);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(COURT.rimRadius, 0.14, 0.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.6 }));
    net.position.set(COURT.hoopX, COURT.hoopY - 0.2, COURT.hoopZ);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 10), new THREE.MeshStandardMaterial({ color: 0x555a66 }));
    pole.position.set(0, 1.8, -0.8);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.9), new THREE.MeshStandardMaterial({ color: 0x555a66 }));
    arm.position.set(0, 3.5, 0.15);
    this.scene.add(board, rim, net, pole, arm);
  }

  resize(): void {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  cycleCamera(): void {
    this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length];
  }

  render(game: OneOnOneGame | null): void {
    let camPos = new THREE.Vector3(0, 8.5, 15.5);
    let lookAt = new THREE.Vector3(0, 1, 5.5);
    this.camera.up.set(0, 1, 0);
    if (game) {
      game.players.forEach((p, i) => {
        const grp = this.playerGroups[i];
        const jump = p.jumpTimer > 0 ? 0.35 * Math.sin(Math.PI * (1 - p.jumpTimer / 0.45)) : 0;
        grp.position.set(p.x, jump, p.z);
        grp.rotation.y = Math.atan2(p.fx, p.fz);
        grp.scale.y = p.exhausted ? 0.93 : 1;
      });
      this.ball.position.set(game.ball.x, game.ball.y, game.ball.z);
      const me = game.players[0];
      if (this.mode === 'chase') {
        const dx = me.x - COURT.hoopX, dz = me.z - COURT.hoopZ;
        const d = Math.hypot(dx, dz) || 1;
        camPos = new THREE.Vector3(me.x + (dx / d) * 5, 3.4, Math.min(18, me.z + (dz / d) * 5));
        lookAt = new THREE.Vector3(me.x - (dx / d) * 3, 1.2, me.z - (dz / d) * 3);
      }
    }
    if (this.mode === 'top') {
      camPos = new THREE.Vector3(0, 19, 7.5);
      lookAt = new THREE.Vector3(0, 0, 7.5);
      this.camera.up.set(0, 0, -1);
    }
    this.camera.position.lerp(camPos, 0.1);
    this.look.lerp(lookAt, 0.1);
    this.camera.lookAt(this.look);
    this.renderer.render(this.scene, this.camera);
  }
}
