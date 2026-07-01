import Invoice from "../models/Invoice.js";
import Company from "../models/Company.js";
import BankDetails from "../models/BankDetails.js";
import fs from "fs";
import path from "path";
import puppeteer from "puppeteer";
import { generateInvoiceHTMLTemplate } from "../utils/invoiceTemplate.js";
import { config } from "../config/env.js";
import { googleDriveService } from "../services/googleDriveService.js";

// ─── Persistent Browser (reused across requests, massive perf win) ───────────
let _browser = null;
let _browserLaunchingPromise = null;

async function getBrowser() {
  if (_browser && _browser.connected) return _browser;
  if (_browserLaunchingPromise) return _browserLaunchingPromise;

  _browserLaunchingPromise = puppeteer
    .launch({
      headless: "new",
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--disable-extensions",
        "--disable-background-networking",
        "--disable-default-apps",
        "--mute-audio",
        ...(process.platform !== "win32"
          ? ["--no-zygote", "--single-process"]
          : []),
      ],
    })
    .then((b) => {
      _browser = b;
      _browserLaunchingPromise = null;
      b.on("disconnected", () => {
        _browser = null;
      });
      return b;
    });

  return _browserLaunchingPromise;
}

// Pre-warm browser on startup
getBrowser().catch(() => {});

// ─── Helpers ──────────────────────────────────────────────────────────────────
const generateInvoiceNumber = async (templateType) => {
  const year = new Date().getFullYear();
  const prefix = templateType === "tax" ? "INV" : "QUO";

  const lastInvoice = await Invoice.findOne({
    invoiceNo: new RegExp(`^${prefix}-`),
  }).sort({ createdAt: -1 });

  let nextNumber = 1;
  if (lastInvoice && lastInvoice.invoiceNo) {
    const parts = lastInvoice.invoiceNo.split("-");
    const lastNum = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastNum)) nextNumber = lastNum + 1;
  }

  return `${prefix}-${year}-${String(nextNumber).padStart(3, "0")}`;
};

const getBase64Image = async (imagePath) => {
  if (!imagePath) return null;
  let p = imagePath;

  // Use env variables instead of hardcoded localhost URLs
  const backendBase = config.backendUrl.endsWith("/") ? config.backendUrl : config.backendUrl + "/";
  const frontendBase = config.frontendUrl.endsWith("/") ? config.frontendUrl : config.frontendUrl + "/";

  if (p.startsWith(backendBase)) p = p.replace(backendBase, "/");
  if (p.startsWith(frontendBase)) p = p.replace(frontendBase, "/");
  
  // If it's a proxy link, get the direct Google Drive download URL
  if (p.startsWith("/api/proxy/image/")) {
    const fileId = p.split("/").pop();
    p = `https://drive.google.com/uc?export=download&id=${fileId}`;
  }

  if (p.startsWith("http")) {
    try {
      const res = await fetch(p);
      if (res.ok) {
        const arrayBuffer = await res.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const contentType = res.headers.get("content-type") || "image/png";
        return `data:${contentType};base64,${buffer.toString("base64")}`;
      }
    } catch (e) {
      console.error("Failed to fetch remote image:", p, e.message);
    }
    return p;
  }

  try {
    const fullPath = path.join(
      process.cwd(),
      p.startsWith("/") ? p.slice(1) : p
    );
    if (fs.existsSync(fullPath)) {
      const ext = path.extname(fullPath).slice(1) || "png";
      const base64 = fs.readFileSync(fullPath).toString("base64");
      return `data:image/${ext};base64,${base64}`;
    }
  } catch (e) {}
  return p;
};

const getQuery = (id) =>
  id.match(/^[0-9a-fA-F]{24}$/) ? { _id: id } : { invoiceNo: id };

// ─── Controllers ─────────────────────────────────────────────────────────────
export const createInvoice = async (req, res, next) => {
  try {
    const invoiceNo =
      req.body.invoiceNo ||
      (await generateInvoiceNumber(req.body.templateType));

    const invoice = await Invoice.create({
      ...req.body,
      invoiceNo,
      createdBy: req.userId,
    });
    res.status(201).json(invoice);
  } catch (error) {
    next(error);
  }
};

export const getAllInvoices = async (req, res, next) => {
  try {
    const invoices = await Invoice.find()
      .sort({ createdAt: -1 })
      .populate("createdBy", "name email");
    res.status(200).json(invoices);
  } catch (error) {
    next(error);
  }
};

export const getInvoiceById = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne(getQuery(req.params.id)).populate(
      "createdBy",
      "name email"
    );
    if (!invoice)
      return res.status(404).json({ message: "Invoice not found" });
    res.status(200).json(invoice);
  } catch (error) {
    next(error);
  }
};

