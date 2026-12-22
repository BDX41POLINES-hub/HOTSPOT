var SPREADSHEET_ID = "1eslpP0pMICEbM2a40oiiv33gIqQxkZ38kfw7K72Si4Y";
var SHEET_NAME = "Data Hotspot";
var MAX_RECORDS_PER_REQUEST = 100;
var MAX_PHOTO_BYTES = 4 * 1024 * 1024;
var PHOTO_FOLDER_PROPERTY = "thermotrack_photo_folder_id";
var HEADERS = [
  "ID",
  "Tanggal",
  "ULP",
  "No. Tiang",
  "Latitude",
  "Longitude",
  "Suhu (°C)",
  "Foto",
  "Waktu Input",
  "Status"
];
var ALLOWED_ULP = ["Kudus Kota", "Bangsri", "Jepara", "Pati", "Juwana", "Rembang", "Blora", "Cepu"];

function doGet() {
  return HtmlService.createHtmlOutputFromFile("index")
    .setTitle("Dashboard Kudus")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function getSyncStatus() {
  SpreadsheetApp.openById(SPREADSHEET_ID);
  return { ok: true, sheetName: SHEET_NAME };
}

function getRecords() {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    var spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = spreadsheet.getSheetByName(SHEET_NAME);
    if (!sheet || sheet.getLastRow() < 2) return [];
    ensureHeaders(sheet);

    return sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).getValues()
      .map(function (row, index) {
        var id = String(row[0] || "");
        if (!id) return null;
        var date = sheetDateToISO(row[1]);
        var latitude = Number(row[4]);
        var longitude = Number(row[5]);
        var temperature = Number(row[6]);
        if (!date || !String(row[2] || "") || !String(row[3] || "") ||
            !isFinite(latitude) || !isFinite(longitude) || !isFinite(temperature)) {
          throw new Error("Data pada baris " + (index + 2) + " di spreadsheet tidak valid.");
        }
        var photoUrl = String(row[7] || "").trim();
        if (photoUrl.indexOf("https://drive.google.com/") !== 0) photoUrl = "";
        var createdAt = row[8] instanceof Date ? row[8].toISOString() : String(row[8] || "");
        return {
          id: id,
          date: date,
          ulp: String(row[2]),
          pole: String(row[3]),
          latitude: latitude,
          longitude: longitude,
          temperature: temperature,
          photoUrl: photoUrl,
          photoAvailable: Boolean(photoUrl),
          createdAt: createdAt,
          synced: true
        };
      })
      .filter(function (record) { return record !== null; });
  } finally {
    try {
      lock.releaseLock();
    } catch (error) {
      console.error(error);
    }
  }
}

function deleteRecord(recordId) {
  if (typeof recordId !== "string" || !recordId || recordId.length > 100) {
    throw new Error("ID catatan tidak valid.");
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    var spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = spreadsheet.getSheetByName(SHEET_NAME);
    if (!sheet || sheet.getLastRow() < 2) return { ok: true, deleted: false };
    ensureHeaders(sheet);
    var ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
    var deleted = false;
    for (var index = ids.length - 1; index >= 0; index--) {
      if (ids[index][0] === recordId) {
        sheet.deleteRow(index + 2);
        deleted = true;
      }
    }
    return { ok: true, deleted: deleted };
  } finally {
    try {
      lock.releaseLock();
    } catch (error) {
      console.error(error);
    }
  }
}

function doPost(event) {
  var payload;
  try {
    payload = JSON.parse(event && event.postData ? event.postData.contents : "{}");
  } catch (error) {
    return jsonResponse({ ok: false, error: "Format data tidak valid." });
  }

  try {
    var action = payload.action || "saveRecords";
    if (action === "getSyncStatus") return jsonResponse(getSyncStatus());
    if (action === "getRecords") return jsonResponse({ ok: true, records: getRecords() });
    if (action === "saveRecords") return jsonResponse(saveRecords(payload.records));
    if (action === "deleteRecord") return jsonResponse(deleteRecord(payload.id));
    throw new Error("Permintaan backend tidak dikenal.");
  } catch (error) {
    console.error(error);
    return jsonResponse({ ok: false, error: error.message || "Permintaan tidak dapat diproses." });
  }
}

function saveRecords(records) {
  if (!Array.isArray(records) || !records.length || records.length > MAX_RECORDS_PER_REQUEST) {
    throw new Error("Kirim antara 1 dan 100 catatan per permintaan.");
  }
  var normalized = records.map(validateRecord);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    var spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = spreadsheet.getSheetByName(SHEET_NAME);
    if (!sheet) sheet = spreadsheet.insertSheet(SHEET_NAME);
    ensureHeaders(sheet);

    var lastRow = sheet.getLastRow();
    var existingIds = Object.create(null);
    if (lastRow > 1) {
      sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues().forEach(function (row) {
        existingIds[row[0]] = true;
      });
    }

    var newRecords = normalized.filter(function (record) {
      if (existingIds[record.id]) return false;
      existingIds[record.id] = true;
      return true;
    });

    var photoUrls = {};
    var rows = newRecords.map(function (record) {
      var photoUrl = record.photoData ? savePhoto(record) : "";
      if (photoUrl) photoUrls[record.id] = photoUrl;
      return toSheetRow(record, photoUrl);
    });
    if (rows.length) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADERS.length).setValues(rows);
    }
    return { ok: true, added: rows.length, duplicates: normalized.length - rows.length, photoUrls: photoUrls };
  } finally {
    try {
      lock.releaseLock();
    } catch (error) {
      console.error(error);
    }
  }
}

