import Quotation from "../models/Quotation.js";
import Product from "../models/Product.js";
import Company from "../models/Company.js";
import BankDetails from "../models/BankDetails.js";
import Terms from "../models/Terms.js";
import TeamMember from "../models/TeamMember.js";
import fs from "fs";
import path from "path";
import puppeteer from "puppeteer";
import { generateHTMLTemplate } from "../utils/pdfTemplate.js";
import { config } from "../config/env.js";
import { googleDriveService } from "../services/googleDriveService.js";




const generateQuotationNumber = async () => {
  const year = new Date().getFullYear();
  const prefix = config.defaults.quotation.prefix;

  const lastQuotation = await Quotation.findOne().sort({ createdAt: -1 });
  
  let nextNumber = 1;
  if (lastQuotation && lastQuotation.quotationNo) {
    const parts = lastQuotation.quotationNo.split("-");
    const lastNumStr = parts[parts.length - 1];
    const lastNum = parseInt(lastNumStr, 10);
    if (!isNaN(lastNum)) {
      nextNumber = lastNum + 1;
    }
  }

  return `${prefix}-${year}-${String(nextNumber).padStart(3, "0")}`;
};

export const createQuotation = async (req, res, next) => {
  try {
    const quotationNo = await generateQuotationNumber();

    const defaultPageOrder = [
      { id: "cover", type: "standard", label: "Cover Page" },
      { id: "about", type: "standard", label: "About Us & How It Works" },
      {
        id: "vision",
        type: "standard",
        label: "Vision, Mission & Why Choose Us",
      },
      { id: "pricing", type: "standard", label: "Pricing & Bank Details" },
      { id: "terms", type: "standard", label: "Terms & Conditions" },
      { id: "team", type: "standard", label: "Core Team" },
      { id: "contact", type: "standard", label: "Clients & Contact" },
    ];

    const quotationData = {
      ...req.body,
      quotationNo,
      createdBy: req.userId,
      pageOrder: req.body.pageOrder || defaultPageOrder,
    };

    if (req.body.customPages) {
      const company = await Company.findOne();
      if (company) {
        // Only add custom pages that don't already exist
        const existingIds = new Set((company.customPages || []).map(p => p.id));
        const newPages = req.body.customPages.filter(p => !existingIds.has(p.id));
        if (newPages.length > 0) {
          company.customPages = [...(company.customPages || []), ...newPages];
          await company.save();
        }
      }
    }

    const quotation = await Quotation.create(quotationData);
    res.status(201).json(quotation);
  } catch (error) {
    next(error);
  }
};

export const getAllQuotations = async (req, res, next) => {
  try {
    const quotations = await Quotation.find()
      .sort({ createdAt: -1 })
      .populate("createdBy", "name email")
      .populate("product.productId");

    res.status(200).json(quotations);
  } catch (error) {
    next(error);
  }
};

const getQuery = (id) => {
  return id.match(/^[0-9a-fA-F]{24}$/) ? { _id: id } : { quotationNo: id };
};

export const getQuotationById = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOne(getQuery(req.params.id))
      .populate("createdBy", "name email")
      .populate("product.productId");

    if (!quotation) {
      return res.status(404).json({ message: "Quotation not found" });
    }

    const company = await Company.findOne();
    const quotationObj = quotation.toObject();
    quotationObj.customPages = company ? company.customPages || [] : [];

    res.status(200).json(quotationObj);
  } catch (error) {
    next(error);
  }
};

export const updateQuotation = async (req, res, next) => {
  try {
    let quotation = await Quotation.findOne(getQuery(req.params.id));

    if (!quotation) {
      return res.status(404).json({ message: "Quotation not found" });
    }

    if (req.body.customPages) {
      const company = await Company.findOne();
      if (company) {
        company.customPages = req.body.customPages;
        await company.save();
      }
    }

    if (quotation.pdfDriveFileId) {
      await googleDriveService.deleteImage(quotation.pdfDriveFileId);
    }

    quotation = await Quotation.findOneAndUpdate(
      getQuery(req.params.id),
      {
        ...req.body,
        pdfUrl: null,
        pdfDriveFileId: null
      },
      {
        new: true,
        runValidators: true,
      },
    );

    const quotationObj = quotation.toObject();
    const company = await Company.findOne();
    quotationObj.customPages = company ? company.customPages || [] : [];

    res.status(200).json(quotationObj);
  } catch (error) {
    next(error);
  }
};

export const getPincode = async (req, res, next) => {
  try {
    const { pincode } = req.params;
    const url = `https://api.postalpincode.in/pincode/${pincode}`;
    const response = await fetch(url);
    if (!response.ok) {
      return res.status(response.status).json({ message: "Error fetching pincode from external API" });
    }
    const data = await response.json();
    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({ message: "Error fetching pincode", error: error.message });
  }
};

