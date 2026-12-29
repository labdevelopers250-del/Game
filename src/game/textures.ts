import * as THREE from 'three';

export interface ProceduralTextures {
  snowGround: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  icePond: THREE.CanvasTexture;
  woodSiding: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softPuff: THREE.CanvasTexture;
  snowflake: THREE.CanvasTexture;
  lightHalo: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Snow ground sparkle/grain
  const [snowCanvas, sCtx] = makeCanvas(256);
  sCtx.fillStyle = '#dde7f2';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = Math.random() * 1.8 + 0.5;
    sCtx.fillStyle = Math.random() > 0.45 ? 'rgba(255,255,255,0.55)' : 'rgba(176,198,224,0.35)';
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }
  // Subtle wind-swept snow ripples
  for (let i = 0; i < 14; i++) {
    const y = (i / 14) * 256;
    sCtx.strokeStyle = 'rgba(255,255,255,0.28)';
    sCtx.lineWidth = 4;
    sCtx.beginPath();
    sCtx.moveTo(0, y);
    sCtx.bezierCurveTo(85, y + 8, 170, y - 8, 256, y);
    sCtx.stroke();
  }
  const snowGround = new THREE.CanvasTexture(snowCanvas);
  snowGround.wrapS = THREE.RepeatWrapping;
  snowGround.wrapT = THREE.RepeatWrapping;
  snowGround.repeat.set(16, 16);
  snowGround.colorSpace = THREE.SRGBColorSpace;
  snowGround.anisotropy = aniso;

  // 2. Wet winter asphalt road texture
  const [asphCanvas, aCtx] = makeCanvas(256);
  aCtx.fillStyle = '#2c3442';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = 34 + Math.floor(Math.random() * 34);
    aCtx.fillStyle = `rgb(${shade},${shade + 6},${shade + 16})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  // Subtle frost flecks on cleared road
  for (let i = 0; i < 260; i++) {
    aCtx.fillStyle = 'rgba(215, 228, 244, 0.14)';
    aCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const asphalt = new THREE.CanvasTexture(asphCanvas);
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(8, 8);
  asphalt.colorSpace = THREE.SRGBColorSpace;
  asphalt.anisotropy = aniso;

  // 3. Frozen pond crystalline ice texture
  const [iceCanvas, iCtx] = makeCanvas(256);
  const iceGrad = iCtx.createRadialGradient(128, 128, 12, 128, 128, 140);
  iceGrad.addColorStop(0, '#9bd0e8');
  iceGrad.addColorStop(0.6, '#7cb7d6');
  iceGrad.addColorStop(1, '#c8e4f2');
  iCtx.fillStyle = iceGrad;
  iCtx.fillRect(0, 0, 256, 256);
  // Crisp ice cracks
  iCtx.strokeStyle = 'rgba(240, 250, 255, 0.52)';
  iCtx.lineWidth = 1.2;
  for (let c = 0; c < 18; c++) {
    let x = Math.random() * 256;
    let y = Math.random() * 256;
    iCtx.beginPath();
    iCtx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 44;
      y += (Math.random() - 0.5) * 44;
      iCtx.lineTo(x, y);
    }
    iCtx.stroke();
  }
  // Subtle skate swirls
  iCtx.strokeStyle = 'rgba(255,255,255,0.22)';
  iCtx.lineWidth = 0.9;
  for (let s = 0; s < 10; s++) {
    iCtx.beginPath();
    iCtx.arc(40 + Math.random() * 176, 40 + Math.random() * 176, 10 + Math.random() * 22, 0, Math.PI * 1.1);
    iCtx.stroke();
  }
  const icePond = new THREE.CanvasTexture(iceCanvas);
  icePond.colorSpace = THREE.SRGBColorSpace;
  icePond.anisotropy = aniso;

  // 4. Cozy wood siding / log texture
  const [woodCanvas, wCtx] = makeCanvas(128);
  wCtx.fillStyle = '#7e5538';
  wCtx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row++) {
    const y = row * 16;
    const tone = row % 2 === 0 ? '#875c3d' : '#744d32';
    wCtx.fillStyle = tone;
    wCtx.fillRect(0, y, 128, 14);
    wCtx.fillStyle = 'rgba(40, 22, 12, 0.35)';
    wCtx.fillRect(0, y + 14, 128, 2);
  }
  const woodSiding = new THREE.CanvasTexture(woodCanvas);
  woodSiding.wrapS = THREE.RepeatWrapping;
  woodSiding.wrapT = THREE.RepeatWrapping;
  woodSiding.colorSpace = THREE.SRGBColorSpace;
  woodSiding.anisotropy = aniso;

  // 5. Stone chimney texture
  const [stoneCanvas, stCtx] = makeCanvas(128);
  stCtx.fillStyle = '#5c616a';
  stCtx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 === 0 ? 0 : 12;
    for (let col = -1; col < 5; col++) {
      const shade = 86 + Math.floor(Math.random() * 34);
      stCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
      stCtx.fillRect(col * 28 + offset + 2, row * 16 + 2, 24, 12);
    }
  }
  const stoneWall = new THREE.CanvasTexture(stoneCanvas);
  stoneWall.wrapS = THREE.RepeatWrapping;
  stoneWall.wrapT = THREE.RepeatWrapping;
  stoneWall.colorSpace = THREE.SRGBColorSpace;
  stoneWall.anisotropy = aniso;

  // 6. Soft radial contact shadow
  const [shCanvas, shCtx] = makeCanvas(128);
  const shGrad = shCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  shGrad.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
  shGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 7. Soft puff (chimney smoke / snow spray)
  const [pfCanvas, pfCtx] = makeCanvas(64);
  const pfGrad = pfCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  pfGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
  pfGrad.addColorStop(0.6, 'rgba(235,243,252,0.55)');
  pfGrad.addColorStop(1, 'rgba(235,243,252,0)');
  pfCtx.fillStyle = pfGrad;
  pfCtx.fillRect(0, 0, 64, 64);
  const softPuff = new THREE.CanvasTexture(pfCanvas);
  softPuff.colorSpace = THREE.SRGBColorSpace;

  // 8. Crisp snowflake dot
  const [sfCanvas, sfCtx] = makeCanvas(32);
  const sfGrad = sfCtx.createRadialGradient(16, 16, 1, 16, 16, 14);
  sfGrad.addColorStop(0, 'rgba(255,255,255,1)');
  sfGrad.addColorStop(0.45, 'rgba(235,244,255,0.85)');
  sfGrad.addColorStop(1, 'rgba(235,244,255,0)');
  sfCtx.fillStyle = sfGrad;
  sfCtx.fillRect(0, 0, 32, 32);
  const snowflake = new THREE.CanvasTexture(sfCanvas);
  snowflake.colorSpace = THREE.SRGBColorSpace;

  // 9. Warm lantern ground halo
  const [lhCanvas, lhCtx] = makeCanvas(128);
  const lhGrad = lhCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  lhGrad.addColorStop(0, 'rgba(255, 210, 128, 0.72)');
  lhGrad.addColorStop(0.4, 'rgba(255, 190, 96, 0.28)');
  lhGrad.addColorStop(1, 'rgba(255, 180, 80, 0)');
  lhCtx.fillStyle = lhGrad;
  lhCtx.fillRect(0, 0, 128, 128);
  const lightHalo = new THREE.CanvasTexture(lhCanvas);
  lightHalo.colorSpace = THREE.SRGBColorSpace;

  return {
    snowGround,
    asphalt,
    icePond,
    woodSiding,
    stoneWall,
    contactShadow,
    softPuff,
    snowflake,
    lightHalo,
    dispose() {
      snowGround.dispose();
      asphalt.dispose();
      icePond.dispose();
      woodSiding.dispose();
      stoneWall.dispose();
      contactShadow.dispose();
      softPuff.dispose();
      snowflake.dispose();
      lightHalo.dispose();
    },
  };
}
