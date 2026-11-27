/**
 * Railcard Request PRO — Google Apps Script Backend
 * 1. ดึงข้อมูล Master CSV จาก Server ของ Google โดยตรง (แก้ปัญหา CORS 100%)
 * 2. เก็บข้อมูลคำขอ Railcard ถาวรในแท็บ Railcard_Tickets และ Railcard_Ticket_Items จนกว่าจะมีการสั่งลบ
 */

const PUBLISHED_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTRkw7L4h5Mbcm7qzO8OD9n9cQtmo3nHxXGJdtk5CDd8-4gIiDA7gUYo9SVXT2l4U_Im0G-Af_M6ROH/pub?output=csv';
const TICKET_SHEET_NAME = 'Railcard_Tickets';
const TICKET_ITEMS_SHEET_NAME = 'Railcard_Ticket_Items';

function doGet(e) {
  const action = e && e.parameter ? e.parameter.action : '';

  if (action === 'getTickets') {
    return jsonOutput({
      ok: true,
      tickets: getRealtimeTicketsFromSheet(),
      syncedAt: new Date().toISOString()
    });
  }

  if (action === 'getMasterCsv') {
    return jsonOutput({
      ok: true,
      csvText: getMasterCsvTextFromServer()
    });
  }

  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Railcard Request PRO — HHT & Mobile')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);

    if (body.action === 'deleteTickets' && Array.isArray(body.ticketIds)) {
      deleteTicketsFromSheet(body.ticketIds);
    } else if (body.action === 'upsertTicket' && body.ticket) {
      upsertSingleTicketToSheet(body.ticket);
    } else if (body.action === 'updateStatus' && body.ticketId) {
      updateTicketStatusOnSheet(body.ticketId, body.status, body.completedBy, body.items);
    } else if (Array.isArray(body.tickets)) {
      mergeAndSaveTicketsToSheet(body.tickets, body.deletedTicketIds || []);
    }

    return jsonOutput({
      ok: true,
      tickets: getRealtimeTicketsFromSheet(),
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    return jsonOutput({ ok: false, error: String(err) });
  }
}

function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * ดึงข้อมูล CSV จาก Google Sheet ฝั่ง Server (ไม่มีปัญหา CORS)
 */
function getMasterCsvTextFromServer(customUrl) {
  const url = customUrl || PUBLISHED_CSV_URL;
  const resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  if (resp.getResponseCode() === 200) {
    return resp.getContentText('UTF-8');
  }
  return '';
}

function getRealtimeTicketsFromSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(TICKET_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(TICKET_SHEET_NAME);
    sheet.appendRow(['Ticket_ID', 'Status', 'Priority', 'Zone', 'Reporter', 'Created_At', 'Completed_At', 'Completed_By', 'Item_Nos_Summary', 'Items_JSON']);
  }

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const tickets = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[0]) continue;
    let items = [];
    try {
      items = JSON.parse(row[9] || '[]');
    } catch (err) {
      items = [];
    }
    tickets.push({
      ticketId: String(row[0]),
      status: String(row[1] || 'OPEN'),
      priority: String(row[2] || 'NORMAL'),
      zone: String(row[3] || ''),
      reporter: String(row[4] || ''),
      createdAt: String(row[5] || ''),
      completedAt: String(row[6] || ''),
      completedBy: String(row[7] || ''),
      items: items
    });
  }
  return tickets;
}

function saveAllTicketsToSheet(tickets) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(TICKET_SHEET_NAME) || ss.insertSheet(TICKET_SHEET_NAME);
  sheet.clearContents();
  sheet.appendRow(['Ticket_ID', 'Status', 'Priority', 'Zone', 'Reporter', 'Created_At', 'Completed_At', 'Completed_By', 'Item_Nos_Summary', 'Items_JSON']);

  let itemSheet = ss.getSheetByName(TICKET_ITEMS_SHEET_NAME) || ss.insertSheet(TICKET_ITEMS_SHEET_NAME);
  itemSheet.clearContents();
  itemSheet.appendRow(['Ticket_ID', 'Status', 'Priority', 'Zone', 'Reporter', 'Item_No', 'Barcode', 'Product_Name', 'System_Price', 'Card_Size', 'Shelf_Price_Found', 'Reason', 'Label_Qty', 'Printed', 'Created_At']);

  tickets.forEach(function(t) {
    const itemNos = (t.items || []).map(function(it) { return it.itemNo; }).join(', ');
    sheet.appendRow([
      t.ticketId,
      t.status,
      t.priority || 'NORMAL',
      t.zone,
      t.reporter,
      t.createdAt,
      t.completedAt || '',
      t.completedBy || '',
      itemNos,
      JSON.stringify(t.items || [])
    ]);

    (t.items || []).forEach(function(it) {
      itemSheet.appendRow([
        t.ticketId,
        t.status,
        t.priority || 'NORMAL',
        t.zone,
        t.reporter,
        it.itemNo,
        it.barcode || '',
        it.name || '',
        it.systemPrice || '',
        it.cardSize || 'หน้าราว (Small)',
        it.shelfPrice || '',
        it.reason || '',
        it.qty || 1,
        it.printed ? 'YES' : 'NO',
        t.createdAt
      ]);
    });
  });

  return getRealtimeTicketsFromSheet();
}

function upsertSingleTicketToSheet(ticket) {
  const current = getRealtimeTicketsFromSheet();
  const idx = current.findIndex(function(t) { return t.ticketId === ticket.ticketId; });
  if (idx > -1) {
    current[idx] = ticket;
  } else {
    current.unshift(ticket);
  }
  return saveAllTicketsToSheet(current);
}

function updateTicketStatusOnSheet(ticketId, newStatus, completedBy, updatedItems) {
  const current = getRealtimeTicketsFromSheet();
  const target = current.find(function(t) { return t.ticketId === ticketId; });
  if (target) {
    target.status = newStatus;
    if (Array.isArray(updatedItems)) {
      target.items = updatedItems;
    }
    if (newStatus === 'COMPLETE') {
      target.completedAt = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
      target.completedBy = completedBy || 'ฝ่ายงาน Support';
    } else if (newStatus === 'OPEN') {
      target.completedAt = '';
    }
    saveAllTicketsToSheet(current);
  }
  return current;
}

function mergeAndSaveTicketsToSheet(incomingTickets, deletedIds) {
  const deletedSet = {};
  (deletedIds || []).forEach(function(id) { deletedSet[id] = true; });
  const existing = getRealtimeTicketsFromSheet();
  const map = {};
  existing.forEach(function(t) {
    if (!deletedSet[t.ticketId]) map[t.ticketId] = t;
  });
  (incomingTickets || []).forEach(function(t) {
    if (t && t.ticketId && !deletedSet[t.ticketId]) {
      map[t.ticketId] = t;
    }
  });
  const merged = Object.keys(map).map(function(k) { return map[k]; });
  return saveAllTicketsToSheet(merged);
}

function deleteTicketsFromSheet(ticketIds) {
  const delSet = {};
  (ticketIds || []).forEach(function(id) { delSet[id] = true; });
  const remaining = getRealtimeTicketsFromSheet().filter(function(t) {
    return !delSet[t.ticketId];
  });
  return saveAllTicketsToSheet(remaining);
}
