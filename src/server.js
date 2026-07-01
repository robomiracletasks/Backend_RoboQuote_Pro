import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import { config } from "./config/env.js";
import { corsOptions } from "./config/cors.js";
import errorHandler from "./middleware/errorMiddleware.js";
import { logger } from "./utils/logger.js";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";
import rateLimit from "express-rate-limit";

// Routes
import statusRoutes from "./routes/statusRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import quotationRoutes from "./routes/quotationRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import companyRoutes from "./routes/companyRoutes.js";
import galleryRoutes from "./routes/galleryRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import imageProxyRoutes from "./routes/imageProxyRoutes.js";

const app = express();

// Connect Database
connectDB();

// Middleware
app.use(cors(corsOptions));
app.use(helmet({ crossOriginResourcePolicy: false })); // Set false to allow serving uploaded files
app.use(mongoSanitize()); // Prevent NoSQL Injection

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { message: "Too many requests, please try again later." }
});
app.use("/api", limiter);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Serve uploaded files
app.use("/uploads", express.static("uploads"));

// Status and Health Routes (must be loaded first)
app.use(statusRoutes);

// Protected API Routes
app.use("/api/auth", authRoutes);
app.use("/api/quotations", quotationRoutes);
app.use("/api/products", productRoutes);
app.use("/api/gallery", galleryRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/proxy", imageProxyRoutes);
app.use("/api", companyRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Error handling middleware
app.use(errorHandler);

const PORT = config.port;

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT} in ${config.nodeEnv} mode`);
});
