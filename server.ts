import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

// Initial standard orders for our system (cleared of fallback values to preserve real orders only)
const DEFAULT_ORDERS: any[] = [];

// Helper to recursively extract values from nested properties or wrapped arrays in webhook payloads
function extractValue(body: any, keys: string[]): any {
  if (!body) return undefined;

  // 1. If it's an array, look inside items
  if (Array.isArray(body)) {
    for (const item of body) {
      if (item && typeof item === 'object') {
        const val = extractValue(item, keys);
        if (val !== undefined && val !== "") return val;
      }
    }
    if (body[0] !== undefined) {
      return extractValue(body[0], keys);
    }
  }

  if (typeof body !== 'object') return undefined;

  // 2. Direct property lookup
  for (const key of keys) {
    if (body[key] !== undefined && body[key] !== "") {
      return body[key];
    }
  }

  // 3. Check common inner wrappers
  const innerWrappers = ["body", "data", "json", "params", "order", "payload"];
  for (const wrapper of innerWrappers) {
    if (body[wrapper] !== undefined) {
      const val = extractValue(body[wrapper], keys);
      if (val !== undefined && val !== "") return val;
    }
  }

  // 4. Recursive search
  for (const k of Object.keys(body)) {
    if (body[k] && typeof body[k] === 'object') {
      const val = extractValue(body[k], keys);
      if (val !== undefined && val !== "") return val;
    }
  }

  return undefined;
}

function parseGoogleSheetsResponse(bodyText: string) {
  const startExpr = "google.visualization.Query.setResponse(";
  const startIndex = bodyText.indexOf(startExpr);
  if (startIndex === -1) {
    try {
      return JSON.parse(bodyText);
    } catch (e) {
      throw new Error("Invalid format in Google Sheets response. Please ensure that 'Anyone with the link can view' is enabled on the spreadsheet.");
    }
  }
  const jsonStart = startIndex + startExpr.length;
  const jsonEnd = bodyText.lastIndexOf(");");
  if (jsonEnd === -1) {
    throw new Error("Invalid trailing format in Google Sheets response.");
  }
  const jsonString = bodyText.substring(jsonStart, jsonEnd);
  const data = JSON.parse(jsonString);
  
  if (data.status !== "ok") {
    throw new Error(`Google Sheets returned non-ok status: ${data.status}`);
  }
  
  const table = data.table;
  const cols = table.cols.map((col: any, idx: number) => {
    const rawLabel = col.label ? col.label.trim().toLowerCase().replace(/\s+/g, "_") : "";
    return {
      label: rawLabel || `col_${idx}`,
      idx
    };
  });
  
  const parsedRows: any[] = [];
  for (const row of table.rows) {
    if (!row || !row.c) continue;
    const item: any = {};
    cols.forEach((col: any) => {
      const cell = row.c[col.idx];
      item[col.label] = cell && cell.v !== null && cell.v !== undefined ? cell.v : "";
    });
    
    const hasContent = Object.values(item).some(v => v !== "");
    if (hasContent) {
      parsedRows.push(item);
    }
  }
  return parsedRows;
}

const DB_PATH = path.join(process.cwd(), "orders_db.json");
const LOG_PATH = path.join(process.cwd(), "logs_db.json");

function getOrders() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_ORDERS, null, 2), "utf-8");
      return DEFAULT_ORDERS;
    }
    const data = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(data);
  } catch (error) {
    console.error("Error reading database file, returning default:", error);
    return DEFAULT_ORDERS;
  }
}

function saveOrders(orders: any[]) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(orders, null, 2), "utf-8");
  } catch (error) {
    console.error("Error saving database file:", error);
  }
}

function getApiLogs() {
  try {
    if (!fs.existsSync(LOG_PATH)) {
      fs.writeFileSync(LOG_PATH, JSON.stringify([], null, 2), "utf-8");
      return [];
    }
    const data = fs.readFileSync(LOG_PATH, "utf-8");
    return JSON.parse(data);
  } catch (error) {
    return [];
  }
}

