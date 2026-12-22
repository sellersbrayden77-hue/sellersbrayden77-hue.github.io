/* Face stickers for MonkeyTG. Each one is a drawing made of parts, so it needs no image files. */
(function (root) {
  const O = '#4a2a1c', B = '#8d5630';
  const skin = '<g fill="#ffdcb0"><circle cx="396" cy="474" r="164"/><circle cx="628" cy="474" r="164"/><ellipse cx="512" cy="646" rx="286" ry="184"/></g>';
  const defs = '<defs><radialGradient id="e" cx="50%" cy="92%" r="80%"><stop offset="0" stop-color="#9a5a36"/><stop offset=".55" stop-color="#3a1f1a"/><stop offset="1" stop-color="#23130f"/></radialGradient><radialGradient id="b"><stop offset="0" stop-color="#ff8f86" stop-opacity=".8"/><stop offset="1" stop-color="#ff8f86" stop-opacity="0"/></radialGradient><clipPath id="m"><path d="M436 668Q512 700 588 668Q584 772 512 774Q440 772 436 668Z"/></clipPath></defs>';
  const L = (d, w, c) => `<path d="${d}" fill="none" stroke="${c || O}" stroke-width="${w || 14}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const blush = '<ellipse cx="288" cy="628" rx="66" ry="48" fill="url(#b)"/><ellipse cx="736" cy="628" rx="66" ry="48" fill="url(#b)"/>';
  const nose = '<path d="M512 638C484 632 466 612 474 596C482 582 500 584 512 592C524 584 542 582 550 596C558 612 540 632 512 638Z" fill="#7b4430"/><ellipse cx="497" cy="600" rx="10" ry="6" fill="#fff" opacity=".55"/>';
  const shiny = (x) => `<ellipse cx="${x}" cy="512" rx="66" ry="80" fill="url(#e)"/>` + C(x + 20, 476, 27, '#fff') + C(x - 24, 546, 13, '#fff') + C(x + 22, 556, 7, '#fff');
  const ball = (x, y, r, px, py, pr) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${O}" stroke-width="12"/>` + C(x + px, y + py, pr, '#23130f') + C(x + px + pr * .35, y + py - pr * .35, pr * .3, '#fff');
  const brows = L('M346 392Q392 370 436 386M588 386Q632 370 678 392', 17, B);
  const open = '<path d="M436 668Q512 700 588 668Q584 772 512 774Q440 772 436 668Z" fill="#6d2430"/><g clip-path="url(#m)"><ellipse cx="512" cy="776" rx="56" ry="44" fill="#ff7f93"/><path d="M478 672h68v24q-34 12-68 0z" fill="#fff"/></g>' + L('M418 656Q426 670 436 668Q512 700 588 668Q598 670 606 656M436 668Q440 772 512 774Q584 772 588 668', 13);
  const cat = L('M512 640V664Q500 706 462 700Q436 694 432 672M512 664Q524 706 562 700Q588 694 592 672', 14);
  const heart = (x) => `<path d="M${x} 582C${x - 104} 520 ${x - 92} 430 ${x - 44} 430C${x - 18} 430 ${x - 4} 448 ${x} 464C${x + 4} 448 ${x + 18} 430 ${x + 44} 430C${x + 92} 430 ${x + 104} 520 ${x} 582Z" fill="#ff3d63"/>` + `<ellipse cx="${x - 44}" cy="468" rx="13" ry="17" fill="#fff" opacity=".8" transform="rotate(28 ${x - 44} 468)"/>`;
  const parts = [
    ['Cutie', shiny(392) + shiny(632) + brows + blush + nose + open],
    ['Side eye', ball(392, 508, 76, 40, 6, 30) + ball(632, 508, 76, 40, 6, 30) + '<path d="M308 500a84 84 0 0 1 168 0zM548 500a84 84 0 0 1 168 0z" fill="#f0b985"/>' + L('M310 500H474M550 500H714', 13) + L('M330 398L450 412M574 412L694 398', 18, B) + nose + L('M462 706Q512 694 566 712', 15)],
    ['Derp', ball(388, 500, 92, -34, -30, 26) + ball(640, 520, 64, 18, 16, 26) + L('M330 366Q380 340 430 362M590 420L682 408', 18, B) + nose + L('M414 676Q512 734 612 662', 15) + '<path d="M520 704V764a36 36 0 0 0 72 0V682Q560 700 520 704Z" fill="#ff7f93" stroke="#4a2a1c" stroke-width="12" stroke-linejoin="round"/>' + L('M556 706V756', 8, '#d9536b')],
    ['Shocked', ball(392, 500, 88, 0, 0, 20) + ball(632, 500, 88, 0, 0, 20) + L('M336 372Q390 336 442 362M582 362Q634 336 688 372', 18, B) + nose + '<ellipse cx="512" cy="730" rx="46" ry="62" fill="#6d2430" stroke="#4a2a1c" stroke-width="13"/><ellipse cx="512" cy="768" rx="28" ry="18" fill="#ff7f93"/>'],
    ['Cool', '<path d="M286 440H738V476Q738 588 640 588Q560 588 536 500H488Q464 588 384 588Q286 588 286 476Z" fill="#1c1620"/><path d="M316 462H400L346 548Q314 520 316 462ZM566 462H650L596 548Q560 512 566 462Z" fill="#5b5670"/>' + nose + L('M430 690Q530 742 610 660', 16) + L('M600 648Q616 652 622 668', 13)],
    ['Sleepy', L('M326 512Q392 566 458 512M566 512Q632 566 698 512', 17) + L('M344 420Q392 404 438 418M586 418Q632 404 680 420', 16, B) + blush + nose + '<ellipse cx="512" cy="712" rx="26" ry="22" fill="#6d2430" stroke="#4a2a1c" stroke-width="12"/><path d="M556 716Q592 768 566 792Q532 800 534 764Q536 744 556 716Z" fill="#8fdcff" stroke="#4a9fd0" stroke-width="7"/>'],
    ['In love', heart(392) + heart(632) + blush + nose + open],
    ['Grumpy', shiny(392) + shiny(632) + '<path d="M300 408H476V500L300 440ZM724 408H548V500L724 440Z" fill="#ffdcb0"/>' + L('M316 428L470 490M708 428L554 490', 24, O) + blush + nose + L('M446 726Q512 676 578 726', 16)],
    ['Smug', L('M326 520H458M566 520H698', 15) + '<path d="M334 522a58 58 0 0 0 116 0zM574 522a58 58 0 0 0 116 0z" fill="#23130f"/>' + C(420, 536, 11, '#fff') + C(660, 536, 11, '#fff') + L('M338 430Q392 396 446 420M578 398Q632 366 688 404', 18, B) + blush + nose + cat]
  ];
  const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="212 290 600 560" width="600" height="560">${defs}${skin}${inner}</svg>`;
  root.MONKEY_FACES = parts.map(([name, inner]) => ({ name, src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(inner)) }));
})(typeof window !== 'undefined' ? window : globalThis);
