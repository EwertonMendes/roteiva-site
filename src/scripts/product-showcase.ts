const showcase = document.querySelector<HTMLElement>('[data-showcase]');
const stage = showcase?.querySelector<HTMLElement>('.device-stage');
const expand = showcase?.querySelector<HTMLAnchorElement>('.expand-capture');
const description = showcase?.querySelector('.capture-description');
const gallery = showcase?.querySelector<HTMLDialogElement>('.capture-gallery');
const viewport = gallery?.querySelector<HTMLElement>('.gallery-viewport');
const zoom = gallery?.querySelector<HTMLButtonElement>('.gallery-zoom');
const title = gallery?.querySelector('[data-gallery-title]');
const count = gallery?.querySelector('[data-gallery-count]');

if (showcase && stage && expand && description && gallery && viewport && zoom && title && count && typeof gallery.showModal === 'function') {
  const captures = [...showcase.querySelectorAll<HTMLAnchorElement>('[data-capture]')].flatMap((choice) => {
    const laptop = document.getElementById(choice.dataset.capture ?? '');
    const hit = laptop?.querySelector<HTMLAnchorElement>('.device-hit');
    return laptop && hit ? [{ choice, laptop, hit }] : [];
  });
  const image = new Image();
  image.decoding = 'async';
  image.draggable = false;

  let featured = Math.max(0, captures.findIndex(({ choice }) => choice.dataset.selected === 'true'));
  let active = featured;
  let opener: HTMLAnchorElement | undefined;
  let zoomed = false;
  let gesture: { id: number; x: number; y: number; backdrop: boolean } | undefined;

  const setZoom = (nativeSize: boolean) => {
    zoomed = nativeSize;
    viewport.classList.toggle('native-size', nativeSize);
    zoom.setAttribute('aria-pressed', String(nativeSize));
    viewport.scrollTo({ left: 0, top: 0, behavior: 'instant' });
  };

  const selectFeatured = (index: number, instant = false) => {
    const selected = captures[index]?.choice;
    if (!selected) return;
    featured = index;
    stage.classList.toggle('instant', instant);
    captures.forEach(({ choice, laptop }, position) => {
      const slot = (position - featured + 1 + captures.length) % captures.length;
      laptop.dataset.slot = String(slot);
      laptop.hidden = slot > 2;
      choice.setAttribute('aria-pressed', String(position === featured));
    });
    expand.href = selected.href;
    expand.setAttribute('aria-label', `Ampliar tela de ${selected.textContent}`);
    description.textContent = selected.dataset.description ?? '';
  };

  const showCapture = (index: number) => {
    active = (index + captures.length) % captures.length;
    const selected = captures[active]?.choice;
    if (!selected) return;

    title.textContent = selected.textContent;
    count.textContent = `${active + 1} / ${captures.length}`;
    image.alt = selected.dataset.alt ?? '';
    image.width = Number(selected.dataset.width);
    image.height = Number(selected.dataset.height);
    if (image.src !== selected.href) image.src = selected.href;
    setZoom(false);
  };

  const openGallery = (index: number, trigger: HTMLAnchorElement) => {
    if (gallery.open) return;
    opener = trigger;
    showCapture(index);
    viewport.append(image);
    gallery.showModal();
  };

  const useNativeLink = ({ ctrlKey, metaKey, shiftKey, altKey }: MouseEvent) =>
    ctrlKey || metaKey || shiftKey || altKey;

  captures.forEach(({ choice, laptop, hit }, index) => {
    choice.setAttribute('role', 'button');
    choice.setAttribute('aria-controls', laptop.id);
    choice.addEventListener('click', (event) => {
      if (useNativeLink(event)) return;
      event.preventDefault();
      selectFeatured(index, event.detail === 0);
    });
    choice.addEventListener('keydown', (event) => {
      if (event.key !== ' ') return;
      event.preventDefault();
      selectFeatured(index, true);
    });
    hit.addEventListener('click', (event) => {
      if (useNativeLink(event)) return;
      event.preventDefault();
      openGallery(index, hit);
    });
  });
  selectFeatured(featured, true);

  expand.addEventListener('click', (event) => {
    if (useNativeLink(event)) return;
    event.preventDefault();
    openGallery(featured, expand);
  });
  zoom.addEventListener('click', () => setZoom(!zoomed));
  gallery.addEventListener('close', () => {
    if (gallery.open) return;
    gesture = undefined;
    image.removeAttribute('src');
    image.remove();
    opener?.focus({ preventScroll: true });
    opener = undefined;
  });

  viewport.addEventListener('pointerdown', (event) => {
    if (zoomed || !event.isPrimary || event.button !== 0) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, backdrop: event.target === viewport };
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointercancel', (event) => {
    if (event.pointerId === gesture?.id) gesture = undefined;
  });
  viewport.addEventListener('pointerup', (event) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const { x, y, backdrop } = gesture;
    gesture = undefined;
    const dx = event.clientX - x;
    const dy = event.clientY - y;

    if (Math.abs(dx) >= 48 && Math.abs(dx) > 1.35 * Math.abs(dy)) {
      showCapture(active + (dx < 0 ? 1 : -1));
    } else if (backdrop && event.pointerType === 'mouse' && Math.hypot(dx, dy) < 6) {
      gallery.close();
    }
  });

  gallery.querySelectorAll<HTMLButtonElement>('[data-gallery-step]').forEach((button) => {
    button.addEventListener('click', () => showCapture(active + Number(button.dataset.galleryStep)));
  });
  gallery.addEventListener('keydown', (event) => {
    if (zoomed && event.target === viewport) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showCapture(active + (event.key === 'ArrowLeft' ? -1 : 1));
  });
}
