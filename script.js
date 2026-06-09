const LEFT_PATTERNS = {
  0: "0001101",
  1: "0011001",
  2: "0010011",
  3: "0111101",
  4: "0100011",
  5: "0110001",
  6: "0101111",
  7: "0111011",
  8: "0110111",
  9: "0001011",
};

const RIGHT_PATTERNS = {
  0: "1110010",
  1: "1100110",
  2: "1101100",
  3: "1000010",
  4: "1011100",
  5: "1001110",
  6: "1010000",
  7: "1000100",
  8: "1001000",
  9: "1110100",
};

const QUIET_MODULES = 9;
const BARCODE_MODULES = 95;
const TOTAL_MODULES = BARCODE_MODULES + QUIET_MODULES * 2;
const SVG_HEIGHT = 76;

const form = document.querySelector("#barcodeForm");
const upcInput = document.querySelector("#upcInput");
const scaleRange = document.querySelector("#scaleRange");
const scaleValue = document.querySelector("#scaleValue");
const showText = document.querySelector("#showText");
const preview = document.querySelector("#barcodePreview");
const details = document.querySelector("#resultDetails");
const headerStatus = document.querySelector("#headerStatus");
const printButton = document.querySelector("#printButton");
const downloadSvgButton = document.querySelector("#downloadSvgButton");
const downloadPngButton = document.querySelector("#downloadPngButton");

const state = {
  currentSvg: "",
  currentUpc: "",
};

function calculateCheckDigit(firstElevenDigits) {
  const digits = firstElevenDigits.split("").map(Number);
  const oddPositionSum = digits
    .filter((_, index) => index % 2 === 0)
    .reduce((sum, digit) => sum + digit, 0);
  const evenPositionSum = digits
    .filter((_, index) => index % 2 === 1)
    .reduce((sum, digit) => sum + digit, 0);
  const total = oddPositionSum * 3 + evenPositionSum;

  return String((10 - (total % 10)) % 10);
}

function normalizeUpc(rawValue) {
  const digitsOnly = rawValue.replace(/[\s-]/g, "");

  if (!digitsOnly) {
    throw new Error("Enter an 11- or 12-digit UPC-A number.");
  }

  if (!/^\d+$/.test(digitsOnly)) {
    throw new Error("UPC-A can only contain numbers, spaces, or hyphens.");
  }

  if (digitsOnly.length === 11) {
    const checkDigit = calculateCheckDigit(digitsOnly);
    return {
      completeUpc: digitsOnly + checkDigit,
      checkDigit,
      generatedCheckDigit: true,
    };
  }

  if (digitsOnly.length === 12) {
    const expected = calculateCheckDigit(digitsOnly.slice(0, 11));
    const actual = digitsOnly.slice(11);

    if (actual !== expected) {
      throw new Error(`Invalid check digit. For ${digitsOnly.slice(0, 11)}, the check digit should be ${expected}.`);
    }

    return {
      completeUpc: digitsOnly,
      checkDigit: actual,
      generatedCheckDigit: false,
    };
  }

  throw new Error("UPC-A needs exactly 11 digits plus a check digit, or the full 12 digits.");
}

function buildBarcodePattern(upc) {
  const leftSide = upc
    .slice(0, 6)
    .split("")
    .map((digit) => LEFT_PATTERNS[digit])
    .join("");
  const rightSide = upc
    .slice(6)
    .split("")
    .map((digit) => RIGHT_PATTERNS[digit])
    .join("");

  return `101${leftSide}01010${rightSide}101`;
}

function isGuardModule(index) {
  return index <= 2 || (index >= 45 && index <= 49) || index >= 92;
}

function renderBarcodeSvg(upc, includeText) {
  const pattern = buildBarcodePattern(upc);
  const bars = pattern
    .split("")
    .map((bit, index) => {
      if (bit !== "1") {
        return "";
      }

      const height = isGuardModule(index) ? 62 : 54;
      const x = QUIET_MODULES + index;

      return `<rect x="${x}" y="4" width="1" height="${height}" />`;
    })
    .join("");
  const text = includeText
    ? `<text x="${TOTAL_MODULES / 2}" y="73" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="8" letter-spacing="0">${upc}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="UPC-A barcode ${upc}" viewBox="0 0 ${TOTAL_MODULES} ${SVG_HEIGHT}" width="${TOTAL_MODULES * 4}" height="${SVG_HEIGHT * 4}" shape-rendering="crispEdges">
  <rect width="${TOTAL_MODULES}" height="${SVG_HEIGHT}" fill="#ffffff" />
  <g fill="#101410">${bars}</g>
  ${text}
</svg>`;
}

function setStatus(message, type = "ready") {
  headerStatus.textContent = message;
  headerStatus.classList.toggle("error", type === "error");
  details.classList.remove("error", "warning");

  if (type !== "ready") {
    details.classList.add(type);
  }
}

function updateScale() {
  const value = Number(scaleRange.value);
  scaleValue.value = `${value}%`;
  preview.style.setProperty("--barcode-display-width", `${Math.round(450 * (value / 100))}px`);
}

function updateBarcode() {
  try {
    const normalized = normalizeUpc(upcInput.value);
    const svg = renderBarcodeSvg(normalized.completeUpc, showText.checked);

    state.currentSvg = svg;
    state.currentUpc = normalized.completeUpc;
    preview.innerHTML = svg;
    details.innerHTML = `<strong>UPC-A ${normalized.completeUpc}</strong>${
      normalized.generatedCheckDigit
        ? `Check digit ${normalized.checkDigit} was added automatically.`
        : `Check digit ${normalized.checkDigit} is valid.`
    }`;
    setStatus("Ready");
  } catch (error) {
    state.currentSvg = "";
    state.currentUpc = "";
    preview.innerHTML = "";
    details.textContent = error.message;
    setStatus("Check UPC", "error");
  }
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}

function downloadSvg() {
  if (!state.currentSvg || !state.currentUpc) {
    updateBarcode();
  }

  if (state.currentSvg) {
    downloadFile(`upc-${state.currentUpc}.svg`, state.currentSvg, "image/svg+xml;charset=utf-8");
  }
}

function downloadPng() {
  if (!state.currentSvg || !state.currentUpc) {
    updateBarcode();
  }

  if (!state.currentSvg) {
    return;
  }

  const image = new Image();
  const svgBlob = new Blob([state.currentSvg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  image.onload = () => {
    const canvas = document.createElement("canvas");
    const scale = 2;
    canvas.width = image.naturalWidth * scale;
    canvas.height = image.naturalHeight * scale;

    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (!blob) {
        setStatus("PNG failed", "error");
        details.textContent = "The PNG export did not complete. SVG download is still available.";
        return;
      }

      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `upc-${state.currentUpc}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(link.href);
    }, "image/png");
    URL.revokeObjectURL(url);
  };

  image.onerror = () => {
    URL.revokeObjectURL(url);
    setStatus("PNG failed", "error");
    details.textContent = "The PNG export did not complete. SVG download is still available.";
  };

  image.src = url;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  updateBarcode();
});

upcInput.addEventListener("input", updateBarcode);
showText.addEventListener("change", updateBarcode);
scaleRange.addEventListener("input", updateScale);
printButton.addEventListener("click", () => window.print());
downloadSvgButton.addEventListener("click", downloadSvg);
downloadPngButton.addEventListener("click", downloadPng);

updateScale();
updateBarcode();