function validateRecord(record) {
  if (!record || typeof record.id !== "string" || !record.id || record.id.length > 100) {
    throw new Error("ID catatan tidak valid.");
  }
  if (ALLOWED_ULP.indexOf(record.ulp) === -1) {
    throw new Error("Pilihan ULP tidak valid.");
  }
  if (typeof record.pole !== "string" || !record.pole.trim() || record.pole.length > 60) {
    throw new Error("Nomor tiang tidak valid.");
  }
  if (typeof record.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) {
    throw new Error("Tanggal inspeksi tidak valid.");
  }
  var parsedDate = new Date(record.date + "T00:00:00Z");
  if (isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== record.date) {
    throw new Error("Tanggal inspeksi tidak valid.");
  }

  var latitude = Number(record.latitude);
  var longitude = Number(record.longitude);
  var temperature = Number(record.temperature);
  if (!isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error("Latitude di luar rentang.");
  }
  if (!isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error("Longitude di luar rentang.");
  }
  if (!isFinite(temperature) || temperature < -50 || temperature > 1000) {
    throw new Error("Suhu tidak valid.");
  }

  var photoData = typeof record.photoData === "string" ? record.photoData : "";
  if (photoData && photoData.length > MAX_PHOTO_BYTES * 4 / 3 + 100) {
    throw new Error("Ukuran foto setelah diproses melebihi 4 MB.");
  }
  if (photoData && !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photoData)) {
    throw new Error("Format foto tidak valid.");
  }
  if (photoData && Utilities.base64Decode(photoData.split(",")[1]).length > MAX_PHOTO_BYTES) {
    throw new Error("Ukuran foto setelah diproses melebihi 4 MB.");
  }

  return {
    id: record.id,
    date: record.date,
    ulp: record.ulp,
    pole: record.pole.trim(),
    latitude: latitude,
    longitude: longitude,
    temperature: temperature,
    photoAvailable: Boolean(record.photoAvailable),
    photoData: photoData,
    createdAt: typeof record.createdAt === "string" ? record.createdAt : ""
  };
}

function ensureHeaders(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight("bold")
      .setBackground("#f4eddd");
    sheet.setFrozenRows(1);
    return;
  }

  var currentHeaders = sheet.getRange(1, 1, 1, HEADERS.length).getDisplayValues()[0];
  if (HEADERS.some(function (header, index) { return currentHeaders[index] !== header; })) {
    var oldHeaders = HEADERS.slice(0, HEADERS.length - 1);
    var matchesOldHeaders = oldHeaders.every(function (header, index) {
      return currentHeaders[index] === header;
    });
    if (matchesOldHeaders && !currentHeaders[HEADERS.length - 1]) {
      sheet.getRange(1, HEADERS.length).setValue(HEADERS[HEADERS.length - 1]);
      sheet.getRange(1, HEADERS.length).setFontWeight("bold").setBackground("#f4eddd");
      if (sheet.getLastRow() > 1) {
        var existingDataRows = sheet.getLastRow() - 1;
        var statusValues = Array.from({ length: existingDataRows }, function () { return ["Tercatat"]; });
        sheet.getRange(2, HEADERS.length, existingDataRows, 1).setValues(statusValues);
      }
      sheet.setFrozenRows(1);
      return;
    }
    throw new Error("Baris header pada sheet Data Hotspot tidak sesuai.");
  }
}

function sheetDateToISO(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  var text = String(value || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

function savePhoto(record) {
  var folderId = PropertiesService.getScriptProperties().getProperty(PHOTO_FOLDER_PROPERTY);
  var folder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.createFolder("ThermoTrack Photos");
  if (!folderId) {
    PropertiesService.getScriptProperties().setProperty(PHOTO_FOLDER_PROPERTY, folder.getId());
  }

  var fileName = "ThermoTrack-" + record.id + ".jpg";
  var existingFiles = folder.getFilesByName(fileName);
  if (existingFiles.hasNext()) return existingFiles.next().getUrl();

  var base64 = record.photoData.split(",")[1];
  var blob = Utilities.newBlob(
    Utilities.base64Decode(base64),
    "image/jpeg",
    fileName
  );
  return folder.createFile(blob).getUrl();
}

function toSheetRow(record, photoUrl) {
  return [
    safeText(record.id),
    safeText(record.date),
    safeText(record.ulp),
    safeText(record.pole),
    record.latitude,
    record.longitude,
    record.temperature,
    photoUrl ? safeText(photoUrl) : (record.photoAvailable ? "Foto belum tersinkron" : "Tidak ada"),
    safeText(record.createdAt),
    "Tercatat"
  ];
}

function safeText(value) {
  var text = String(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
