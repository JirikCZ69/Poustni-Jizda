// nopc.js – telefon / tablet bez myši: hra se ovládá klávesnicí a myší → místo hry jen hláška „potřebuješ PC“ (game.js pak nic nespouští)
(function () {
  var ua = navigator.userAgent;
  var mob = /Android|iPhone|iPod|Mobile|Silk|Kindle|Opera Mini/i.test(ua) ||
    ((/iPad/.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua))) && !(window.matchMedia && matchMedia('(pointer:fine)').matches));
  if (mob) document.documentElement.classList.add('nopc');
})();
