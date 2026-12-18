// Modo claro / escuro.
(function () {
  "use strict";
  var root = document.documentElement;
  var btn = document.querySelector("[data-theme-toggle]");
  var meta = document.querySelector('meta[name="theme-color"]');
  function apply(theme) {
    root.setAttribute("data-theme", theme);
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0f1115" : "#ffffff");
    if (btn) btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
  }
  apply(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
  if (btn) {
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      apply(next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }
})();

(function () {
  "use strict";

  var ruler = document.getElementById("ruler");
  var track = document.getElementById("ruler-track");
  var yearsBox = document.getElementById("ruler-years");
  var readout = document.getElementById("ruler-readout");
  var jobEls = Array.prototype.slice.call(document.querySelectorAll(".job"));
  var isEn = document.documentElement.lang.indexOf("en") === 0;
  var T = isEn ? {
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    to: " to ", today: "today", todayPeriod: "present", and: " ",
    year: " year", years: " years", month: " month", monthsWord: " months"
  } : {
    months: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
    to: " a ", today: "hoje", todayPeriod: "hoje", and: " e ",
    year: " ano", years: " anos", month: " mês", monthsWord: " meses"
  };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var now = new Date();
  var nowIndex = now.getFullYear() * 12 + now.getMonth();

  function toIndex(ym) {
    var parts = ym.split("-");
    return Number(parts[0]) * 12 + Number(parts[1]) - 1;
  }

  function label(index) {
    return T.months[index % 12] + " " + Math.floor(index / 12);
  }

  function duration(months) {
    var total = Math.max(months, 1);
    var y = Math.floor(total / 12);
    var m = total % 12;
    var parts = [];
    if (y) parts.push(y + (y === 1 ? T.year : T.years));
    if (m) parts.push(m + (m === 1 ? T.month : T.monthsWord));
    return parts.join(T.and);
  }

  var jobs = jobEls.map(function (el) {
    var start = toIndex(el.dataset.start);
    var current = !el.dataset.end;
    var end = current ? nowIndex : toIndex(el.dataset.end);
    var period = label(start) + T.to + (current ? T.todayPeriod : label(end));
    el.querySelector(".job__when").innerHTML = period + " <b>" + duration(end - start) + "</b>";
    return {
      el: el,
      start: start,
      end: end,
      short: el.dataset.short,
      period: period,
      length: duration(end - start)
    };
  });

  var first = Math.min.apply(null, jobs.map(function (j) { return j.start; }));
  var span = nowIndex - first;

  function pct(index) {
    return ((index - first) / span) * 100;
  }

  var active = null;

  function setActive(job) {
    if (job === active) return;
    active = job;
    jobs.forEach(function (j) {
      var on = j === job;
      j.el.classList.toggle("is-active", on);
      j.button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    showReadout(job);
  }

  function showReadout(job) {
    readout.innerHTML = job.short + " <small>" + job.period + ", " + job.length + "</small>";
  }

  // Trechos da barra, do mais antigo ao mais recente.
  jobs.slice().reverse().forEach(function (job) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "seg";
    b.style.left = pct(job.start) + "%";
    b.style.width = "calc(" + (pct(job.end) - pct(job.start)) + "% - 2px)";
    b.style.minWidth = "4px";
    b.setAttribute("aria-label", job.short + ", " + job.period + ", " + job.length);
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("mouseenter", function () { showReadout(job); });
    b.addEventListener("focus", function () { showReadout(job); });
    b.addEventListener("mouseleave", function () { if (active) showReadout(active); });
    b.addEventListener("blur", function () { if (active) showReadout(active); });
    b.addEventListener("click", function () { openJob(job); });
    job.button = b;
    track.appendChild(b);
  });

  // Anos da régua.
  var startYear = Math.floor(first / 12);
  var endYear = now.getFullYear();
  var marks = [];
  marks.push({ text: String(startYear), at: 0 });
  for (var y = startYear + 3; y <= endYear - 2; y += 3) {
    marks.push({ text: String(y), at: pct(y * 12) });
  }
  marks.push({ text: T.today, at: 100 });
  marks.forEach(function (m) {
    var s = document.createElement("span");
    s.textContent = m.text;
    s.style.left = m.at + "%";
    yearsBox.appendChild(s);
  });

  function rulerOffset() {
    var header = document.querySelector(".top").offsetHeight;
    return header + ruler.offsetHeight + 12;
  }

  function openJob(job) {
    var details = job.el.querySelector("details");
    details.open = true;
    setActive(job);
    var y = job.el.getBoundingClientRect().top + window.pageYOffset - rulerOffset();
    window.scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
    lockUntil = Date.now() + 900;
  }

  // Ao rolar, a barra acompanha a empresa que está na tela.
  var lockUntil = 0;
  var ticking = false;

  function sync() {
    ticking = false;
    var top = ruler.getBoundingClientRect().top;
    var stickTop = document.querySelector(".top").offsetHeight;
    ruler.classList.toggle("is-stuck", top <= stickTop + 0.5);
    if (Date.now() < lockUntil) return;

    var line = rulerOffset() + 40;
    var current = jobs[0];
    for (var i = 0; i < jobs.length; i++) {
      if (jobs[i].el.getBoundingClientRect().top <= line) current = jobs[i];
    }
    setActive(current);
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(sync);
    }
  }

  ruler.hidden = false;
  document.documentElement.style.setProperty("--ruler-h", ruler.offsetHeight + "px");
  document.documentElement.style.scrollPaddingTop = rulerOffset() + "px";
  setActive(jobs[0]);
  sync();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  // Ao trocar de idioma, continua na mesma seção.
  var langLink = document.querySelector("[data-lang-link]");
  if (langLink) {
    langLink.addEventListener("click", function () {
      var current = "";
      Array.prototype.forEach.call(document.querySelectorAll("main section[id]"), function (sec) {
        if (sec.getBoundingClientRect().top <= window.innerHeight / 3) current = sec.id;
      });
      if (current && current !== "inicio") {
        langLink.href = langLink.href.split("#")[0] + "#" + current;
      }
    });
  }

  // Um único movimento: a carreira se desenha quando a barra aparece.
  if (!reduced && "IntersectionObserver" in window) {
    track.style.clipPath = "inset(0 100% 0 0)";
    var observer = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        track.style.clipPath = "";
        ruler.classList.add("is-drawing");
        observer.disconnect();
      }
    }, { threshold: 0.4 });
    observer.observe(ruler);
  }
})();
