/**
 * 首頁 Hero 輪播海報互動控制（淡入淡出、箭頭、圓點、懸停暫停、觸控滑動）。
 * 0 張或只有 1 張時不建立計時器，也不綁定切換事件。
 */
function initHeroCarousel() {
  const container = document.getElementById('hero-carousel');
  if (!container) return;

  const slides = container.querySelectorAll<HTMLElement>('.hero-slide');
  if (slides.length <= 1) return;

  const dots = document.querySelectorAll<HTMLElement>('.hero-carousel-dot');
  const prevBtn = document.getElementById('hero-carousel-prev');
  const nextBtn = document.getElementById('hero-carousel-next');

  let currentIndex = 0;
  let timer: number | undefined;

  function goTo(index: number) {
    currentIndex = (index + slides.length) % slides.length;

    slides.forEach((slide, idx) => {
      const isActive = idx === currentIndex;
      slide.classList.toggle('opacity-100', isActive);
      slide.classList.toggle('scale-100', isActive);
      slide.classList.toggle('z-10', isActive);
      slide.classList.toggle('pointer-events-auto', isActive);

      slide.classList.toggle('opacity-0', !isActive);
      slide.classList.toggle('scale-98', !isActive);
      slide.classList.toggle('z-0', !isActive);
      slide.classList.toggle('pointer-events-none', !isActive);

      slide.setAttribute('aria-hidden', isActive ? 'false' : 'true');
      if (slide.tagName.toLowerCase() === 'a') {
        slide.setAttribute('tabindex', isActive ? '0' : '-1');
      }
    });

    dots.forEach((dot, idx) => {
      const isActive = idx === currentIndex;
      dot.setAttribute('aria-selected', isActive ? 'true' : 'false');
      dot.classList.toggle('w-7', isActive);
      dot.classList.toggle('bg-accent-blue', isActive);
      dot.classList.toggle('dark:bg-star-gold', isActive);
      dot.classList.toggle('shadow-xs', isActive);

      dot.classList.toggle('w-2.5', !isActive);
      dot.classList.toggle('bg-star-indigo-dark/25', !isActive);
      dot.classList.toggle('dark:bg-white/30', !isActive);
      dot.classList.toggle('hover:bg-accent-blue/60', !isActive);
      dot.classList.toggle('dark:hover:bg-white/60', !isActive);
    });
  }

  function next() {
    goTo(currentIndex + 1);
  }

  function prev() {
    goTo(currentIndex - 1);
  }

  function startAutoPlay() {
    stopAutoPlay();
    timer = window.setInterval(next, 5000);
  }

  function stopAutoPlay() {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
    }
  }

  // 圓點點擊切換
  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const idx = Number(dot.dataset.dotIndex);
      if (!Number.isNaN(idx)) {
        goTo(idx);
        startAutoPlay();
      }
    });
  });

  // 左右切換按鈕
  prevBtn?.addEventListener('click', () => {
    prev();
    startAutoPlay();
  });

  nextBtn?.addEventListener('click', () => {
    next();
    startAutoPlay();
  });

  // 滑鼠移入暫停，移出繼續
  container.addEventListener('mouseenter', stopAutoPlay);
  container.addEventListener('mouseleave', startAutoPlay);

  // 行動裝置手勢觸控左右滑動支援（Touch Swipe）
  let startX = 0;
  let startY = 0;
  let isSwiping = false;
  let swipeResetTimer: number | undefined;

  container.addEventListener(
    'touchstart',
    (e) => {
      stopAutoPlay();
      if (swipeResetTimer) {
        clearTimeout(swipeResetTimer);
        swipeResetTimer = undefined;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      isSwiping = false;
    },
    { passive: true },
  );

  container.addEventListener(
    'touchmove',
    (e) => {
      const moveX = e.touches[0].clientX;
      const moveY = e.touches[0].clientY;
      if (Math.abs(moveX - startX) > 10 || Math.abs(moveY - startY) > 10) {
        isSwiping = true;
      }
    },
    { passive: true },
  );

  container.addEventListener(
    'touchend',
    (e) => {
      const endX = e.changedTouches[0].clientX;
      const endY = e.changedTouches[0].clientY;
      const diffX = endX - startX;
      const diffY = endY - startY;

      // 水平滑動超過 40px 且橫向位移大於縱向位移時觸發翻頁
      if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
        if (diffX < 0) {
          next();
        } else {
          prev();
        }
      }
      startAutoPlay();
      if (swipeResetTimer) {
        clearTimeout(swipeResetTimer);
      }
      swipeResetTimer = window.setTimeout(() => {
        isSwiping = false;
        swipeResetTimer = undefined;
      }, 120);
    },
    { passive: true },
  );

  // 防止手機滑動翻頁時誤觸發 <a> 標籤的點擊跳轉
  container.addEventListener(
    'click',
    (e) => {
      if (isSwiping) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );

  startAutoPlay();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHeroCarousel);
} else {
  initHeroCarousel();
}
