/* Radio Programming prototype, shared code.
   The first part is plain data logic with no page access, so it can be tested in Node.
   The second part runs only in a browser. */

var BAND_TAGS = {
  "2 meters": "2m",
  "70 centimeters": "70cm",
  "1.25 meters": "1.25m",
  "6 meters": "6m"
};

function radioBandTags(radio) {
  var tags = [];
  (radio.bands || []).forEach(function (b) {
    if (BAND_TAGS[b]) tags.push(BAND_TAGS[b]);
  });
  return tags;
}

/* A channel fits a radio if the radio can tune it.
   Weather (162 MHz), marine VHF (156 MHz), and VHF public safety need the 2 meter range.
   UHF itinerant, GMRS/FRS, and UHF public safety need the 70 centimeter range.
   CB is 27 MHz. No radio in the catalog tunes CB, so CB channels never fit and are dropped. */
function channelFitsRadio(channel, radio) {
  var tags = radioBandTags(radio);
  if (channel.band === "weather") return tags.indexOf("2m") !== -1;
  if (channel.band === "marine") return tags.indexOf("2m") !== -1;
  if (channel.band === "uhf itinerant") return tags.indexOf("70cm") !== -1;
  if (channel.band === "gmrs/frs") return tags.indexOf("70cm") !== -1;
  if (channel.band === "public safety") {
    if (channel.frequency < 200) return tags.indexOf("2m") !== -1;
    return tags.indexOf("70cm") !== -1;
  }
  return tags.indexOf(channel.band) !== -1;
}

/* selections: { radioId, groupIds: [...], radiusMiles: number }
   Returns channel objects with a location number, starting at 0 the way CHIRP counts. */
function buildChannelList(servicesData, radiosData, selections) {
  var radio = null;
  radiosData.radios.forEach(function (r) {
    if (r.id === selections.radioId) radio = r;
  });
  if (!radio) return [];
  var out = [];
  servicesData.groups.forEach(function (group) {
    if (selections.groupIds.indexOf(group.id) === -1) return;
    group.channels.forEach(function (ch) {
      if (typeof ch.distanceMiles === "number" && ch.distanceMiles > selections.radiusMiles) return;
      if (!channelFitsRadio(ch, radio)) return;
      out.push({
        name: ch.name,
        frequency: ch.frequency,
        duplex: ch.duplex || "",
        offset: typeof ch.offset === "number" ? ch.offset : 0,
        toneMode: ch.toneMode || "",
        toneFreq: typeof ch.toneFreq === "number" ? ch.toneFreq : 88.5,
        mode: ch.mode || "FM",
        comment: ch.comment || ""
      });
    });
  });
  out.forEach(function (ch, i) { ch.location = i; });
  return out;
}

