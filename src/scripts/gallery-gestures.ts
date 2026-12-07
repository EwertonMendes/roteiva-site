interface Point {
  x: number;
  y: number;
}

const origin: Point = { x: 0, y: 0 };
const maxScale = 4;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function bindGalleryGestures(
  gallery: HTMLDialogElement,
  viewport: HTMLElement,
  image: HTMLImageElement,
  browse: (step: number) => void,
) {
  const pointers = new Map<number, Point>();
  let single: { start: Point; backdrop: boolean } | undefined;
  let bounds = new DOMRect();
  let fitWidth = 0;
  let fitHeight = 0;
  let scale = 1;
  let offset = origin;
  let frame = 0;

  const clampOffset = ({ x, y }: Point) => {
    const limitX = Math.max(0, (fitWidth * scale - bounds.width) / 2);
    const limitY = Math.max(0, (fitHeight * scale - bounds.height) / 2);
    offset = { x: clamp(x, -limitX, limitX), y: clamp(y, -limitY, limitY) };
  };

  function paint() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      image.style.transform = scale > 1
        ? `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`
        : '';
    });
  }

  function measure() {
    bounds = viewport.getBoundingClientRect();
    const width = Number(image.getAttribute('width'));
    const height = Number(image.getAttribute('height'));
    const fit = Math.min(1, bounds.width / width, bounds.height / height);
    fitWidth = width * fit;
    fitHeight = height * fit;
    clampOffset(offset);
    paint();
  }

  const resize = new ResizeObserver(measure);

  function reset() {
    pointers.clear();
    single = undefined;
    scale = 1;
    offset = origin;
    cancelAnimationFrame(frame);
    frame = 0;
    image.style.removeProperty('transform');
    if (gallery.open) {
      measure();
      resize.observe(viewport);
    } else {
      resize.disconnect();
    }
  }

  function local({ x, y }: Point): Point {
    return { x: x - bounds.left - bounds.width / 2, y: y - bounds.top - bounds.height / 2 };
  }

  function zoom(nextScale: number, anchor = origin, target = anchor) {
    const next = nextScale < scale && nextScale < 1.01 ? 1 : clamp(nextScale, 1, maxScale);
    const ratio = next / scale;
    scale = next;
    clampOffset({
      x: target.x - (anchor.x - offset.x) * ratio,
      y: target.y - (anchor.y - offset.y) * ratio,
    });
    paint();
  }

  function pan(dx: number, dy: number) {
    clampOffset({ x: offset.x + dx, y: offset.y + dy });
    paint();
  }

  gallery.addEventListener('wheel', (event) => {
    if (!event.deltaY || !gallery.open) return;
    event.preventDefault();
    const units = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? bounds.height : 1;
    const delta = clamp(event.deltaY * units, -400, 400);
    const x = event.clientX;
    const y = event.clientY;
    const isOverViewport = x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
    zoom(scale * Math.exp(-delta * 0.002), isOverViewport ? local({ x, y }) : origin);
  }, { passive: false });

  viewport.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointers.size >= 2 || (pointers.size > 0 && event.pointerType !== 'touch')) return;
    const point = { x: event.clientX, y: event.clientY };
    single = pointers.size === 0 && scale === 1
      ? { start: point, backdrop: event.target === viewport }
      : undefined;
    pointers.set(event.pointerId, point);
    viewport.setPointerCapture(event.pointerId);
  });

  viewport.addEventListener('pointermove', (event) => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const point = { x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, point);
    if (pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
      if (!other) return;
      const oldDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
      const distance = Math.hypot(point.x - other.x, point.y - other.y);
      if (oldDistance < 1 || distance < 1) return;
      const oldCenter = local({ x: (previous.x + other.x) / 2, y: (previous.y + other.y) / 2 });
      const center = local({ x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 });
      zoom(scale * distance / oldDistance, oldCenter, center);
    } else if (scale > 1) {
      pan(point.x - previous.x, point.y - previous.y);
    }
  });

  viewport.addEventListener('pointerup', (event) => {
    if (!pointers.delete(event.pointerId)) return;
    const gesture = single;
    single = undefined;
    if (!gesture || scale > 1) return;

    const dx = event.clientX - gesture.start.x;
    const dy = event.clientY - gesture.start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > 1.35 * Math.abs(dy)) {
      browse(dx < 0 ? 1 : -1);
    } else if (gesture.backdrop && event.pointerType === 'mouse' && Math.hypot(dx, dy) < 6) {
      gallery.close();
    }
  });

  const cancelPointer = (event: PointerEvent) => {
    if (pointers.delete(event.pointerId)) single = undefined;
  };
  viewport.addEventListener('pointercancel', cancelPointer);
  viewport.addEventListener('lostpointercapture', cancelPointer);

  gallery.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
      case '+':
      case '=':
        zoom(scale * 1.25);
        break;
      case '-':
        zoom(scale / 1.25);
        break;
      case '0':
        zoom(1);
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        if (event.target === viewport && scale > 1) pan(event.key === 'ArrowLeft' ? 60 : -60, 0);
        else browse(event.key === 'ArrowLeft' ? -1 : 1);
        break;
      case 'ArrowUp':
      case 'ArrowDown':
        if (event.target !== viewport || scale === 1) return;
        pan(0, event.key === 'ArrowUp' ? 60 : -60);
        break;
      default:
        return;
    }
    event.preventDefault();
  });

  return reset;
}
