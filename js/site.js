(function () {
    'use strict';

    var logo = document.querySelector('.logo');
    var header = document.querySelector('header');

    if (!logo || !header) {
        return;
    }

    var backToTop = document.createElement('button');
    backToTop.type = 'button';
    backToTop.className = 'back-to-top';
    backToTop.textContent = '↑';
    backToTop.setAttribute('aria-label', 'Вернуться наверх');
    backToTop.setAttribute('title', 'Наверх');
    backToTop.setAttribute('aria-hidden', 'true');
    backToTop.tabIndex = -1;
    document.body.appendChild(backToTop);

    var ticking = false;

    function updateScrollUI() {
        var scrollY = window.scrollY || window.pageYOffset;
        var headerBottom = header.offsetTop + header.offsetHeight;
        var showBackToTop = scrollY > 350;

        // Фиксируем только логотип: меню остаётся в обычном потоке страницы.
        logo.classList.toggle('logo--floating', scrollY > headerBottom);

        backToTop.classList.toggle('back-to-top--visible', showBackToTop);
        backToTop.setAttribute('aria-hidden', showBackToTop ? 'false' : 'true');
        backToTop.tabIndex = showBackToTop ? 0 : -1;
        ticking = false;
    }

    function requestUpdate() {
        if (!ticking) {
            window.requestAnimationFrame(updateScrollUI);
            ticking = true;
        }
    }

    backToTop.addEventListener('click', function () {
        var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({
            top: 0,
            behavior: reduceMotion ? 'auto' : 'smooth'
        });
    });

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    window.addEventListener('load', updateScrollUI);
    updateScrollUI();
}());
