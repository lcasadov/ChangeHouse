import { framing, type Shot, SWAY, type View } from './camera';
import { JOURNEY_PHOTOS, type PhotoId } from './photos';
import { reliefMesh } from './relief';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders';

export interface SceneState {
  /** Segundos de fuego y agua; quieto mientras no cambie. */
  time: number;
  /** Posición del ratón, de -1 a 1 en cada eje. */
  sway: readonly [number, number];
}

export interface JourneyRenderer {
  has: (photo: PhotoId) => boolean;
  load: (photo: PhotoId, image: TexImageSource) => void;
  resize: (width: number, height: number) => void;
  /**
   * Dibuja las fotos de atrás adelante y se salta las que aún no se han cargado. Devuelve `false`
   * si todavía no puede dibujar.
   */
  draw: (shots: readonly Shot[], view: View, scene: SceneState) => boolean;
  dispose: () => void;
}

const COLUMNS = 300;
const ROWS = 200;
const INDEX_COUNT = COLUMNS * ROWS * 6;
const UNIFORMS = [
  'uFocus',
  'uScale',
  'uCentre',
  'uSway',
  'uTravel',
  'uTime',
  'uAlpha',
  'uHole',
  'uFire',
  'uCorners',
  'uHoles',
  'uHearthTop',
  'uHearthBottom',
] as const;

interface PhotoResources {
  texture: WebGLTexture;
  mesh: WebGLVertexArrayObject;
  vertices: WebGLBuffer;
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render/i;

/** El navegador dibuja con el procesador: máquinas virtuales, escritorios remotos o sin controlador. */
function drawsBySoftware(gl: WebGL2RenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return info !== null && SOFTWARE.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
}

interface Build {
  program: WebGLProgram;
  /** El navegador ya sabe el resultado: preguntarlo no deja la página parada. */
  finished: () => boolean;
  /** Comprueba el resultado y libera lo que ya no hace falta. */
  works: () => boolean;
  /** Borra los sombreadores, se haya comprobado o no el resultado. */
  release: () => void;
}

/** Pide compilar y enlazar el programa, en segundo plano si el navegador sabe hacerlo. */
function buildProgram(gl: WebGL2RenderingContext): Build {
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as {
    COMPLETION_STATUS_KHR: number;
  } | null;
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ].map(([type, source]) => {
    const shader = gl.createShader(type as number);
    if (!shader) return null;
    gl.shaderSource(shader, source as string);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.bindAttribLocation(program, 0, 'aPoint');
  gl.linkProgram(program);
  // Repetirlo no hace nada: borrar un sombreador ya borrado se ignora
  const release = () => {
    for (const shader of shaders) gl.deleteShader(shader);
  };
  return {
    program,
    release,
    finished: () =>
      !parallel || Boolean(gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)),
    works() {
      const linked =
        shaders.every((shader) => shader && gl.getShaderParameter(shader, gl.COMPILE_STATUS)) &&
        Boolean(gl.getProgramParameter(program, gl.LINK_STATUS));
      // El programa enlazado ya no necesita los sombreadores
      release();
      if (!linked) gl.deleteProgram(program);
      return linked;
    },
  };
}

type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

/**
 * Único módulo que habla con WebGL. Devuelve `null` si el navegador no puede dibujar el recorrido;
 * si lo descubre o pierde esa capacidad más tarde, llama a `onLost` y deja de dibujar.
 */
export function createRenderer(
  canvas: HTMLCanvasElement,
  onLost: () => void,
): JourneyRenderer | null {
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    premultipliedAlpha: false,
    // Sin tarjeta gráfica, dibujar por software dejaría la página sin responder
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl || drawsBySoftware(gl)) return null;
  const build = buildProgram(gl);
  const { program } = build;

