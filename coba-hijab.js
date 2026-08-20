(function () {
  "use strict";

  /* =========================================================
     Data & state
     ========================================================= */
  var HIJABS = [
    { name: "Fatima", color: "#570707", label: "Fatima", sub: "Burgundy" },
    { name: "Hayya", color: "#C3AEB5", label: "Hayya", sub: "Dusty Mauve" },
    { name: "Airy", color: "#B3A193", label: "Airy", sub: "Stone" },
    { name: "Aisha", color: "#8A6B5B", label: "Aisha", sub: "Mocha" }
  ];

  var state = {
    photo: null,
    imgW: 0,
    imgH: 0,
    canvasW: 720,
    canvasH: 900,
    scale: 1,
    ox: 0,
    oy: 0,
    opacity: 1,
    hijabIdx: 0,
    fitted: { w: 0, px: 0, py: 0 },
    drag: null
  };

  var overlays = [];

  var els = {
    canvas: document.getElementById("canvas"),
    canvasWrap: document.getElementById("canvasWrap"),
    placeholder: document.getElementById("placeholder"),
    fileInput: document.getElementById("fileInput"),
    drop: document.getElementById("drop"),
    hijabPicker: document.getElementById("hijabPicker"),
    scaleRange: document.getElementById("scaleRange"),
    yRange: document.getElementById("yRange"),
    xRange: document.getElementById("xRange"),
    opacityRange: document.getElementById("opacityRange"),
    autoBtn: document.getElementById("autoBtn"),
    resetBtn: document.getElementById("resetBtn"),
    downloadBtn: document.getElementById("downloadBtn"),
    status: document.getElementById("status"),
    modeTabs: document.getElementById("modeTabs"),
    overlayControls: document.getElementById("overlayControls"),
    aiControls: document.getElementById("aiControls"),
    hfToken: document.getElementById("hfToken"),
    aiSeries: document.getElementById("aiSeries"),
    aiGenerate: document.getElementById("aiGenerate"),
    aiStatus: document.getElementById("aiStatus"),
    loading: document.getElementById("loading"),
    aiResult: document.getElementById("aiResult"),
    aiResultImg: document.getElementById("aiResultImg"),
    aiDownloadBtn: document.getElementById("aiDownloadBtn")
  };

  var ctx = els.canvas.getContext("2d");

  /* =========================================================
     Preload overlays & build picker
     ========================================================= */
  function preloadOverlays() {
    return Promise.all(
      HIJABS.map(function (h, i) {
        return new Promise(function (resolve) {
          var img = new Image();
          img.onload = function () {
            overlays[i] = img;
            resolve();
          };
          img.onerror = function () {
            overlays[i] = null;
            resolve();
          };
          var key = h.name.toLowerCase();
          img.src =
            window.HIJAB_DATA && window.HIJAB_DATA[key]
              ? window.HIJAB_DATA[key]
              : "hijab/" + key + ".png";
        });
      })
    );
  }

  function buildPicker() {
    HIJABS.forEach(function (h, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hijab-option" + (i === 0 ? " active" : "");
      btn.dataset.index = i;
      btn.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      btn.innerHTML =
        '<span class="hijab-option__swatch" style="background:' + h.color + '"></span>' +
        '<span class="hijab-option__text"><strong>' + h.label + "</strong><small>" + h.sub + "</small></span>";
      btn.addEventListener("click", function () {
        state.hijabIdx = i;
        document.querySelectorAll(".hijab-option").forEach(function (el, idx) {
          var on = idx === i;
          el.classList.toggle("active", on);
          el.setAttribute("aria-pressed", on ? "true" : "false");
        });
        draw();
      });
      els.hijabPicker.appendChild(btn);
    });
  }

  /* =========================================================
     Drawing
     ========================================================= */
  function fitCanvas() {
    var maxW = 720;
    var maxH = 900;
    var scale = Math.min(maxW / state.imgW, maxH / state.imgH, 1);
    state.canvasW = Math.round(state.imgW * scale);
    state.canvasH = Math.round(state.imgH * scale);
    els.canvas.width = state.canvasW;
    els.canvas.height = state.canvasH;
  }

  function fitDefault() {
    var w = state.canvasW * 0.95;
    state.fitted = {
      w: w,
      px: (state.canvasW - w) / 2,
      py: state.canvasH * 0.04
    };
    resetOffsets();
  }

  function resetOffsets() {
    state.scale = 1;
    state.ox = 0;
    state.oy = 0;
    state.opacity = 1;
    els.scaleRange.value = 100;
    els.yRange.value = 0;
    els.xRange.value = 0;
    els.opacityRange.value = 100;
  }

  function draw() {
    if (!state.photo) return;
    ctx.clearRect(0, 0, state.canvasW, state.canvasH);
    ctx.drawImage(state.photo, 0, 0, state.canvasW, state.canvasH);

    var ov = overlays[state.hijabIdx];
    if (ov) {
      var ow = state.fitted.w * state.scale;
      var oh = ow * (ov.height / ov.width);
      var px = state.fitted.px + state.ox;
      var py = state.fitted.py + state.oy;
      ctx.globalAlpha = state.opacity;
      ctx.drawImage(ov, px, py, ow, oh);
      ctx.globalAlpha = 1;
    }
    els.downloadBtn.disabled = false;
  }

  function setStatus(msg) {
    if (els.status) els.status.textContent = msg || "";
  }

  /* =========================================================
     Upload
     ========================================================= */
  function loadPhoto(file) {
    if (!file || !file.type.match(/^image\//)) {
      setStatus("Pilih file gambar (JPG/PNG).");
      return;
    }
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        state.photo = img;
        state.imgW = img.naturalWidth;
        state.imgH = img.naturalHeight;
        fitCanvas();
        fitDefault();
        els.placeholder.style.display = "none";
        els.aiResult.hidden = true;
        draw();
        setStatus("Foto dimuat. Pilih hijab dan atur posisinya.");
        autoPlaceOnce();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  els.drop.addEventListener("click", function () {
    els.fileInput.click();
  });
  els.drop.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      els.fileInput.click();
    }
  });
  els.drop.addEventListener("dragover", function (e) {
    e.preventDefault();
    els.drop.classList.add("dragover");
  });
  els.drop.addEventListener("dragleave", function () {
    els.drop.classList.remove("dragover");
  });
  els.drop.addEventListener("drop", function (e) {
    e.preventDefault();
    els.drop.classList.remove("dragover");
    loadPhoto(e.dataTransfer.files[0]);
  });
  els.fileInput.addEventListener("change", function () {
    loadPhoto(els.fileInput.files[0]);
  });

  /* =========================================================
     Auto placement (FaceDetector — Chrome/Edge)
     ========================================================= */
  var detectRan = false;

  function autoPlaceOnce() {
    if (detectRan) return;
    detectRan = true;
    if (!("FaceDetector" in window)) {
      setStatus("Deteksi wajah otomatis tidak tersedia di browser ini. Geser manual dengan slider / seret langsung di foto.");
      return;
    }
    placeByFace();
  }

  els.autoBtn.addEventListener("click", function () {
    if (!state.photo) {
      setStatus("Upload foto dulu.");
      return;
    }
    if ("FaceDetector" in window) {
      placeByFace();
    } else {
      fitDefault();
      draw();
    }
  });

  function placeByFace() {
    try {
      var fd = new FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
      fd.detect(state.photo)
        .then(function (faces) {
          if (!faces || faces.length === 0) {
            setStatus("Wajah tidak terdeteksi. Atur posisi secara manual.");
            return;
          }
          var b = faces[0].boundingBox;
          var ratio = state.canvasW / state.imgW;
          var fx = b.x * ratio;
          var fy = b.y * ratio;
          var fw = b.width * ratio;
          var fh = b.height * ratio;

          var ov = overlays[state.hijabIdx] || { width: 800, height: 1000 };
          var w = fw * 3.1;
          var h = w * (ov.height / ov.width);
          state.fitted = {
            w: w,
            px: fx + fw / 2 - w / 2,
            py: fy + fh - h * 0.62
          };
          resetOffsets();
          draw();
          setStatus("Hijab dipasang otomatis. Haluskan dengan slider atau seret langsung.");
        })
        .catch(function () {
          setStatus("Deteksi gagal. Atur posisi secara manual.");
        });
    } catch (err) {
      setStatus("Deteksi wajah tidak didukung browser ini. Atur manual.");
    }
  }

  /* =========================================================
     Sliders
     ========================================================= */
  els.scaleRange.addEventListener("input", function () {
    state.scale = parseInt(els.scaleRange.value, 10) / 100;
    draw();
  });
  els.yRange.addEventListener("input", function () {
    state.oy = parseInt(els.yRange.value, 10);
    draw();
  });
  els.xRange.addEventListener("input", function () {
    state.ox = parseInt(els.xRange.value, 10);
    draw();
  });
  els.opacityRange.addEventListener("input", function () {
    state.opacity = parseInt(els.opacityRange.value, 10) / 100;
    draw();
  });

  els.resetBtn.addEventListener("click", function () {
    if (!state.photo) return;
    fitDefault();
    draw();
    setStatus("");
  });

  /* =========================================================
     Drag hijab on canvas
     ========================================================= */
  els.canvas.addEventListener("pointerdown", function (e) {
    if (!state.photo) return;
    state.drag = {
      x: e.clientX,
      y: e.clientY,
      ox: state.ox,
      oy: state.oy
    };
    els.canvas.setPointerCapture(e.pointerId);
    els.canvas.style.cursor = "grabbing";
  });

  els.canvas.addEventListener("pointermove", function (e) {
    if (!state.drag) return;
    state.ox = state.drag.ox + (e.clientX - state.drag.x);
    state.oy = state.drag.oy + (e.clientY - state.drag.y);
    els.xRange.value = clamp(state.ox, -220, 220);
    els.yRange.value = clamp(state.oy, -220, 220);
    draw();
  });

  els.canvas.addEventListener("pointerup", function (e) {
    if (!state.drag) return;
    state.drag = null;
    els.canvas.style.cursor = "grab";
  });

  els.canvas.addEventListener("pointercancel", function () {
    state.drag = null;
    els.canvas.style.cursor = "grab";
  });

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  /* =========================================================
     Download (overlay)
     ========================================================= */
  els.downloadBtn.addEventListener("click", function () {
    if (!state.photo) {
      setStatus("Upload foto dulu.");
      return;
    }
    try {
      var a = document.createElement("a");
      a.download = "naazneen-hijab.png";
      a.href = els.canvas.toDataURL("image/png");
      a.click();
      setStatus("Download siap. Cek folder Unduhan browser.");
    } catch (err) {
      setStatus("Download gagal: kanvas terkunci oleh browser. Buka halaman lewat server lokal (http://localhost) atau hosting.");
    }
  });

  /* =========================================================
     Tabs: Overlay vs AI
     ========================================================= */
  els.modeTabs.addEventListener("click", function (e) {
    var tab = e.target.closest(".tab");
    if (!tab) return;
    document.querySelectorAll(".tab").forEach(function (t) {
      t.classList.toggle("active", t === tab);
    });
    var mode = tab.dataset.mode;
    els.overlayControls.hidden = mode !== "overlay";
    els.aiControls.hidden = mode !== "ai";
  });

  /* =========================================================
     AI Generate (free Hugging Face Inference Providers)
     ========================================================= */
  var storedToken = localStorage.getItem("hfToken");
  if (storedToken && els.hfToken) {
    els.hfToken.value = storedToken;
  }

  els.aiGenerate.addEventListener("click", generateAI);

  async function generateAI() {
    var token = (els.hfToken.value || "").trim();
    if (!token) {
      setStatus("Masukkan token Hugging Face dulu.");
      return;
    }
    localStorage.setItem("hfToken", token);
    showLoading(true);
    els.aiGenerate.disabled = true;

    try {
      var mod = await import(
        /* webpackIgnore: true */
        "https://cdn.jsdelivr.net/npm/@huggingface/inference@3/+esm"
      );
      var client = new mod.InferenceClient(token);
      var series = els.aiSeries.value;

      var prompt =
        "Professional fashion portrait photo of a beautiful young Indonesian muslimah " +
        "wearing an elegant islamic hijab in " +
        series +
        " style, syar'i modest fashion, high quality fabric, soft natural lighting, " +
        "warm neutral studio background, premium fashion brand aesthetic, photorealistic, 4k";

      var result = await client.textToImage({
        model: "black-forest-labs/FLUX.1-schnell",
        inputs: prompt,
        parameters: { num_inference_steps: 4, width: 832, height: 1216 }
      });

      var url = URL.createObjectURL(result);
      els.aiResultImg.src = url;
      els.aiResult.hidden = false;
      els.aiDownloadBtn.href = url;
      els.aiDownloadBtn.hidden = false;
      els.placeholder.style.display = "none";
      setStatus("Hasil AI siap. Klik Download Hasil AI untuk menyimpan.");
    } catch (err) {
      setStatus("Gagal generate: " + (err && err.message ? err.message : "terjadi kesalahan. Cek token / kredit akun HF."));
    } finally {
      showLoading(false);
      els.aiGenerate.disabled = false;
    }
  }

  function showLoading(on) {
    els.loading.hidden = !on;
  }

  /* =========================================================
     Init
     ========================================================= */
  buildPicker();
  preloadOverlays().then(function () {
    if (state.photo) draw();
  });
})();
