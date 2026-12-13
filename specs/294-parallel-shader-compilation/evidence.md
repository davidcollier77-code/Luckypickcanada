# Evidence — Spec 294 support probe

**Date**: 2026-12-13
**Task**: Spec 294 device-support gate (T003–T005). Support probe only; no experiment code was
written or run.
**Question**: Do the available browsers expose `KHR_parallel_shader_compile` on WebGL 1 and
WebGL 2?

## Method

- Playwright 1.65.2, Chromium 159.0.8154.6 (build 1255), headless, Linux x86_64.
- A read-only page script created one 64 × 64 canvas per context. For each context it read the
  supported extension list, called `getExtension('KHR_parallel_shader_compile')`, read
  `COMPLETION_STATUS_KHR`, and recorded the unmasked renderer.
- Chrome `SystemInfo.getInfo` recorded the feature status, display type and native GL extension
  list.
- Five configurations:

| Configuration | Viewport | DPR | Input |
| --- | --- | --- | --- |
| Standard desktop | 1280 × 720 | 1 | mouse |
| Standard mobile | 360 × 732 | 3 | touch; Pixel 10 / Android 16 emulation profile |
| Standard tablet | 834 × 1112 | 3 | touch; same mobile session, viewport resized |
| SwiftShader desktop | 1280 × 720 | 1 | mouse |
| SwiftShader mobile | 360 × 732 | 3 | touch; Pixel 10 / Android 16 emulation profile |

"Standard" is the default Playwright Chromium launch. "SwiftShader" is an explicit launch
configuration with software WebGL enabled. Both use the same software renderer in this VM.

## Results

Renderer on every run:

```text
ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)
```

Display type `ANGLE_SWIFTSHADER`; driver `SwANGLE 5.0.0`; GL version
`OpenGL ES 3.0 (ANGLE 2.1.29394 git hash: 29d18232e803)`.

| Configuration | WebGL 1 extensions | WebGL 2 extensions | Extension, WebGL 1 | Extension, WebGL 2 |
| --- | --- | --- | --- | --- |
| Standard desktop | 35 | 30 | absent | absent |
| Standard mobile | 35 | 30 | absent | absent |
| Standard tablet | 35 | 30 | absent | absent |
| SwiftShader desktop | 36 | 31 | absent | absent |
| SwiftShader mobile | 36 | 31 | absent | absent |

"Absent" means all three checks were false: the name was not in `getSupportedExtensions()`,
`getExtension()` returned `null`, and no `COMPLETION_STATUS_KHR` value was available. The name did
not appear in the native ANGLE `glExtensions` list either. WebGL 1 and WebGL 2 contexts were
created in every run.

Feature status:

| Launch | `webgl` | `gpu_compositing` | `rasterization` | `opengl` |
| --- | --- | --- | --- | --- |
| Standard | `unavailable_software` | `disabled_software` | `disabled_software` | `disabled_off` |
| SwiftShader | `enabled` | `enabled` | `enabled` | `enabled_on` |

The Standard launch reported WebGL as `unavailable_software`, but a working WebGL context and the
extension list were still available. The extension was absent in both launch modes.

## What this shows

- In this software-rendered environment, the extension is not exposed on WebGL 1 or WebGL 2.
- The result is the same at desktop, mobile and tablet viewports, and with both launch modes.

## What this does not show

- It does not show that real hardware lacks the extension. This VM has no `/dev/dri` and no
  `/dev/nvidia*`; every run used SwiftShader.
- The mobile and tablet rows are emulation profiles, not devices. The tablet row is a viewport
  resize in the mobile session, not a second browser engine.
- Only Chromium is installed. Firefox, WebKit/Safari, real Android Chrome and iOS browsers were not
  available.
- Therefore SC-001 is not met, T003 and T004 are not complete, and the device-support gate stays
  open. This probe cannot close the experiment as not applicable.

## Gate status

**OPEN.** The experiment must not start until a real desktop browser and at least one real mobile
or tablet browser are recorded, and at least one of them reports the extension. See
[checklists/requirements.md](./checklists/requirements.md).

## Device-neutral hardware check

Run this on any available desktop browser and on any available phone or tablet browser. No specific
model is required. The check is read-only: it creates a throwaway canvas and does not change the
application or the experiment.

1. Open any page in the target browser and open the developer console.
2. Paste the script below and run it.
3. Record the JSON result with the browser name and version and the operating system.

```js
(() => {
  const read = (kind) => {
    const gl = document.createElement('canvas').getContext(kind);
    if (!gl) return { available: false };
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      available: true,
      khr: Boolean(gl.getExtension('KHR_parallel_shader_compile')),
      extensionCount: (gl.getSupportedExtensions() || []).length,
      renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    };
  };
  const result = { browser: navigator.userAgent, webgl1: read('webgl'), webgl2: read('webgl2') };
  console.log(JSON.stringify(result, null, 2));
  return result;
})();
```

| Result | Meaning |
| --- | --- |
| `khr: true` in either context | That device supports the extension. Record it and continue to the experiment gate. |
| `khr: false` in both contexts | That device does not support the extension. Record it as unsupported. |

The gate passes only when the record contains at least one supporting target after the desktop and
mobile or tablet checks. A pass is permission to run the experiment, not a production decision.
Extension presence alone does not measure the compile wait.
