const seen = new Set();

function getFilenameFromUrl(url) {
  try {
    const u = new URL(url);
    const last = u.pathname.split("/").pop() || "model.glb";
    return last.toLowerCase().endsWith(".glb") ? last : "model.glb";
  } catch {
    return "model.glb";
  }
}

function looksLikeGlb(request) {
  const url = request?.request?.url || "";
  if (/\.glb(\?|$)/i.test(url)) return true;

  const headers = request?.response?.headers || [];
  const contentType = headers.find(
    h => h.name && h.name.toLowerCase() === "content-type"
  )?.value || "";

  return /model\/gltf-binary|application\/octet-stream/i.test(contentType) &&
         /glb|model|mesh|asset|download/i.test(url);
}

chrome.devtools.network.onRequestFinished.addListener((request) => {
  try {
    if (!looksLikeGlb(request)) return;

    const url = request.request.url;
    if (!url || seen.has(url)) return;
    seen.add(url);

    chrome.downloads.download({
      url,
      filename: `glb-captures/${getFilenameFromUrl(url)}`,
      saveAs: false,
      conflictAction: "uniquify"
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        console.warn("Download failed:", chrome.runtime.lastError.message, url);
      } else {
        console.log("Downloaded GLB:", url, "downloadId:", downloadId);
      }
    });
  } catch (err) {
    console.error("GLB Auto Saver error:", err);
  }
});