function saveApiLogs(logs: any[]) {
  try {
    fs.writeFileSync(LOG_PATH, JSON.stringify(logs.slice(0, 100), null, 2), "utf-8");
  } catch (error) {
    console.error("Error saving log database:", error);
  }
}

function appendApiLog(log: any) {
  const logs = getApiLogs();
  logs.unshift(log);
  saveApiLogs(logs);
}

const PRODUCTS_DB_PATH = path.join(process.cwd(), "products_db.json");
const MOVEMENTS_DB_PATH = path.join(process.cwd(), "manual_movements_db.json");

function getProducts() {
  try {
    if (!fs.existsSync(PRODUCTS_DB_PATH)) {
      return [];
    }
    const data = fs.readFileSync(PRODUCTS_DB_PATH, "utf-8");
    return JSON.parse(data);
  } catch (error) {
    console.error("Error reading products database:", error);
    return [];
  }
}

function saveProducts(products: any[]) {
  try {
    fs.writeFileSync(PRODUCTS_DB_PATH, JSON.stringify(products, null, 2), "utf-8");
  } catch (error) {
    console.error("Error saving products database file:", error);
  }
}

function getManualMovements() {
  try {
    if (!fs.existsSync(MOVEMENTS_DB_PATH)) {
      return [];
    }
    const data = fs.readFileSync(MOVEMENTS_DB_PATH, "utf-8");
    return JSON.parse(data);
  } catch (error) {
    console.error("Error reading manual movements database:", error);
    return [];
  }
}

function saveManualMovements(movements: any[]) {
  try {
    fs.writeFileSync(MOVEMENTS_DB_PATH, JSON.stringify(movements, null, 2), "utf-8");
  } catch (error) {
    console.error("Error saving manual movements database file:", error);
  }
}

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

// Export app instance so Netlify / serverless can import and run it
export { app };