export const deleteQuotation = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOneAndDelete(getQuery(req.params.id));

    if (!quotation) {
      return res.status(404).json({ message: "Quotation not found" });
    }

    res.status(200).json({ message: "Quotation deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const downloadPdf = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOne(getQuery(req.params.id));

    if (!quotation || !quotation.pdfUrl) {
      return res.status(404).json({ message: "PDF not found" });
    }

    if (quotation.pdfUrl && (quotation.pdfUrl.startsWith("http") || quotation.pdfUrl.startsWith("/"))) {
      return res.redirect(quotation.pdfUrl);
    }

    const relativePath = quotation.pdfUrl;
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

export const uploadCustomPage = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOne(getQuery(req.params.id));
    if (!quotation) {
      return res.status(404).json({ message: "Quotation not found" });
    }

    let imageUrl;
    let driveFileId = null;
    if (req.file) {
      const uploadResult = await googleDriveService.uploadImage(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname
      );
      imageUrl = uploadResult.imageUrl;
      driveFileId = uploadResult.fileId;
    } else if (req.body.imageUrl) {
      imageUrl = req.body.imageUrl;
    } else {
      return res.status(400).json({ message: "No image uploaded or provided" });
    }

    const pageId = `custom_${Date.now()}`;

    let company = await Company.findOne();
    if (!company) {
      company = new Company();
    }

    if (!company.customPages) {
      company.customPages = [];
    }

    company.customPages.push({
      id: pageId,
      imageUrl,
      driveFileId,
      label: req.body.label || "Custom Page",
    });

    await company.save();

    const quotationObj = quotation.toObject();
    quotationObj.customPages = company.customPages;

    res.status(200).json(quotationObj);
  } catch (error) {
    console.error("Upload Error:", error);
    res.status(500).json({
      message: "Internal Server Error",
      error: error.message,
      stack: error.stack,
    });
  }
};

export const updatePageOrder = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOne(getQuery(req.params.id));
    if (!quotation) {
      return res.status(404).json({ message: "Quotation not found" });
    }

    quotation.pageOrder = req.body.pageOrder;
    await quotation.save();

    const quotationObj = quotation.toObject();
    const company = await Company.findOne();
    quotationObj.customPages = company ? company.customPages || [] : [];

    res.status(200).json(quotationObj);
  } catch (error) {
    next(error);
  }
};

export const generatePdf = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOne(getQuery(req.params.id));

    if (!quotation) {
      return res.status(404).json({ message: "Quotation not found" });
    }

    if (quotation.pdfUrl) {
      return res.status(200).json({
        message: "PDF generated successfully",
        pdfUrl: quotation.pdfUrl
      });
    }

    if (quotation.product && quotation.product.productId) {
      const productDoc = await Product.findById(quotation.product.productId);
      if (productDoc && productDoc.productImage) {
        quotation.product.productImage = productDoc.productImage;
      }
    }

    const company = (await Company.findOne()) || config.defaults.company;

    const getBase64Image = async (imagePath) => {
      if (!imagePath) return null;
      let p = imagePath;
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
          p.startsWith("/") ? p.slice(1) : p,
        );
        if (fs.existsSync(fullPath)) {
          const ext = path.extname(fullPath).slice(1) || "png";
          const base64 = fs.readFileSync(fullPath).toString("base64");
          return `data:image/${ext};base64,${base64}`;
        }
      } catch (e) {}
      return p;
    };

    if (company.logo) company.logo = await getBase64Image(company.logo);
    if (quotation.product && quotation.product.productImage) {
      quotation.product.productImage = await getBase64Image(
        quotation.product.productImage,
      );
    }
    const bankDetails = (await BankDetails.findOne()) || {};
    const terms = (await Terms.findOne()) || { points: [] };
    const team = await TeamMember.find().sort({ order: 1 });

    const processedTeam = await Promise.all(team.map(async (member) => {
      const m = member.toObject();
      if (m.photo) m.photoUrl = await getBase64Image(m.photo);
      return m;
    }));

    const globalCustomPages = company.customPages || [];

    // Convert quotation to plain object to mutate customPages
    const quotationObj = quotation.toObject();

    if (globalCustomPages.length > 0) {
      quotationObj.customPages = await Promise.all(globalCustomPages.map(async (cp) => {
        const cpObj =
          typeof cp.toObject === "function" ? cp.toObject() : { ...cp };
        if (cpObj.imageUrl) {
          cpObj.imageUrl = await getBase64Image(cpObj.imageUrl);
        }
        return cpObj;
      }));
    } else {
      quotationObj.customPages = [];
    }

    const fileName = `${quotation.quotationNo}.pdf`;

      const bgBase64 = await getBase64Image("src/assets/bg.webp");
      const clientImagesBase64 = [];
      for (let i = 1; i <= 16; i++) {
        clientImagesBase64.push(await getBase64Image(`src/assets/clients/c${i}.webp`));
      }
      const signatureBase64 = getBase64Image("../frontend/public/sign.png");

      const htmlContent = generateHTMLTemplate(
        quotationObj,
        company,
        bankDetails,
        terms,
        processedTeam,
        {
          bgBase64,
          clientImagesBase64,
          signatureBase64,
        },
      );

    // Generate PDF using Puppeteer
    const browser = await puppeteer.launch({
      headless: "new",
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        ...(process.platform !== "win32" ? ["--no-zygote", "--single-process"] : []),
      ],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(htmlContent, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: {
          top: "0px",
          right: "0px",
          bottom: "0px",
          left: "0px",
        },
      });
      await page.close();

      if (quotation.pdfDriveFileId) {
        await googleDriveService.deleteImage(quotation.pdfDriveFileId);
      }

      const uploadResult = await googleDriveService.uploadImage(
        pdfBuffer,
        "application/pdf",
        fileName
      );

      quotation.pdfUrl = uploadResult.imageUrl;
      quotation.pdfDriveFileId = uploadResult.fileId;
      await quotation.save();

    } finally {
      if (browser) {
        await browser.close();
      }
    }

    res.status(200).json({
      message: "PDF generated successfully",
      pdfUrl: quotation.pdfUrl,
      htmlContent: htmlContent
    });

  } catch (error) {
    console.error("Error generating HTML for PDF:", error);
    next(error);
  }
};

