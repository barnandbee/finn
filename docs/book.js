(() => {
  const $ = (id) => document.getElementById(id);
  const stage = $("stage"), track = $("track"), prev = $("prev"), next = $("next");
  const slides = [...document.querySelectorAll(".slide")];
  const last = slides.length - 1;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let current = -1;

  slides.forEach((s, i) => { s.style.left = `${i * 100}vw`; });

  // ---- Loading -------------------------------------------------------------
  function load(slide) {
    for (const el of slide.querySelectorAll("[data-src]")) {
      if (el.dataset.srcset) el.srcset = el.dataset.srcset;
      if (el.dataset.poster) el.poster = el.dataset.poster;
      el.src = playable(el.dataset.src);
      if (el.tagName === "VIDEO") el.preload = "auto";
      el.removeAttribute("data-src");
    }
  }
  // The single-file preview embeds its videos; phones only play those as blobs.
  function playable(src) {
    if (!src.startsWith("data:")) return src;
    const bytes = Uint8Array.from(atob(src.split(",")[1]), (c) => c.charCodeAt(0));
    return URL.createObjectURL(new Blob([bytes], { type: src.slice(5, src.indexOf(";")) }));
  }

  // ---- Videos --------------------------------------------------------------
  const videoOf = (i) => slides[i]?.querySelector("video");
  const panelOf = (v) => v.parentNode.querySelector(".panel");
  const soundOf = (v) => v.parentNode.querySelector(".sound"); // none on silent videos

  function labelSound(v) {
    if (soundOf(v)) soundOf(v).textContent = v.muted ? "Tap for sound" : "Sound off";
    tune();
  }
  function showPanel(v, label) {
    panelOf(v).querySelector(".replay").textContent = label;
    panelOf(v).hidden = false;
    if (soundOf(v)) soundOf(v).hidden = true;
    tune();
  }
  function play(v) {
    panelOf(v).hidden = true;
    if (soundOf(v)) soundOf(v).hidden = false;
    tune();
    v.play().catch((e) => {
      // Low-power mode and some settings block autoplay: offer a button.
      if (e.name === "NotAllowedError" && v === videoOf(current)) showPanel(v, "Play video");
    });
  }
  function start(v) {
    v.muted = true;
    labelSound(v);
    if (calm.matches) showPanel(v, "Play video"); else play(v);
  }
  function stop(v) {
    v.pause();
    v.muted = true;
    if (v.readyState) v.currentTime = 0;
  }
  function toggleSound(v) {
    if (!panelOf(v).hidden) return;
    v.muted = !v.muted;
    if (!v.muted) v.currentTime = 0; // hear it from the beginning
    labelSound(v);
    play(v);
  }

  slides.forEach((s, i) => {
    const v = videoOf(i);
    if (!v) return;
    v.addEventListener("ended", () => { if (i === current) showPanel(v, "Watch again"); });
    soundOf(v)?.addEventListener("click", () => toggleSound(v));
    s.querySelector(".replay").addEventListener("click", () => { v.currentTime = 0; play(v); });
    s.querySelector(".restart")?.addEventListener("click", () => go(0));
  });
  document.addEventListener("visibilitychange", () => {
    tune();
    const v = videoOf(current);
    if (!v || !panelOf(v).hidden) return;
    if (document.hidden) v.pause(); else play(v);
  });

  // ---- Background music ----------------------------------------------------
  // Browsers only allow sound after a tap or key press, so the music starts with
  // the first one. It pauses while a video is playing its own sound.
  // Pages can name their own song; the rest share the "main" one.
  const songs = [...document.querySelectorAll("audio[data-song]")], tuneBtn = $("tune");
  let musicOn = true, touched = false;
  try { musicOn = localStorage.getItem("music") !== "off"; } catch { /* storage blocked */ }
  for (const song of songs) song.src = playable(song.getAttribute("src"));

  function tune() {
    if (!songs.length) return;
    const v = videoOf(current);
    const videoTalking = v && !v.muted && panelOf(v).hidden;
    const play = musicOn && touched && !videoTalking && !document.hidden;
    const name = slides[current]?.dataset.song || "main";
    tuneBtn.setAttribute("aria-pressed", musicOn);
    for (const song of songs) {
      clearInterval(song.fade);
      if (song.dataset.song !== name) {
        if (play) fadeOut(song); else rewind(song);
      } else if (play) {
        song.volume = 1;
        song.play().catch(() => {});
      } else song.pause();
    }
  }
  function rewind(song) {
    song.pause();
    if (song.dataset.song !== "main" && song.currentTime) song.currentTime = 0;
  }
  function fadeOut(song) {
    if (song.paused) return rewind(song);
    song.steps = 0;
    song.fade = setInterval(() => {
      song.volume = Math.max(0, song.volume - 0.1);
      song.steps += 1; // iPhones keep the volume fixed, so count too
      if (song.steps < 10) return;
      clearInterval(song.fade);
      rewind(song);
    }, 50);
  }
  if (songs.length) {
    // Retry on each touch: iPhones may refuse a song started by the swipe itself.
    for (const type of ["click", "touchend", "keydown"]) {
      addEventListener(type, () => {
        touched = true;
        const name = slides[current].dataset.song || "main";
        if (songs.some((s) => s.dataset.song === name && s.paused)) tune();
      }, { passive: true });
    }
    tuneBtn.addEventListener("click", () => {
      touched = true;
      musicOn = !musicOn;
      try { localStorage.setItem("music", musicOn ? "on" : "off"); } catch { /* storage blocked */ }
      tune();
    });
    tune();
  }

  // ---- Turning pages -------------------------------------------------------
  function place(offset = 0) {
    track.style.transform = `translate3d(calc(${-current * 100}vw + ${offset}px), 0, 0)`;
  }
  function go(to, jump = false) {
    to = Math.max(0, Math.min(last, to));
    if (to === current) return place();
    const from = current;
    current = to;
    if (videoOf(from)) stop(videoOf(from));

    track.classList.toggle("still", jump || Math.abs(to - from) > 1);
    slides.forEach((s, i) => {
      const near = Math.abs(i - to) <= 1;
      s.classList.toggle("near", near);
      s.inert = i !== to;
      if (near) load(s);
    });
    if (slides[to + 2]) load(slides[to + 2]);
    place();

    prev.disabled = to === 0;
    document.body.classList.toggle("last", to === last);
    document.body.classList.toggle("first", to === 0);
    next.setAttribute("aria-label", to === last ? "Read again from the start" : "Next page");
    $("count").textContent = `${to + 1} / ${slides.length}`;
    if (!jump) {
      const text = slides[to].querySelector("p.sr")?.innerText || slides[to].querySelector("video").getAttribute("aria-label");
      $("live").textContent = `Page ${to + 1} of ${slides.length}. ${text}`;
    }
    try { history.replaceState(null, "", `#${slides[to].dataset.id || to + 1}`); } catch { /* sandboxed preview */ }
    if (videoOf(to)) start(videoOf(to)); else tune();
  }
  const forward = () => go(current === last ? 0 : current + 1);
  const back = () => go(current - 1);
  prev.addEventListener("click", back);
  next.addEventListener("click", forward);

  // ---- Swipe ---------------------------------------------------------------
  let drag = null, touchTap = null, swallowClick = false;
  const zoomed = () => (window.visualViewport?.scale || 1) > 1.05;
  window.visualViewport?.addEventListener("resize", () => stage.classList.toggle("zoomed", zoomed()));

  stage.addEventListener("pointerdown", (e) => {
    swallowClick = false;
    touchTap = null;
    if (!e.isPrimary) { cancel(); swallowClick = true; return; } // second finger: pinch
    if (e.pointerType === "mouse" || zoomed()) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, on: false };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(drag.dx) < 10 || Math.abs(drag.dx) < Math.abs(e.clientY - drag.y)) return;
      drag.on = swallowClick = true;
      stage.setPointerCapture(e.pointerId);
      track.classList.add("still");
    }
    const edge = (current === 0 && drag.dx > 0) || (current === last && drag.dx < 0);
    place(edge ? drag.dx / 4 : drag.dx);
  });
  stage.addEventListener("pointerup", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { dx, y, t, on } = drag;
    drag = null;
    if (!on) {
      if (e.timeStamp - t < 600 && Math.abs(e.clientY - y) < 10) touchTap = { x: e.clientX, target: e.target };
      return;
    }
    track.classList.remove("still");
    const flick = Math.abs(dx) > 30 && Math.abs(dx) / (e.timeStamp - t) > 0.35;
    if (flick || Math.abs(dx) > innerWidth * 0.22) go(current + (dx < 0 ? 1 : -1)); else place();
  });
  function cancel() {
    if (!drag) return;
    drag = null;
    track.classList.remove("still");
    place();
  }
  stage.addEventListener("pointercancel", cancel);

  // ---- Tap: left third goes back, the rest goes on. On a video page the
  // middle of the picture switches the sound and only the sides turn pages.
  // Touches are handled on touchend, as Chrome can drop the click after a swipe.
  stage.addEventListener("touchend", (e) => {
    if (!touchTap || touchTap.target.closest("button, a")) return;
    e.preventDefault(); // no second, simulated click
    const { x } = touchTap;
    touchTap = null;
    tap(x);
  });
  stage.addEventListener("click", (e) => {
    if (swallowClick) { swallowClick = false; return; }
    if (!e.target.closest("button, a")) tap(e.clientX);
  });
  function tap(clientX) {
    if (zoomed()) return;
    const v = videoOf(current);
    if (v && soundOf(v)) {
      const r = v.getBoundingClientRect(), x = (clientX - r.left) / r.width;
      if (x < 0.15) back();
      else if (x > 0.85) { if (current !== last) forward(); }
      else toggleSound(v);
    } else if (clientX < innerWidth / 3) back();
    else if (current !== last) forward();
  }

  // ---- Keys and links ------------------------------------------------------
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " " && e.target.closest?.("button, a")) return;
    const k = e.key;
    if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(k)) go(current + 1);
    else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(k)) back();
    else if (k === "Home") go(0);
    else if (k === "End") go(last);
    else return;
    e.preventDefault();
  });
  // #seahorse or #11. Links like #page-22 come from the first edition of the
  // book and PDF, so they count without the pages added since.
  function fromLink() {
    const id = location.hash.slice(1);
    const named = slides.findIndex((s) => s.dataset.id === id);
    if (id && named >= 0) return named;
    const old = /^page-(\d+)$/.exec(id);
    if (old) return slides.indexOf(slides.filter((s) => !("new" in s.dataset))[old[1] - 1] || slides[0]);
    return (parseInt(id, 10) || 1) - 1;
  }
  addEventListener("hashchange", () => go(fromLink(), true));

  const sideways = matchMedia("(orientation: landscape)");
  const turned = () => { if (sideways.matches) document.body.classList.add("turned"); };
  sideways.addEventListener("change", turned);
  turned();

  go(fromLink(), true);
})();
