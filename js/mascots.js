/** Mascot Volty & Momo dùng ảnh thật trong thư mục assets/. */
window.AppMascots = (function () {
  function img(src, alt, cls) {
    return '<img class="' + (cls || 'mascot-img') + '" src="assets/' + src + '" alt="' + alt + '" draggable="false" />';
  }
  return {
    waveBot: function () { return img('volty-wave.png', 'Volty chào bạn'); },
    laptopBot: function () { return img('volty-laptop.png', 'Volty viết nhật ký'); },
    chatBot: function () { return img('volty-chat.png', 'Volty trò chuyện'); },
    momo: function () { return img('momo-hero.png', 'Momo Studio', 'momo-img'); }
  };
})();