export const getPreviewHtml = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOne(getQuery(req.params.id));

    if (!quotation) {
      return res.status(404).json({ message: "Quotation not found" });
    }

    if (quotation.product && quotation.product.productId) {
      const productDoc = await Product.findById(quotation.product.productId);
      if (productDoc && productDoc.productImage) {
        quotation.product.productImage = productDoc.productImage;
      }
    }

    const company = (await Company.findOne()) || config.defaults.company;

    const getBase64Image = async (imagePath) => {
      if (!imagePath) return null;
      let p = imagePath;
      const backendBase = config.backendUrl.endsWith("/") ? config.backendUrl : config.backendUrl + "/";
      const frontendBase = config.frontendUrl.endsWith("/") ? config.frontendUrl : config.frontendUrl + "/";

      if (p.startsWith(backendBase)) p = p.replace(backendBase, "/");
      if (p.startsWith(frontendBase)) p = p.replace(frontendBase, "/");
      
      // For preview HTML: Do NOT fetch remote images over HTTP.
      // Simply return the relative proxy path (prepended with the backend host so the iframe can resolve it) or full HTTP URL.
      if (p.startsWith("/api/proxy/image/")) {
        const host = req.protocol + "://" + req.get("host");
        return host + p;
      }
      if (p.startsWith("http")) {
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

    if (company.logo) company.logo = await getBase64Image(company.logo);
    if (quotation.product && quotation.product.productImage) {
      quotation.product.productImage = await getBase64Image(
        quotation.product.productImage,
      );
    }
    const bankDetails = (await BankDetails.findOne()) || {};
    const terms = (await Terms.findOne()) || { points: [] };
    const team = await TeamMember.find().sort({ order: 1 });

    const processedTeam = await Promise.all(team.map(async (member) => {
      const m = member.toObject();
      if (m.photo) m.photoUrl = await getBase64Image(m.photo);
      return m;
    }));

    const globalCustomPages = company.customPages || [];
    const quotationObj = quotation.toObject();

    if (globalCustomPages.length > 0) {
      quotationObj.customPages = await Promise.all(globalCustomPages.map(async (cp) => {
        const cpObj =
          typeof cp.toObject === "function" ? cp.toObject() : { ...cp };
        if (cpObj.imageUrl) {
          cpObj.imageUrl = await getBase64Image(cpObj.imageUrl);
        }
        return cpObj;
      }));
    } else {
      quotationObj.customPages = [];
    }

      const bgBase64 = await getBase64Image("src/assets/bg.webp");
      const clientImagesBase64 = [];
      for (let i = 1; i <= 16; i++) {
        clientImagesBase64.push(await getBase64Image(`src/assets/clients/c${i}.webp`));
      }
      // For preview: use full URL so the browser can load it directly (base64 is too large for srcDoc)
      const signatureBase64 = `${config.frontendUrl || "http://localhost:5173"}/sign.png`;

      const htmlContent = generateHTMLTemplate(
        quotationObj,
        company,
        bankDetails,
        terms,
        processedTeam,
        {
          bgBase64,
          clientImagesBase64,
          signatureBase64,
        },
      );

    res.status(200).json({ htmlContent });
  } catch (error) {
    console.error("Error generating preview HTML:", error);
    next(error);
  }
};

