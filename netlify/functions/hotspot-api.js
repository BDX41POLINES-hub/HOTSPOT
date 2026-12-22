const ALLOWED_ACTIONS = new Set([
  "getSyncStatus",
  "getRecords",
  "saveRecords",
  "deleteRecord"
]);

function jsonResponse(statusCode, body) {
  return {
    statusCode: statusCode,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8"
    },
    body: JSON.stringify(body)
  };
}

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { ok: false, error: "Metode permintaan tidak diizinkan." });
  }

  var appScriptUrl = process.env.APPS_SCRIPT_WEB_APP_URL;
  if (!appScriptUrl) {
    return jsonResponse(500, { ok: false, error: "Environment variable APPS_SCRIPT_WEB_APP_URL belum diatur." });
  }

  var payload;
  try {
    var body = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : (event.body || "");
    payload = JSON.parse(body);
  } catch (error) {
    return jsonResponse(400, { ok: false, error: "Format permintaan tidak valid." });
  }

  if (!payload || !ALLOWED_ACTIONS.has(payload.action)) {
    return jsonResponse(400, { ok: false, error: "Aksi backend tidak dikenal." });
  }
  if (payload.action === "saveRecords" &&
      (!Array.isArray(payload.records) || !payload.records.length)) {
    return jsonResponse(400, { ok: false, error: "Daftar catatan tidak valid." });
  }
  if (payload.action === "deleteRecord" &&
      (typeof payload.id !== "string" || !payload.id)) {
    return jsonResponse(400, { ok: false, error: "ID catatan tidak valid." });
  }

  try {
    var response = await fetch(appScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "follow"
    });
    var responseText = await response.text();
    var result;
    try {
      result = JSON.parse(responseText);
    } catch (error) {
      return jsonResponse(502, { ok: false, error: "Apps Script mengembalikan respons yang tidak dapat dibaca." });
    }
    if (!response.ok) {
      return jsonResponse(502, { ok: false, error: result.error || "Permintaan ke Apps Script gagal." });
    }
    return jsonResponse(result.ok ? 200 : 400, result);
  } catch (error) {
    return jsonResponse(502, { ok: false, error: "Netlify tidak dapat menghubungi Apps Script." });
  }
};