export const updateInvoice = async (req, res, next) => {
  try {
    const oldInvoice = await Invoice.findOne(getQuery(req.params.id));
    if (oldInvoice && oldInvoice.pdfDriveFileId) {
      await googleDriveService.deleteImage(oldInvoice.pdfDriveFileId);
    }

    const invoice = await Invoice.findOneAndUpdate(
      getQuery(req.params.id),
      { 
        ...req.body, 
        pdfUrl: null, 
        pdfDriveFileId: null, 
        updatedAt: Date.now() 
      },
      { new: true, runValidators: true }
    );
    if (!invoice)
      return res.status(404).json({ message: "Invoice not found" });
    res.status(200).json(invoice);
  } catch (error) {
    next(error);
  }
};

export const deleteInvoice = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne(getQuery(req.params.id));
    if (!invoice)
      return res.status(404).json({ message: "Invoice not found" });

    if (invoice.pdfDriveFileId) {
      await googleDriveService.deleteImage(invoice.pdfDriveFileId);
    }

    await Invoice.findOneAndDelete(getQuery(req.params.id));
    res.status(200).json({ message: "Invoice deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const downloadPdf = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne(getQuery(req.params.id));

    if (!invoice || !invoice.pdfUrl) {
      return res.status(404).json({ message: "PDF not found" });
    }

    if (invoice.pdfUrl && (invoice.pdfUrl.startsWith("http") || invoice.pdfUrl.startsWith("/"))) {
      return res.redirect(invoice.pdfUrl);
    }

    const relativePath = invoice.pdfUrl;
    const filePath = path.join(process.cwd(), relativePath);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "PDF file not found on server. Please generate it first.",
      });
    }

    res.download(filePath);
  } catch (error) {
    next(error);
  }
};

export const generatePdf = async (req, res, next) => {
  try {
    const invoice = await Invoice.findOne(getQuery(req.params.id));
    if (!invoice)
      return res.status(404).json({ message: "Invoice not found" });

    // Return cached PDF if already generated
    if (invoice.pdfUrl) {
      return res.status(200).json({
        message: "PDF generated successfully",
        pdfUrl: invoice.pdfUrl,
      });
    }

    const fileName = `${invoice.invoiceNo}.pdf`;

    // ── Load company + bank in parallel ──
    const [company, bankDetails] = await Promise.all([
      Company.findOne(),
      BankDetails.findOne(),
    ]);

    const companyData = company || config.defaults.company;
    const bankData = bankDetails || {};

    const companyObj = { ...companyData.toObject?.() ?? companyData };
    if (companyObj.logo) companyObj.logo = await getBase64Image(companyObj.logo);

    const signatureBase64 = await getBase64Image("../frontend/public/sign.png");

    const htmlContent = generateInvoiceHTMLTemplate(invoice, companyObj, bankData, {
      signatureBase64,
    });

    // ── Use persistent browser ──
    const browser = await getBrowser();
    const page = await browser.newPage();
    let pdfBuffer;
    try {
      await page.setContent(htmlContent, { waitUntil: "networkidle0" });
      pdfBuffer = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: { top: "0px", right: "0px", bottom: "0px", left: "0px" },
      });
    } finally {
      await page.close();
    }

    if (invoice.pdfDriveFileId) {
      await googleDriveService.deleteImage(invoice.pdfDriveFileId);
    }

    const uploadResult = await googleDriveService.uploadImage(
      pdfBuffer,
      "application/pdf",
      fileName
    );

    invoice.pdfUrl = uploadResult.imageUrl;
    invoice.pdfDriveFileId = uploadResult.fileId;
    await invoice.save();

    res.status(200).json({
      message: "PDF generated successfully",
      pdfUrl: invoice.pdfUrl,
    });
  } catch (error) {
    console.error("Error generating PDF:", error);
    next(error);
  }
};

export const getPreviewHtml = async (req, res, next) => {
  try {
    // ── Load invoice + company + bank in parallel ──
    const [invoice, company, bankDetails] = await Promise.all([
      Invoice.findOne(getQuery(req.params.id)),
      Company.findOne(),
      BankDetails.findOne(),
    ]);

    if (!invoice)
      return res.status(404).json({ message: "Invoice not found" });

    const companyData = company || config.defaults.company;
    const companyObj = { ...companyData.toObject?.() ?? companyData };

    if (companyObj.logo && !companyObj.logo.startsWith("http")) {
      companyObj.logo = `${config.frontendUrl || "http://localhost:5173"}${companyObj.logo}`;
    }

    const signatureBase64 = `${config.frontendUrl || "http://localhost:5173"}/sign.png`;

    const htmlContent = generateInvoiceHTMLTemplate(
      invoice,
      companyObj,
      bankDetails || {},
      { signatureBase64 }
    );

    res.status(200).json({ htmlContent });
  } catch (error) {
    console.error("Error generating preview HTML:", error);
    next(error);
  }
};
