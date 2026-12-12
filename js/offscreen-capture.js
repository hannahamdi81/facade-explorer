/* =========================================================
   OFFSCREEN CAPTURE (Snap in room AR)
   In WebXR the page canvas draws into the AR compositor, so it can't simply be copied.
   Instead, INSIDE the AR frame (right after it is drawn), we draw once more into an
   offscreen render target: the camera picture (a texture) + the 3D scene, then read the
   pixels back (readPixels) into a 2D canvas. That 2D canvas is used for photos and video.
   ========================================================= */
import * as THREE from "three";

export function createOffscreen(renderer) {
  let rt = null, buf = null, img = null;
  const cv = document.createElement("canvas"), cg = cv.getContext("2d");
  const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, flipY: { value: 0 } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    // the camera picture is already sRGB: copy it as it is
    fragmentShader: "uniform sampler2D map; uniform float flipY; varying vec2 vUv; void main() { vec2 uv = vec2(vUv.x, mix(vUv.y, 1.0 - vUv.y, flipY)); gl_FragColor = texture2D(map, uv); }",
  });
  bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat));

  function target(W, H) {
    if (rt && rt.width === W && rt.height === H) return;
    if (rt) rt.dispose();
    rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, depthBuffer: true });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    rt.texture.internalFormat = "RGBA8";   // plain bytes (not an sRGB texture), the same for the anti-aliasing buffer
    rt.isXRRenderTarget = true;            // three.js: the shaders write sRGB colours into this target (like the screen), not linear
    buf = new Uint8Array(W * H * 4);
    img = new ImageData(new Uint8ClampedArray(buf.buffer), W, H);
    cv.width = W; cv.height = H;
  }

  return {
    /* draw bg texture (optional) + scene into g (W × H). Throws with a clear message if something fails. */
    capture(g, W, H, { scene, camera, bgTexture = null, flipBg = false, hide = [] }) {
      target(W, H);
      const prevRT = renderer.getRenderTarget(), prevXR = renderer.xr.enabled, prevAuto = renderer.autoClear;
      const prevColor = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
      const hidden = hide.filter((o) => o && o.visible);
      const gl = renderer.getContext(); gl.getError();   // clear old errors
      try {
        renderer.xr.enabled = false;         // use OUR camera, not the AR headset cameras
        renderer.setRenderTarget(rt);
        renderer.autoClear = false;
        renderer.setClearColor(0x000000, 1); renderer.clear(true, true, true);   // black: the same in linear and sRGB
        if (bgTexture) { bgMat.uniforms.map.value = bgTexture; bgMat.uniforms.flipY.value = flipBg ? 1 : 0; renderer.render(bgScene, bgCam); renderer.clearDepth(); }
        hidden.forEach((o) => (o.visible = false));
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
      } finally {
        hidden.forEach((o) => (o.visible = true));
        renderer.autoClear = prevAuto; renderer.setClearColor(prevColor, prevAlpha);
        renderer.xr.enabled = prevXR; renderer.setRenderTarget(prevRT);
      }
      const gle = gl.getError();
      if (gle) throw new Error(`WebGL error ${gle} while reading pixels`);
      // an empty (one-colour) picture means the drawing did not reach the target
      let same = true;
      for (let i = 1; i < 64 && same; i++) { const k = (Math.floor((i * 7919) % (W * H))) * 4; if (buf[k] !== buf[0] || buf[k + 1] !== buf[1] || buf[k + 2] !== buf[2]) same = false; }
      if (same) throw new Error("the captured picture is empty");
      cg.putImageData(img, 0, 0);
      // readPixels gives the picture upside down: flip it while copying
      g.save(); g.translate(0, H); g.scale(1, -1); g.drawImage(cv, 0, 0, W, H); g.restore();
      return true;
    },
    dispose() { if (rt) rt.dispose(); bgMat.dispose(); },
  };
}