// Initialize and configure core middleware and API routes synchronously so that serverless functions (Netlify, etc.)
// can import a fully routed Express app immediately on load.
function setupCoreApp() {
  // Middleware for cross-origin and body processing with expanded type support to fix missing N8N JSON headers
  app.use(express.json({ type: ['application/json', 'text/plain', 'application/octet-stream'] }));
  app.use(express.urlencoded({ extended: true }));

  // CORS middleware for external systems like n8n
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
      res.sendStatus(200);
    } else {
      next();
    }
  });

  // REST API Endpoints

  // Products REST API
  app.get(["/api/products", "/api/products/"], (req, res) => {
    try {
      const products = getProducts();
      res.json(products);
    } catch (e: any) {
      res.status(500).json({ error: true, message: e.message });
    }
  });

  app.post(["/api/products/sync", "/api/products/sync/"], (req, res) => {
    try {
      const syncProducts = req.body;
      if (Array.isArray(syncProducts)) {
        saveProducts(syncProducts);
        res.json({ success: true, count: syncProducts.length });
      } else {
        res.status(400).json({ error: true, message: "Expected an array of products" });
      }
    } catch (e: any) {
      res.status(500).json({ error: true, message: e.message });
    }
  });

  app.post(["/api/products", "/api/products/"], (req, res) => {
    try {
      const newProduct = req.body;
      if (!newProduct || !newProduct.name) {
        return res.status(400).json({ error: true, message: "Product name is required" });
      }
      const products = getProducts();
      products.unshift(newProduct);
      saveProducts(products);
      res.status(201).json(newProduct);
    } catch (e: any) {
      res.status(500).json({ error: true, message: e.message });
    }
  });

  app.put(["/api/products/:id", "/api/products/:id/"], (req, res) => {
    try {
      const { id } = req.params;
      const updatedProduct = req.body;
      const products = getProducts();
      const index = products.findIndex((p: any) => p.id === id);
      if (index === -1) {
        return res.status(404).json({ error: true, message: "Product not found" });
      }
      products[index] = { ...products[index], ...updatedProduct };
      saveProducts(products);
      res.json(products[index]);
    } catch (e: any) {
      res.status(500).json({ error: true, message: e.message });
    }
  });

  app.delete(["/api/products/:id", "/api/products/:id/"], (req, res) => {
    try {
      const { id } = req.params;
      const products = getProducts();
      const filtered = products.filter((p: any) => p.id !== id);
      if (filtered.length === products.length) {
        return res.status(404).json({ error: true, message: "Product not found" });
      }
      saveProducts(filtered);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: true, message: e.message });
    }
  });

  // Manual Movements REST API
  app.get(["/api/manual-movements", "/api/manual-movements/"], (req, res) => {
    try {
      const movements = getManualMovements();
      res.json(movements);
    } catch (e: any) {
      res.status(500).json({ error: true, message: e.message });
    }
  });

  app.post(["/api/manual-movements/sync", "/api/manual-movements/sync/"], (req, res) => {
    try {
      const syncMovements = req.body;
      if (Array.isArray(syncMovements)) {
        saveManualMovements(syncMovements);
        res.json({ success: true, count: syncMovements.length });
      } else {
        res.status(400).json({ error: true, message: "Expected an array of movements" });
      }
    } catch (e: any) {
      res.status(500).json({ error: true, message: e.message });
    }
  });

  app.post(["/api/manual-movements", "/api/manual-movements/"], (req, res) => {
    try {
      const newMove = req.body;
      if (!newMove) {
        return res.status(400).json({ error: true, message: "Movement body is required" });
      }
      const movements = getManualMovements();
      movements.unshift(newMove);
      saveManualMovements(movements);
      res.status(201).json(newMove);
    } catch (e: any) {
      res.status(500).json({ error: true, message: e.message });
    }
  });

  // 1. Get all orders
  app.get(["/api/orders", "/api/orders/"], (req, res) => {
    const orders = getOrders();
    res.json(orders);
  });

  // 1.5. Dynamic Google Sheets integration Reader & Sync service
  app.get("/api/sheets-sync", async (req, res) => {
    try {
      const sheetId = (req.query.sheetId as string) || "1N1xITwwgZpyIwoiUCn5iVquzUu884bSZj9mP59uKRSM";
      const sheetName = (req.query.sheetName as string) || "orders";
      
      const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
      console.log(`[Google Sheets API Sync] Fetching spreadsheet from: ${url}`);
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch from Google Sheets URL (HTTP ${response.status})`);
      }
      
      const bodyText = await response.text();
      const parsedRows = parseGoogleSheetsResponse(bodyText);
      
      // Map parsed rows to system Order structure
      const mappedOrders = parsedRows.map((row: any, idx: number) => {
        // Match columns defensively using common Arabic/English names
        const customerName = row.customer_name || row['customer name'] || row['اسم_العميل'] || row['اسم العميل'] || row['الاسم'] || row['اسم'] || row.customername || "عميل Google Sheet";
        const phone = row.phone || row['رقم_الهاتف'] || row['رقم الهاتف'] || row['الهاتف'] || row['تليفون'] || row.phonenumber || "غير متوفر";
        const product = row.product || row['المنتج'] || row['اسم_المنتج'] || row['الطلب'] || row.productname || "آيفون 16";
        const priceValue = row.price || row['السعر'] || row['القيمة'] || row['سعر'] || row.pricevalue || 1200;
        const province = row.province || row['المحافظة'] || row['المدينة'] || row['العنوان'] || row.city || "القاهرة";
        
        // Normalize status
        let rawStatus = (row.status || row['الحالة'] || "new").toString().toLowerCase().trim();
        if (rawStatus === "جديد") rawStatus = "new";
        if (rawStatus === "مؤكد") rawStatus = "confirmed";
        if (rawStatus === "تم الشحن") rawStatus = "shipped";
        if (rawStatus === "تم التوصيل") rawStatus = "delivered";
        if (rawStatus === "ملغي") rawStatus = "cancelled";
        
        const finalStatus = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'].includes(rawStatus) 
          ? rawStatus 
          : 'new';
        
        // Match or synthesize date
        const dateStr = row.date || row['التاريخ'] || row['تاريخ'] || new Date().toISOString().slice(0, 16).replace('T', ' ');
        
        return {
          id: `GS-${1000 + idx}`, // Mark Google Sheets items clearly
          customerName: String(customerName).trim(),
          phone: String(phone).trim(),
          province: String(province).trim(),
          product: String(product).trim(),
          price: Number(priceValue) || 0,
          status: finalStatus,
          date: dateStr,
          source: "Google Sheets"
        };
      });
      
      res.json({
        success: true,
        sheetId,
        sheetName,
        totalCount: mappedOrders.length,
        orders: mappedOrders
      });
    } catch (err: any) {
      console.error("[Google Sheets API Sync] Error processing sync:", err);
      res.status(500).json({
        success: false,
        message: err.message || "Failed to parse Google Sheets data. Please verify the sheet sharing permissions."
      });
    }
  });

  // 2. Clear / Reset orders database
  app.post(["/api/orders/reset", "/api/orders/reset/"], (req, res) => {
    saveOrders(DEFAULT_ORDERS);
    res.json({ success: true, message: "Database reset to default template items successfully", data: DEFAULT_ORDERS });
  });

  // 3. Create a new order (Designed specifically for WhatsApp n8n Webhook incoming data payloads)
  app.post(["/api/orders", "/api/orders/"], (req, res) => {
    try {
      // 1. Authentication check via Bearer token to bypass any cookies/sessions
      const authHeader = req.headers.authorization;
      if (!authHeader || authHeader !== 'Bearer n8n-dashboard-secret') {
        const errorMsg = "Unauthorized: Invalid or missing token";
        console.warn(`[API Webhook] Unauthorized access attempt. Auth Header: "${authHeader || 'None'}"`);
        
        // Log the rejected unauthorized access for live feedback in the dashboard events log
        appendApiLog({
          id: `srv-log-${Date.now()}-${Math.random()}`,
          timestamp: new Date().toLocaleTimeString(),
          orderId: "UNAUTHORIZED",
          product: "N/A",
          status: "REJECTED_401",
          payload: JSON.stringify({ headers: { authorization: req.headers.authorization, host: req.headers.host }, body: req.body }, null, 2),
          url: "/api/orders (N8N INCOMING)",
          httpStatus: 401,
          latencyMs: 1
        });

        return res.status(401).json({
          success: false,
          message: "Unauthorized"
        });
      }

      // Log incoming raw request payload for debugging n8n integration parameters
      console.log(`[API Webhook] Received Webhook POST:`, JSON.stringify(req.body, null, 2));

      // Support extremely robust recursive search for n8n payload key variations (Arabic, English, snake_case, camelCase)
      const customerNameVal = extractValue(req.body, ["customer_name", "customerName", "customer", "name", "الاسم", "اسم_العميل"]);
      const phoneVal = extractValue(req.body, ["phone", "phone_number", "phoneNumber", "mobile", "الهاتف", "رقم_الهاتف", "whatsapp"]);
      const productVal = extractValue(req.body, ["order", "product", "product_name", "productName", "item", "المنتج", "الطلب"]);
      const priceVal = extractValue(req.body, ["price", "amount", "total", "السعر", "القيمة"]);
      const provinceVal = extractValue(req.body, ["province", "city", "address", "governorate", "المحافظة", "العنوان", "الدولة", "المنطقة"]);
      const statusVal = extractValue(req.body, ["status", "order_status", "state", "الحالة"]);
      const emailVal = extractValue(req.body, ["email", "e_mail", "mail", "البريد", "البريد_الإلكتروني"]);

      if (!customerNameVal || !phoneVal) {
        const errorMsg = "Missing required fields: customer_name and phone are mandatory.";
        console.warn(`[API Webhook] Failed processing webhook - missing customer_name or phone. Parsed customerName: "${customerNameVal}", phone: "${phoneVal}"`);
        
        // Auto-log the rejected request for instant diagnostic feedback on dashboard
        appendApiLog({
          id: `srv-log-${Date.now()}-${Math.random()}`,
          timestamp: new Date().toLocaleTimeString(),
          orderId: "FAIL_BAD_PAYLOAD",
          product: String(productVal || "N/A"),
          status: "REJECTED_400",
          payload: JSON.stringify(req.body, null, 2),
          url: "/api/orders (N8N INCOMING)",
          httpStatus: 400,
          latencyMs: 4
        });

        return res.status(400).json({ 
          success: false, 
          message: errorMsg,
          parsed: {
            customerName: customerNameVal || null,
            phone: phoneVal || null,
            product: productVal || null,
            price: priceVal || null
          }
        });
      }

      const currentOrders = getOrders();
      
      // Generate randomized ORD-XXXX format
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      const newId = `ORD-${randomNum}`;

      // Get current date
      const dateStr = new Date().toISOString()
        .slice(0, 16)
        .replace('T', ' ');

      const newOrder: any = {
        id: newId,
        customerName: String(customerNameVal).trim(),
        phone: String(phoneVal).trim(),
        province: String(provinceVal || "غير محدد").trim(),
        product: String(productVal || "غير محدد").trim(),
        price: Number(priceVal) || 1200,
        status: (statusVal || "new").toLowerCase(),
        date: dateStr
      };

      if (emailVal) {
        newOrder.email = String(emailVal).trim();
      }

      // Prepend to orders array
      currentOrders.unshift(newOrder);
      saveOrders(currentOrders);

      console.log(`[API Webhook] Created new incoming WhatsApp order:`, newOrder);

      // Auto-log the successful order creation
      appendApiLog({
        id: `srv-log-${Date.now()}-${Math.random()}`,
        timestamp: new Date().toLocaleTimeString(),
        orderId: newId,
        product: newOrder.product,
        status: `SUCCESS_201 (${newOrder.customerName})`,
        payload: JSON.stringify(req.body, null, 2),
        url: "/api/orders (N8N INCOMING)",
        httpStatus: 201,
        latencyMs: 12
      });

      res.status(201).json({
        success: true,
        message: "Order received successfully",
        order: newOrder
      });
    } catch (err) {
      console.error("[API Webhook] Critical exception handling order webhook:", err);
      res.status(500).json({
        success: false,
        message: "Server error"
      });
    }
  });

  // 4. Update order status dynamically in DB
  app.put(["/api/orders/:id", "/api/orders/:id/"], (req, res) => {
    const { id } = req.params;
    const { status, stock_deducted } = req.body;

    if (!status && stock_deducted === undefined) {
      return res.status(400).json({ success: false, error: "Status or stock_deducted field is required in payload." });
    }

    const currentOrders = getOrders();
    const orderIndex = currentOrders.findIndex((o: any) => o.id === id);

    if (orderIndex === -1) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }

    if (status) {
      currentOrders[orderIndex].status = status;
    }
    if (stock_deducted !== undefined) {
      currentOrders[orderIndex].stock_deducted = stock_deducted;
    }
    saveOrders(currentOrders);

    res.json({
      success: true,
      message: "Order status/stock updated successfully",
      order: currentOrders[orderIndex]
    });
  });

  // 5. GET all developer / webhook console api logs
  app.get(["/api/logs", "/api/logs/"], (req, res) => {
    const logs = getApiLogs();
    res.json(logs);
  });

  // 6. POST new developer api log (Sent from client on outgoing webhooks)
  app.post(["/api/logs", "/api/logs/"], (req, res) => {
    const logItem = req.body;
    if (logItem && typeof logItem === "object") {
      // Ensure it has an id and timestamp
      const completeLog = {
        id: logItem.id || `srv-client-log-${Date.now()}-${Math.random()}`,
        timestamp: logItem.timestamp || new Date().toLocaleTimeString(),
        orderId: logItem.orderId || "N/A",
        product: logItem.product || "N/A",
        status: logItem.status || "ACTION",
        payload: logItem.payload || JSON.stringify(logItem, null, 2),
        url: logItem.url || "/api/logs",
        httpStatus: Number(logItem.httpStatus) || 200,
        latencyMs: Number(logItem.latencyMs) || 10
      };
      appendApiLog(completeLog);
      res.status(201).json({ success: true, log: completeLog });
    } else {
      res.status(400).json({ success: false, error: "Invalid log body requested" });
    }
  });

  // 7. Clear all developer / webhook logs
  app.post(["/api/logs/clear", "/api/logs/clear/"], (req, res) => {
    saveApiLogs([]);
    res.json({ success: true, message: "Developer Event console wiped successfully" });
  });

  // 8. Proxy outbound requests to bypass browser CORS constraints and serverless timeouts
  app.post("/api/proxy", async (req, res) => {
    try {
      const { url, payload, method } = req.body;
      
      // Hardcoded explicit webhook URL to guarantee no invalid URL occurs on server-side
      let targetUrl = url;
      if (!targetUrl || targetUrl === "undefined" || targetUrl === "null" || typeof targetUrl !== "string" || !targetUrl.startsWith("http")) {
        targetUrl = "https://zonline49.app.n8n.cloud/webhook/datam";
      }

      const activeMethod = (method || "POST").toUpperCase();
      console.log("================== WEBHOOK PROXY SENDING START ==================");
      console.log(`[Proxy Target URL]: ${targetUrl}`);
      console.log(`[Proxy Method]: ${activeMethod}`);
      console.log(`[Proxy Sent Payload]:`, JSON.stringify(payload, null, 2));
      console.log("=================================================================");

      let finalUrl = targetUrl;
      const requestOptions: any = {
        method: activeMethod,
        headers: {}
      };

      if (activeMethod === "GET") {
        if (payload && typeof payload === "object") {
          try {
            const parsedUrl = new URL(targetUrl);
            Object.keys(payload).forEach(key => {
              const val = payload[key];
              parsedUrl.searchParams.append(
                key, 
                typeof val === "object" ? JSON.stringify(val) : String(val)
              );
            });
            finalUrl = parsedUrl.toString();
          } catch (urlErr) {
            console.error("[Proxy targetUrl parse error fallback to hardcoded URL]:", urlErr);
            finalUrl = "https://zonline49.app.n8n.cloud/webhook/datam";
          }
        }
      } else {
        requestOptions.headers["Content-Type"] = "application/json";
        requestOptions.body = typeof payload === "string" ? payload : JSON.stringify(payload);
      }

      const response = await fetch(finalUrl, requestOptions);
      const responseText = await response.text();
      let responseData;
      try {
        responseData = JSON.parse(responseText);
      } catch (e) {
        responseData = responseText;
      }

      console.log("================== WEBHOOK PROXY RESPONSE RECEIVED ==============");
      console.log(`[Proxy Response Code]: ${response.status} ${response.statusText}`);
      console.log(`[Proxy Response Body]:`, typeof responseData === 'object' ? JSON.stringify(responseData, null, 2) : responseData);
      console.log("=================================================================");

      res.status(response.status).json({
        success: response.ok,
        status: response.status,
        statusText: response.statusText,
        data: responseData
      });
    } catch (err: any) {
      console.error("================== WEBHOOK PROXY EXECUTION ERROR ================");
      console.error(`[Proxy Exception Outbound URL]: ${req.body?.url}`);
      console.error(`[Proxy Exception Message]:`, err);
      console.error("=================================================================");
      res.status(500).json({
        success: false,
        error: "Proxy connection failure",
        message: err.message
      });
    }
  });
}

// Execute setupCoreApp immediately on module load so that all routes are registered synchronously
setupCoreApp();

async function startServer() {
  // Under Netlify serverless, we do not mount Vite middleware or serve static files via Express
  if (process.env.NETLIFY || process.env.NETLIFY_LOCAL) {
    console.log("[Netlify Functions Mode] Serverless environment identified. Skipping local static server listening.");
    return;
  }

  // Vite middleware for rendering and serving compilation assets in development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server successfully started. Listening on http://localhost:${PORT}`);
  });
}

// Only start the local server listener when running directly (i.e. not being called inside serverless function builds)
if (!process.env.NETLIFY && !process.env.NETLIFY_LOCAL) {
  startServer();
}
