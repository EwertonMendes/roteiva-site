import { bindGalleryGestures } from './gallery-gestures';

const showcase = document.querySelector<HTMLElement>('[data-showcase]');
const stage = showcase?.querySelector<HTMLElement>('.device-stage');
const expand = showcase?.querySelector<HTMLAnchorElement>('.expand-capture');
const description = showcase?.querySelector('.capture-description');
const gallery = showcase?.querySelector<HTMLDialogElement>('.capture-gallery');
const viewport = gallery?.querySelector<HTMLElement>('.gallery-viewport');
const title = gallery?.querySelector('[data-gallery-title]');
const count = gallery?.querySelector('[data-gallery-count]');

if (showcase && stage && expand && description && gallery && viewport && title && count && typeof gallery.showModal === 'function') {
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

  const selectFeatured = (index: number, instant = false) => {
    const selected = captures[index]?.choice;
    if (!selected) return;
    featured = index;
    stage.classList.toggle('instant', instant);
    captures.forEach(({ choice, laptop, hit }, position) => {
      const slot = (position - featured + 1 + captures.length) % captures.length;
      laptop.dataset.slot = String(slot);
      laptop.hidden = slot > 2;
      const isFeatured = position === featured;
      choice.setAttribute('aria-pressed', String(isFeatured));
      hit.setAttribute('aria-label', `${isFeatured ? 'Abrir captura de' : 'Selecionar notebook de'} ${choice.textContent}`);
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
    resetGestures();
  };

  const resetGestures = bindGalleryGestures(gallery, viewport, image, (step) => showCapture(active + step));

  const openGallery = (index: number, trigger: HTMLAnchorElement) => {
    if (gallery.open) return;
    opener = trigger;
    viewport.append(image);
    gallery.showModal();
    showCapture(index);
  };

  const useNativeLink = ({ ctrlKey, metaKey, shiftKey, altKey }: MouseEvent) =>
    ctrlKey || metaKey || shiftKey || altKey;

  captures.forEach(({ choice, laptop, hit }, index) => {
    choice.setAttribute('role', 'button');
    choice.setAttribute('aria-controls', laptop.id);
    choice.addEventListener('click', (event) => {
      if (useNativeLink(event)) return;
      event.preventDefault();
      selectFeatured(index);
    });
    choice.addEventListener('keydown', (event) => {
      if (event.key !== ' ') return;
      event.preventDefault();
      selectFeatured(index);
    });
    hit.addEventListener('click', (event) => {
      if (useNativeLink(event)) return;
      event.preventDefault();
      if (index === featured) openGallery(index, hit);
      else selectFeatured(index);
    });
  });
  selectFeatured(featured, true);

  expand.addEventListener('click', (event) => {
    if (useNativeLink(event)) return;
    event.preventDefault();
    openGallery(featured, expand);
  });
  gallery.addEventListener('close', () => {
    if (gallery.open) return;
    resetGestures();
    image.removeAttribute('src');
    image.remove();
    opener?.focus({ preventScroll: true });
    opener = undefined;
  });

  gallery.querySelectorAll<HTMLButtonElement>('[data-gallery-step]').forEach((button) => {
    button.addEventListener('click', () => showCapture(active + Number(button.dataset.galleryStep)));
  });
}