function csvCell(value) {
  var s = String(value);
  if (s.indexOf(",") !== -1 || s.indexOf('"') !== -1 || s.indexOf("\n") !== -1) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

/* CHIRP CSV import format. Receive-only rows use Duplex "off". */
function buildChirpCsv(channels) {
  var lines = ["Location,Name,Frequency,Duplex,Offset,Tone,rToneFreq,cToneFreq,Mode,Comment"];
  channels.forEach(function (ch) {
    var rTone = (ch.toneMode === "Tone" || ch.toneMode === "TSQL") ? ch.toneFreq : 88.5;
    var cTone = (ch.toneMode === "TSQL") ? ch.toneFreq : 88.5;
    lines.push([
      ch.location,
      csvCell(ch.name),
      Number(ch.frequency).toFixed(6),
      ch.duplex,
      Number(ch.offset).toFixed(6),
      ch.toneMode,
      Number(rTone).toFixed(1),
      Number(cTone).toFixed(1),
      ch.mode,
      csvCell(ch.comment)
    ].join(","));
  });
  return lines.join("\n") + "\n";
}

/* Plain word matching for typed or spoken requests. This is not AI.
   Returns the group ids whose words appear in the text. */
function parseRequest(text) {
  var t = " " + String(text || "").toLowerCase() + " ";
  var found = [];
  function has(words) {
    return words.some(function (w) { return t.indexOf(w) !== -1; });
  }
  if (has(["repeater"])) found.push("repeaters");
  if (has(["weather", "noaa"])) found.push("noaa");
  if (has(["police", "fire", "hospital", "public safety", "safety"])) found.push("public-safety");
  if (has(["simplex", "calling"])) found.push("simplex");
  if (has(["itinerant"])) found.push("uhf-itinerant");
  if (has(["gmrs", "frs"])) found.push("gmrs-frs");
  if (has(["marine", "boat"])) found.push("marine");
  if (has(["cb", "citizens band", "citizen band"])) found.push("cb");
  return found;
}

/* ---------------- Browser code below this line ---------------- */

if (typeof document !== "undefined") {

  var SIZE_STEPS = [12, 14, 16, 18, 20, 24, 28];

  function stored(key, fallback) {
    try {
      var v = window.localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function store(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* private mode: settings just do not persist */ }
  }

  function applySettings() {
    var theme = stored("rp-theme", "dark");
    if (theme !== "light") theme = "dark";
    document.documentElement.setAttribute("data-theme", theme);
    var size = parseInt(stored("rp-fontsize", "16"), 10);
    if (SIZE_STEPS.indexOf(size) === -1) size = 16;
    document.documentElement.style.setProperty("--base-size", size + "pt");
    var themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) {
      if (theme === "dark") {
        themeBtn.textContent = "Light theme";
        themeBtn.setAttribute("aria-label", "Switch to light theme");
      } else {
        themeBtn.textContent = "Dark theme";
        themeBtn.setAttribute("aria-label", "Switch to dark theme");
      }
    }
    var sizeLabel = document.getElementById("size-label");
    if (sizeLabel) sizeLabel.textContent = "Text size: " + size + " points";
  }

  function wireControls() {
    var themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        var now = document.documentElement.getAttribute("data-theme");
        store("rp-theme", now === "dark" ? "light" : "dark");
        applySettings();
      });
    }
    var down = document.getElementById("size-down");
    var up = document.getElementById("size-up");
    function step(dir) {
      var size = parseInt(stored("rp-fontsize", "16"), 10);
      var i = SIZE_STEPS.indexOf(size);
      if (i === -1) i = 2;
      i = Math.max(0, Math.min(SIZE_STEPS.length - 1, i + dir));
      store("rp-fontsize", String(SIZE_STEPS[i]));
      applySettings();
    }
    if (down) down.addEventListener("click", function () { step(-1); });
    if (up) up.addEventListener("click", function () { step(1); });
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadJson(path) {
    return fetch(path).then(function (r) {
      if (!r.ok) throw new Error("Could not load " + path);
      return r.json();
    });
  }

  function cableName(cablesData, cableId) {
    var found = "not verified";
    cablesData.cables.forEach(function (c) {
      if (c.id === cableId) found = c.name;
    });
    return found;
  }

  function powerStepText(radio) {
    if (radio.powerSequence === "on first") return "Turn the radio on first";
    if (radio.powerSequence === "off first") return "Keep the radio off first";
    return "Power step not verified yet";
  }

  function renderRadios() {
    var tableHost = document.getElementById("radio-table");
    var detailHost = document.getElementById("radio-details");
    Promise.all([loadJson("data/radios.json"), loadJson("data/cables.json")]).then(function (data) {
      var radiosData = data[0], cablesData = data[1];
      var html = '<table><caption>Sample radio catalog. Sample data only.</caption><thead><tr>' +
        '<th scope="col">Make</th><th scope="col">Model</th><th scope="col">Bands</th>' +
        '<th scope="col">Modes</th><th scope="col">Programming</th><th scope="col">Cable</th>' +
        '<th scope="col">Power step</th></tr></thead><tbody>';
      radiosData.radios.forEach(function (r) {
        html += "<tr><th scope=\"row\">" + escapeHtml(r.make) + "</th><td>" + escapeHtml(r.model) +
          "</td><td>" + escapeHtml(r.bands.join(", ")) + "</td><td>" + escapeHtml(r.modes.join(", ")) +
          "</td><td>" + escapeHtml(r.programmingMethod) + "</td><td>" + escapeHtml(cableName(cablesData, r.cableId)) +
          "</td><td>" + escapeHtml(powerStepText(r)) + "</td></tr>";
      });
      html += "</tbody></table>";
      tableHost.innerHTML = html;
      var details = "";
      radiosData.radios.forEach(function (r) {
        details += "<details><summary>" + escapeHtml(r.make + " " + r.model) + " details</summary>" +
          "<p>Bands: " + escapeHtml(r.bands.join(", ")) + ".</p>" +
          "<p>Modes: " + escapeHtml(r.modes.join(", ")) + ".</p>" +
          "<p>Programming: " + escapeHtml(r.programmingMethod) + ".</p>" +
          "<p>Cable: " + escapeHtml(cableName(cablesData, r.cableId)) + ".</p>" +
          "<p>Power step: " + escapeHtml(powerStepText(r)) + ".</p>" +
          "<p>Notes: " + escapeHtml(r.notes) + "</p></details>";
      });
      detailHost.innerHTML = details;
    }).catch(function (err) {
      tableHost.innerHTML = "<p>The radio list could not be loaded. " + escapeHtml(err.message) + "</p>";
    });
  }

  function renderCables() {
    var host = document.getElementById("cable-table");
    Promise.all([loadJson("data/cables.json"), loadJson("data/radios.json")]).then(function (data) {
      var cablesData = data[0], radiosData = data[1];
      function radioLabel(id) {
        var label = id;
        radiosData.radios.forEach(function (r) {
          if (r.id === id) label = r.make + " " + r.model;
        });
        return label;
      }
      var html = '<table><caption>Cable catalog. Real sourced first pass, published 2026-12-07. Entries marked UNVERIFIED are still being checked against sources.</caption><thead><tr>' +
        '<th scope="col">Cable</th><th scope="col">Status</th><th scope="col">Radio plug</th><th scope="col">USB chip</th>' +
        '<th scope="col">Fits these radios</th><th scope="col">Notes</th></tr></thead><tbody>';
      cablesData.cables.forEach(function (c) {
        var status = (c.verified === false)
          ? '<strong class="unverified-flag">UNVERIFIED</strong>'
          : "Checked";
        html += "<tr><th scope=\"row\">" + escapeHtml(c.name) + "</th><td>" + status +
          "</td><td>" + escapeHtml(c.radioConnector) +
          "</td><td>" + escapeHtml(c.usbChip) + "</td><td>" + escapeHtml(c.radioIds.map(radioLabel).join(", ")) +
          "</td><td>" + escapeHtml(c.notes) + "</td></tr>";
      });
      html += "</tbody></table>";
      host.innerHTML = html;
    }).catch(function (err) {
      host.innerHTML = "<p>The cable list could not be loaded. " + escapeHtml(err.message) + "</p>";
    });
  }

  function renderInstructions() {
    var host = document.getElementById("instruction-list");
    Promise.all([loadJson("data/radios.json"), loadJson("data/cables.json")]).then(function (data) {
      var radiosData = data[0], cablesData = data[1];
      var html = "";
      radiosData.radios.forEach(function (r) {
        var cable = null;
        cablesData.cables.forEach(function (c) { if (c.id === r.cableId) cable = c; });
        var powerLine;
        if (r.powerSequence === "on first") {
          powerLine = "Turn the radio on. Turn the volume up.";
        } else if (r.powerSequence === "off first") {
          powerLine = "Keep the radio off for now.";
        } else {
          powerLine = "The power step for this radio is not verified yet. Check the radio manual before you start.";
        }
        html += "<section><h3>" + escapeHtml(r.make + " " + r.model) + "</h3><ol class=\"steps\">" +
          "<li>Get the cable: " + escapeHtml(cable ? cable.name : "not verified") + ".</li>" +
          "<li>Plug the USB end of the cable into your computer.</li>" +
          "<li>Plug the other end into the radio. The plug is: " + escapeHtml(cable ? cable.radioConnector : "not verified") + ".</li>" +
          "<li>" + escapeHtml(powerLine) + "</li>" +
          "<li>Go to the Build a channel list page. Pick this radio. Pick what you want on it. Download the CHIRP file.</li>" +
          "<li>Open the file in CHIRP on your computer and send it to the radio. Writing to the radio right from this page comes in the next step.</li>" +
          "</ol><p>Notes: " + escapeHtml(r.notes) + "</p></section>";
      });
      host.innerHTML = html;
    }).catch(function (err) {
      host.innerHTML = "<p>The steps could not be loaded. " + escapeHtml(err.message) + "</p>";
    });
  }

  function duplexText(d) {
    if (d === "-") return "Minus";
    if (d === "+") return "Plus";
    if (d === "off") return "Off";
    return "Simplex";
  }

  function renderBuilder() {
    var radioSelect = document.getElementById("radio-select");
    var status = document.getElementById("builder-status");
    var results = document.getElementById("builder-results");
    var dataCache = null;

    function setStatus(msg) { status.textContent = msg; }

    loadJson("data/radios.json").then(function (radiosData) {
      radiosData.radios.forEach(function (r) {
        var opt = document.createElement("option");
        opt.value = r.id;
        opt.textContent = r.make + " " + r.model;
        radioSelect.appendChild(opt);
      });
    }).catch(function (err) {
      setStatus("The radio list could not be loaded. " + err.message);
    });

    function currentSelections() {
      var groupIds = [];
      ["repeaters", "simplex", "noaa", "public-safety", "uhf-itinerant", "gmrs-frs", "marine", "cb"].forEach(function (id) {
        var box = document.getElementById("group-" + id);
        if (box && box.checked) groupIds.push(id);
      });
      return {
        radioId: radioSelect.value,
        groupIds: groupIds,
        radiusMiles: parseInt(document.getElementById("radius-select").value, 10)
      };
    }

    function buildList() {
      return Promise.all([loadJson("data/services-sample.json"), loadJson("data/radios.json")]).then(function (data) {
        dataCache = data;
        return buildChannelList(data[0], data[1], currentSelections());
      });
    }

    function showTable(channels) {
      if (!channels.length) {
        results.innerHTML = "<p>No channels yet. Pick a radio and tick at least one box, then build again.</p>";
        return;
      }
      var html = '<table><caption>Your channel list. Sample data. Channel numbers start at 0, the way CHIRP counts.</caption><thead><tr>' +
        '<th scope="col">Channel</th><th scope="col">Name</th><th scope="col">Frequency (MHz)</th>' +
        '<th scope="col">Duplex</th><th scope="col">Offset (MHz)</th><th scope="col">Tone (Hz)</th>' +
        '<th scope="col">Mode</th><th scope="col">Transmit</th></tr></thead><tbody>';
      channels.forEach(function (ch) {
        var tone = (ch.toneMode === "Tone" || ch.toneMode === "TSQL") ? Number(ch.toneFreq).toFixed(1) : "None";
        var tx = ch.duplex === "off" ? "Off, receive only" : "On";
        html += "<tr><th scope=\"row\">" + ch.location + "</th><td>" + escapeHtml(ch.name) +
          "</td><td>" + Number(ch.frequency).toFixed(4) + "</td><td>" + duplexText(ch.duplex) +
          "</td><td>" + Number(ch.offset).toFixed(4) + "</td><td>" + tone +
          "</td><td>" + escapeHtml(ch.mode) + "</td><td>" + tx + "</td></tr>";
      });
      html += "</tbody></table>";
      results.innerHTML = html;
    }

    document.getElementById("build-button").addEventListener("click", function () {
      buildList().then(function (channels) {
        showTable(channels);
        setStatus("Your list has " + channels.length + " channels.");
      }).catch(function (err) { setStatus("Something went wrong. " + err.message); });
    });

    document.getElementById("download-button").addEventListener("click", function () {
      buildList().then(function (channels) {
        showTable(channels);
        if (!channels.length) {
          setStatus("No channels to download yet. Tick at least one box first.");
          return;
        }
        var csv = buildChirpCsv(channels);
        var blob = new Blob([csv], { type: "text/csv" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "channel-list-" + currentSelections().radioId + ".csv";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setStatus("Downloaded a CHIRP file with " + channels.length + " channels.");
      }).catch(function (err) { setStatus("Something went wrong. " + err.message); });
    });

    var groupLabels = {
      "repeaters": "Repeaters near me (sample)",
      "simplex": "Simplex calling frequencies",
      "noaa": "NOAA weather",
      "public-safety": "Public safety, receive only (sample)",
      "uhf-itinerant": "UHF itinerant (standard channels)",
      "gmrs-frs": "GMRS and FRS (standard channels)",
      "marine": "Marine VHF (standard channels)",
      "cb": "CB (standard channels)"
    };

    function applyWords(text) {
      var found = parseRequest(text);
      if (!found.length) {
        setStatus("No matching words found. Try words like repeaters, weather, police, simplex, itinerant, GMRS, marine, or CB. This page matches plain words. It is not AI.");
        return;
      }
      found.forEach(function (id) {
        var box = document.getElementById("group-" + id);
        if (box) box.checked = true;
      });
      setStatus("Ticked these boxes for you: " + found.map(function (id) { return groupLabels[id]; }).join(", ") +
        ". This page matches plain words. It is not AI.");
    }

    document.getElementById("words-button").addEventListener("click", function () {
      applyWords(document.getElementById("request-text").value);
    });

    var voiceButton = document.getElementById("voice-button");
    var voiceNote = document.getElementById("voice-note");
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      voiceButton.hidden = true;
      voiceNote.textContent = "Voice input is not available in this browser. Typing works instead.";
    } else {
      voiceNote.textContent = "Voice input is ready. Press the button and say what you want, like repeaters and weather.";
      voiceButton.addEventListener("click", function () {
        var rec = new Recognition();
        rec.lang = "en-US";
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        setStatus("Listening. Speak now.");
        rec.onresult = function (event) {
          var text = event.results[0][0].transcript;
          document.getElementById("request-text").value = text;
          applyWords(text);
        };
        rec.onerror = function (event) {
          setStatus("Voice input stopped: " + event.error + ". Typing works instead.");
        };
        rec.start();
      });
    }

    var serialNote = document.getElementById("serial-note");
    if ("serial" in navigator) {
      serialNote.textContent = "This browser can talk to radios over USB. Direct radio writing from this page comes in the next step. The CHIRP file download works now.";
    } else {
      serialNote.textContent = "Direct radio writing needs a desktop Chrome, Edge, or Firefox browser, and it arrives in the next step. The CHIRP file download works in every browser now.";
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    applySettings();
    wireControls();
    var page = document.body.getAttribute("data-page");
    if (page === "radios") renderRadios();
    if (page === "cables") renderCables();
    if (page === "instructions") renderInstructions();
    if (page === "builder") renderBuilder();
  });
}
