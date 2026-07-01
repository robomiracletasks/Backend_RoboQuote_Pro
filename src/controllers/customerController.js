import Customer from "../models/Customer.js";
import Quotation from "../models/Quotation.js";
import Invoice from "../models/Invoice.js";

// Helper to replace empty strings with "NIL"
const nilDefault = (val) => {
  if (val === undefined || val === null || String(val).trim() === "") return "NIL";
  return String(val).trim();
};

// POST /api/customers
export const createCustomer = async (req, res) => {
  try {
    const {
      customerName, companyName, mobile, email,
      address, city, state, pincode,
      hasGst, gstNumber, notes, status,
    } = req.body;

    const customer = await Customer.create({
      customerName: nilDefault(customerName),
      companyName:  nilDefault(companyName),
      mobile:       nilDefault(mobile),
      email:        nilDefault(email),
      address:      nilDefault(address),
      city:         nilDefault(city),
      state:        nilDefault(state),
      pincode:      nilDefault(pincode),
      hasGst:       hasGst || false,
      gstNumber:    hasGst ? nilDefault(gstNumber) : "NIL",
      notes:        nilDefault(notes),
      status:       status || "Active",
    });

    res.status(201).json({ success: true, customer });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/customers
export const getAllCustomers = async (req, res) => {
  try {
    const { search, status, city, state, gst } = req.query;
    const filter = {};

    if (status && status !== "All") filter.status = status;
    if (city && city !== "All") filter.city = city;
    if (state && state !== "All") filter.state = state;
    if (gst === "gst") filter.hasGst = true;
    if (gst === "nil") filter.hasGst = false;

    if (search) {
      const re = new RegExp(search, "i");
      filter.$or = [
        { customerName: re }, { companyName: re }, { mobile: re },
        { email: re }, { city: re }, { state: re }, { gstNumber: re },
      ];
    }

    const customers = await Customer.find(filter).sort({ createdAt: -1 });

    // Attach computed stats for each customer
    const enriched = await Promise.all(
      customers.map(async (c) => {
        const cObj = c.toObject();
        const stats = await getCustomerStats(c._id);
        return { ...cObj, ...stats };
      })
    );

    res.json({ success: true, customers: enriched });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/customers/:id
export const getCustomerById = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });

    const stats = await getCustomerStats(customer._id);
    res.json({ success: true, customer: { ...customer.toObject(), ...stats } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/customers/:id
export const updateCustomer = async (req, res) => {
  try {
    const {
      customerName, companyName, mobile, email,
      address, city, state, pincode,
      hasGst, gstNumber, notes, status,
    } = req.body;

    const updateData = {
      customerName: nilDefault(customerName),
      companyName:  nilDefault(companyName),
      mobile:       nilDefault(mobile),
      email:        nilDefault(email),
      address:      nilDefault(address),
      city:         nilDefault(city),
      state:        nilDefault(state),
      pincode:      nilDefault(pincode),
      hasGst:       hasGst || false,
      gstNumber:    hasGst ? nilDefault(gstNumber) : "NIL",
      notes:        nilDefault(notes),
      status:       status || "Active",
    };

    const customer = await Customer.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );
    if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });

    res.json({ success: true, customer });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/customers/:id
export const deleteCustomer = async (req, res) => {
  try {
    const customer = await Customer.findByIdAndDelete(req.params.id);
    if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });

    res.json({ success: true, message: "Customer deleted successfully" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/customers/:id/history
export const getCustomerHistory = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });

    // Fetch quotations linked to this customer
    const quotations = await Quotation.find({ customerId: customer._id }).sort({ createdAt: -1 });
    // Fetch invoices linked to this customer
    const invoices = await Invoice.find({ customerId: customer._id }).sort({ createdAt: -1 });

    // Build a history array merging both
    const history = [];

    // Map invoices by quotation reference for joining
    const invoiceMap = {};
    invoices.forEach((inv) => {
      if (inv.quotationRef) invoiceMap[String(inv.quotationRef)] = inv;
    });

    for (const q of quotations) {
      const inv = invoiceMap[String(q._id)];
      const productName = q.product?.productName || "NIL";
      const totalAmount = q.product?.grandTotal || 0;
      const paidAmount = inv?.paidAmount || 0;
      const balanceAmount = totalAmount - paidAmount;
      const paymentStatus = inv
        ? balanceAmount <= 0 ? "Completed" : "Pending"
        : "Pending";

      history.push({
        date: formatDate(q.quotationDate || q.createdAt),
        productName,
        quotationNo: q.quotationNo,
        invoiceNo: inv?.invoiceNo || "NIL",
        type: q.quotationType === "Rent" ? "Rental" : "Sale",
        totalAmount,
        paidAmount,
        balanceAmount: Math.max(0, balanceAmount),
        status: paymentStatus,
      });
    }

    // Also add invoices not linked to any quotation
    for (const inv of invoices) {
      if (inv.quotationRef) continue; // already handled above
      const totalAmount = inv.totals?.grandTotal || 0;
      const paidAmount = inv.paidAmount || 0;
      const balanceAmount = totalAmount - paidAmount;

      history.push({
        date: formatDate(inv.invoiceDate || inv.createdAt),
        productName: inv.taxInvoiceDetails?.items?.[0]?.description || inv.rentalDetails?.productName || "NIL",
        quotationNo: "NIL",
        invoiceNo: inv.invoiceNo,
        type: inv.templateType === "rental" ? "Rental" : "Sale",
        totalAmount,
        paidAmount,
        balanceAmount: Math.max(0, balanceAmount),
        status: balanceAmount <= 0 ? "Completed" : "Pending",
      });
    }

    // Sort by date desc
    history.sort((a, b) => new Date(b.date) - new Date(a.date));

    const totalAmount = history.reduce((s, h) => s + h.totalAmount, 0);
    const totalPaid = history.reduce((s, h) => s + h.paidAmount, 0);
    const totalPending = history.reduce((s, h) => s + h.balanceAmount, 0);
    const lastPurchaseDate = history.length > 0 ? history[0].date : "NIL";

    res.json({
      success: true,
      customer,
      summary: {
        totalOrders: history.length,
        totalAmount,
        totalPaid,
        totalPending,
        lastPurchaseDate,
      },
      history,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Pincode lookup using India Post API
export const getPincodeInfo = async (req, res) => {
  try {
    const { pincode } = req.params;
    if (!/^\d{6}$/.test(pincode)) {
      return res.json({ success: false, message: "Invalid pincode" });
    }

    const response = await fetch(
      `https://api.postalpincode.in/pincode/${pincode}`
    );
    const data = await response.json();

    if (
      data &&
      data[0]?.Status === "Success" &&
      data[0]?.PostOffice?.length > 0
    ) {
      const postOffice = data[0].PostOffice[0];
      return res.json({
        success: true,
        pincode,
        city: postOffice.District || postOffice.Name,
        state: postOffice.State,
      });
    }

    res.json({ success: false, message: "Invalid pincode. Please enter city and state manually." });
  } catch (err) {
    res.json({ success: false, message: "Pincode lookup failed. Please enter city and state manually." });
  }
};

// Helper: compute aggregated stats for a customer
async function getCustomerStats(customerId) {
  const quotations = await Quotation.find({ customerId });
  const invoices = await Invoice.find({ customerId });

  const totalOrders = quotations.length + invoices.filter((i) => !i.quotationRef).length;
  const totalInvoiceAmount = invoices.reduce((s, i) => s + (i.totals?.grandTotal || 0), 0);
  const totalPaid = invoices.reduce((s, i) => s + (i.paidAmount || 0), 0);
  const totalPending = Math.max(0, totalInvoiceAmount - totalPaid);

  const allDates = [
    ...quotations.map((q) => q.quotationDate || q.createdAt),
    ...invoices.map((i) => i.invoiceDate || i.createdAt),
  ].filter(Boolean);

  const lastPurchaseDate =
    allDates.length > 0
      ? formatDate(new Date(Math.max(...allDates.map((d) => new Date(d)))))
      : "NIL";

  return { totalOrders, totalInvoiceAmount, totalPaid, totalPending, lastPurchaseDate };
}

function formatDate(date) {
  if (!date) return "NIL";
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}
