import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

(function initReal3DTaxi() {
  const container = document.getElementById('taxi3dStage');
  const fallbackImg = document.getElementById('taxiFallbackImg');
  if (!container) return;

  try {
    const width = 340;
    const height = 230;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.set(3.85, 1.85, 4.9);
    camera.lookAt(0, 0.55, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.className = 'taxi-3d-webgl';
    canvas.style.cursor = 'grab';

    // Studio 3-Point Showroom Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xe5e7eb, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.85);
    keyLight.position.set(5, 8, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffd57a, 1.0);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Soft Ground Contact Shadow Plane
    const shadowGeo = new THREE.PlaneGeometry(8, 8);
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.22 });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // -----------------------------------------------------------------------
    // Detailed 3D Indian Yellow Taxi Cab Group
    // -----------------------------------------------------------------------
    const taxi = new THREE.Group();

    const paintYellow = new THREE.MeshPhysicalMaterial({
      color: 0xf5a600,
      metalness: 0.22,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.92,
      roughness: 0.12,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x16202b,
      metalness: 0.15,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1c1f24,
      metalness: 0.25,
      roughness: 0.55,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x181a1f,
      roughness: 0.85,
      metalness: 0.05,
    });
    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff3c4,
      emissiveIntensity: 1.1,
      roughness: 0.1,
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });

    // Helper for rounded box geometry
    function addMesh(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      m.receiveShadow = true;
      taxi.add(m);
      return m;
    }

    // Lower chassis & body
    addMesh(new THREE.BoxGeometry(1.78, 0.52, 3.85), paintYellow, 0, 0.58, 0);
    // Sculpted rounded hood & trunk slope
    addMesh(new THREE.BoxGeometry(1.72, 0.16, 1.15), paintYellow, 0, 0.86, 1.25, 0.08, 0, 0);
    addMesh(new THREE.BoxGeometry(1.72, 0.14, 0.95), paintYellow, 0, 0.85, -1.35, -0.06, 0, 0);
    // Upper Cabin
    addMesh(new THREE.BoxGeometry(1.56, 0.62, 1.95), paintYellow, 0, 1.14, -0.08);
    // Cabin Roof Cap
    addMesh(new THREE.BoxGeometry(1.48, 0.08, 1.72), paintYellow, 0, 1.47, -0.08);

    // Front Windshield & Rear Window (Angled)
    addMesh(new THREE.BoxGeometry(1.46, 0.54, 0.06), glassMat, 0, 1.15, 0.92, -0.28, 0, 0);
    addMesh(new THREE.BoxGeometry(1.46, 0.50, 0.06), glassMat, 0, 1.15, -1.06, 0.24, 0, 0);
    // Side Windows (Left & Right)
    addMesh(new THREE.BoxGeometry(0.05, 0.44, 1.62), glassMat, 0.79, 1.16, -0.08);
    addMesh(new THREE.BoxGeometry(0.05, 0.44, 1.62), glassMat, -0.79, 1.16, -0.08);
    // B-Pillars
    addMesh(new THREE.BoxGeometry(1.6, 0.48, 0.09), darkTrimMat, 0, 1.16, -0.06);

    // Illuminated TAXI Roof Sign
    addMesh(new THREE.BoxGeometry(0.68, 0.2, 0.28), darkTrimMat, 0, 1.6, 0.05);
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 256;
    signCanvas.height = 96;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = '#ffbe26';
    sctx.fillRect(0, 0, 256, 96);
    sctx.fillStyle = '#1c1f24';
    sctx.font = 'bold 58px Poppins, Arial, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('TAXI', 128, 52);
    const signTex = new THREE.CanvasTexture(signCanvas);
    const signFaceMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffb71b, emissiveIntensity: 0.35 });
    addMesh(new THREE.PlaneGeometry(0.62, 0.16), signFaceMat, 0, 1.6, 0.195);
    addMesh(new THREE.PlaneGeometry(0.62, 0.16), signFaceMat, 0, 1.6, -0.095, 0, Math.PI, 0);

    // Chrome Front Grille & Bumpers
    addMesh(new THREE.BoxGeometry(0.92, 0.26, 0.08), chromeMat, 0, 0.57, 1.94);
    addMesh(new THREE.BoxGeometry(0.84, 0.2, 0.09), darkTrimMat, 0, 0.57, 1.95);
    addMesh(new THREE.BoxGeometry(1.86, 0.14, 0.16), chromeMat, 0, 0.36, 1.97);
    addMesh(new THREE.BoxGeometry(1.86, 0.14, 0.16), chromeMat, 0, 0.36, -1.97);

    // Round Headlights & Chrome Rings
    for (const sx of [-0.62, 0.62]) {
      addMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 24), chromeMat, sx, 0.65, 1.92, Math.PI / 2, 0, 0);
      addMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 24), headLightMat, sx, 0.65, 1.93, Math.PI / 2, 0, 0);
      // Amber turn indicators
      addMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff6b00, emissiveIntensity: 0.4 }), sx, 0.48, 1.94, Math.PI / 2, 0, 0);
      // Red Rear Taillights
      addMesh(new THREE.BoxGeometry(0.24, 0.18, 0.08), tailLightMat, sx, 0.63, -1.94);
      // Side Mirrors
      addMesh(new THREE.BoxGeometry(0.2, 0.11, 0.12), darkTrimMat, sx > 0 ? 0.94 : -0.94, 0.96, 0.62);
    }

    // Checkered Taxi Side Stripe
    addMesh(new THREE.BoxGeometry(1.81, 0.07, 2.3), darkTrimMat, 0, 0.62, -0.05);

    // 4 Spinning Wheels (Rubber Tire + Alloy Rim + Hub)
    const wheels = [];
    const wheelCoords = [
      [-0.86, 0.35, 1.24],
      [0.86, 0.35, 1.24],
      [-0.86, 0.35, -1.24],
      [0.86, 0.35, -1.24],
    ];
    for (const [wx, wy, wz] of wheelCoords) {
      const wGroup = new THREE.Group();
      wGroup.position.set(wx, wy, wz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 28), rubberMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wGroup.add(tire);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.255, 20), chromeMat);
      rim.rotation.z = Math.PI / 2;
      wGroup.add(rim);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.27, 16), darkTrimMat);
      cap.rotation.z = Math.PI / 2;
      wGroup.add(cap);

      taxi.add(wGroup);
      wheels.push(wGroup);
    }

    scene.add(taxi);

    // Hide 2D fallback & mount WebGL 3D canvas
    if (fallbackImg) fallbackImg.style.display = 'none';
    container.insertBefore(canvas, container.firstChild);

    // Interactive All-Dimension Drag + Smooth 360° Auto-Orbit
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let rotY = 0.55;
    let rotX = 0.06;

    canvas.addEventListener('pointerdown', (e) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      canvas.style.cursor = 'grabbing';
    });
    window.addEventListener('pointerup', () => {
      isDragging = false;
      canvas.style.cursor = 'grab';
    });
    window.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      rotY += (e.clientX - prevX) * 0.012;
      rotX = Math.max(-0.45, Math.min(0.65, rotX + (e.clientY - prevY) * 0.008));
      prevX = e.clientX;
      prevY = e.clientY;
    });

    let t = 0;
    function animate() {
      requestAnimationFrame(animate);
      t += 0.014;
      if (!isDragging) {
        rotY += 0.011; // Smooth continuous full 360° rotation!
        rotX = Math.sin(t * 0.7) * 0.14 + 0.08; // Gentle 3D elevation pitch!
      }
      taxi.rotation.y = rotY;
      taxi.rotation.x = rotX;
      taxi.position.y = Math.sin(t * 1.4) * 0.04;
      wheels.forEach((w) => (w.rotation.x += 0.06));
      renderer.render(scene, camera);
    }
    animate();
  } catch {
    // Fallback to clean 2D image if WebGL unavailable
  }
})();