  const photos = new Map<PhotoId, PhotoResources>();
  let uniforms: Uniforms | null = null;
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  // Todas las fotos comparten los triángulos: solo cambia la profundidad de los vértices
  const triangles = gl.createBuffer();
  let trianglesReady = false;
  let lost = false;

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  /** Pone en uso el programa ya compilado; `false` si no funciona. */
  const activate = (): boolean => {
    if (!build.works()) return false;
    gl.useProgram(program);
    uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as Uniforms;
    return true;
  };
  if (build.finished() && !activate()) return null;

  const handleLost = () => {
    lost = true;
    onLost();
  };
  canvas.addEventListener('webglcontextlost', handleLost);

  const buildMesh = (photo: PhotoId): Pick<PhotoResources, 'mesh' | 'vertices'> => {
    const relief = reliefMesh(JOURNEY_PHOTOS[photo].relief, COLUMNS, ROWS);
    const mesh = gl.createVertexArray();
    const vertices = gl.createBuffer();
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, relief.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
    if (!trianglesReady) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, relief.indices, gl.STATIC_DRAW);
    trianglesReady = true;
    gl.bindVertexArray(null);
    return { mesh, vertices };
  };

  const buildTexture = (image: TexImageSource): WebGLTexture => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (anisotropy) gl.texParameteri(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return texture;
  };

  const drawShot = (
    uniforms: Uniforms,
    shot: Shot,
    resources: PhotoResources,
    view: View,
    scene: SceneState,
  ) => {
    const { holes, fire } = JOURNEY_PHOTOS[shot.photo];
    const { focus, scale } = framing(shot, view);
    const visibleHoles = shot.hole > 0 ? holes : [];
    // Cada foto se compone sobre la anterior: su relieve no compite con el de la de detrás
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(resources.mesh);
    gl.bindTexture(gl.TEXTURE_2D, resources.texture);
    gl.uniform2f(uniforms.uFocus, ...focus);
    gl.uniform2f(uniforms.uScale, ...scale);
    gl.uniform2f(uniforms.uCentre, ...shot.centre);
    gl.uniform2f(
      uniforms.uSway,
      (-scene.sway[0] * SWAY[0]) / shot.zoom,
      (-scene.sway[1] * SWAY[1]) / shot.zoom,
    );
    gl.uniform1f(uniforms.uTravel, shot.travel);
    gl.uniform1f(uniforms.uTime, scene.time);
    gl.uniform1f(uniforms.uAlpha, shot.alpha);
    gl.uniform1f(uniforms.uHole, shot.hole);
    gl.uniform1f(uniforms.uFire, fire ? 1 : 0);
    if (fire) {
      const [left, right, topLeft, topRight, bottomLeft, bottomRight] = fire;
      gl.uniform4f(uniforms.uHearthTop, left, right, topLeft, topRight);
      gl.uniform2f(uniforms.uHearthBottom, bottomLeft, bottomRight);
    }
    gl.uniform1i(uniforms.uHoles, visibleHoles.length);
    if (visibleHoles.length > 0) gl.uniform2fv(uniforms.uCorners, visibleHoles.flat(2));
    gl.drawElements(gl.TRIANGLES, INDEX_COUNT, gl.UNSIGNED_INT, 0);
  };

  return {
    has: (photo) => photos.has(photo),
    load(photo, image) {
      if (lost || photos.has(photo)) return;
      photos.set(photo, { ...buildMesh(photo), texture: buildTexture(image) });
    },
    resize(width, height) {
      canvas.width = Math.round(width);
      canvas.height = Math.round(height);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(shots, view, scene) {
      if (lost) return false;
      if (!uniforms) {
        if (!build.finished()) return false;
        if (!activate()) handleLost();
      }
      if (!uniforms) return false;
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const shot of shots) {
        const resources = photos.get(shot.photo);
        if (resources) drawShot(uniforms, shot, resources, view, scene);
      }
      return true;
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', handleLost);
      for (const { texture, mesh, vertices } of photos.values()) {
        gl.deleteTexture(texture);
        gl.deleteVertexArray(mesh);
        gl.deleteBuffer(vertices);
      }
      photos.clear();
      gl.deleteBuffer(triangles);
      build.release();
      gl.deleteProgram(program);
    },
  };
}
