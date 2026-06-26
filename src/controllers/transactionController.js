// src/controllers/transactionController.js

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// ─── Create Transaction (USER) ────────────────────────────────────────────────

const createTransaction = async (req, res) => {
  try {
    const { propertyId, amount, paymentMethod, transactionType } = req.body;

    if (!propertyId || !amount || !paymentMethod || !transactionType) {
      return res.status(400).json({
        status: false,
        message: "propertyId, amount, paymentMethod and transactionType are required",
      });
    }

    const allowedTypes = ["RENT", "PURCHASE", "DEPOSIT", "MAINTENANCE_FEE"];
    if (!allowedTypes.includes(transactionType)) {
      return res.status(400).json({
        status: false,
        message: `Invalid transactionType. Must be one of: ${allowedTypes.join(", ")}`,
      });
    }

    if (parseFloat(amount) <= 0) {
      return res.status(400).json({
        status: false,
        message: "Amount must be greater than 0",
      });
    }

    // Check property exists
    const property = await prisma.property.findUnique({
      where: { id: parseInt(propertyId) },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!property) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    // Prevent owner from transacting on their own property
    if (property.ownerId === req.user.id) {
      return res.status(400).json({
        status: false,
        message: "You cannot create a transaction for your own property",
      });
    }

    const transaction = await prisma.transaction.create({
      data: {
        amount: parseFloat(amount),
        paymentMethod: paymentMethod.trim(),
        transactionType,
        status: "PENDING",
        propertyId: parseInt(propertyId),
        clientId: req.user.id,
      },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            location: true,
            price: true,
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        client: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return res.status(201).json({
      status: true,
      message: "Transaction created successfully",
      data: transaction,
    });
  } catch (error) {
    console.error("CreateTransaction error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get My Transactions (USER) ───────────────────────────────────────────────

const getMyTransactions = async (req, res) => {
  try {
    const { status, transactionType, page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = { clientId: req.user.id };
    if (status) where.status = status;
    if (transactionType) where.transactionType = transactionType;

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: "desc" },
        include: {
          property: {
            select: {
              id: true,
              title: true,
              location: true,
              price: true,
              images: { take: 1 },
              owner: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  phone: true,
                },
              },
            },
          },
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    return res.status(200).json({
      status: true,
      message: "Transactions fetched successfully",
      data: transactions,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetMyTransactions error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Property Transactions (OWNER) ───────────────────────────────────────

const getPropertyTransactions = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const property = await prisma.property.findUnique({
      where: { id: parseInt(id) },
    });

    if (!property) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    if (property.ownerId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "You do not have permission to view these transactions",
      });
    }

    const where = { propertyId: parseInt(id) };
    if (status) where.status = status;

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: "desc" },
        include: {
          client: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    // Calculate total revenue for this property
    const revenue = await prisma.transaction.aggregate({
      where: { propertyId: parseInt(id), status: "COMPLETED" },
      _sum: { amount: true },
    });

    return res.status(200).json({
      status: true,
      message: "Property transactions fetched successfully",
      data: transactions,
      meta: {
        totalRevenue: revenue._sum.amount || 0,
      },
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetPropertyTransactions error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Update Transaction Status (ADMIN only) ───────────────────────────────────

const updateTransactionStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = ["PENDING", "COMPLETED", "FAILED", "REFUNDED"];

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        status: false,
        message: `Invalid status. Must be one of: ${allowedStatuses.join(", ")}`,
      });
    }

    const transaction = await prisma.transaction.findUnique({
      where: { id: parseInt(id) },
    });

    if (!transaction) {
      return res.status(404).json({
        status: false,
        message: "Transaction not found",
      });
    }

    // Prevent updating already completed/failed transactions
    if (["COMPLETED", "FAILED"].includes(transaction.status)) {
      return res.status(400).json({
        status: false,
        message: `Cannot update a ${transaction.status.toLowerCase()} transaction`,
      });
    }

    const updated = await prisma.transaction.update({
      where: { id: parseInt(id) },
      data: { status },
      include: {
        property: {
          select: {
            id: true,
            title: true,
          },
        },
        client: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return res.status(200).json({
      status: true,
      message: `Transaction status updated to ${status}`,
      data: updated,
    });
  } catch (error) {
    console.error("UpdateTransactionStatus error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get All Transactions (ADMIN) ─────────────────────────────────────────────

const getAllTransactions = async (req, res) => {
  try {
    const {
      status,
      transactionType,
      page = 1,
      limit = 10,
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const where = {};
    if (status) where.status = status;
    if (transactionType) where.transactionType = transactionType;

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: "desc" },
        include: {
          property: {
            select: {
              id: true,
              title: true,
              location: true,
            },
          },
          client: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    // Platform-wide revenue summary
    const summary = await prisma.transaction.groupBy({
      by: ["transactionType"],
      where: { status: "COMPLETED" },
      _sum: { amount: true },
      _count: { id: true },
    });

    return res.status(200).json({
      status: true,
      message: "All transactions fetched successfully",
      data: transactions,
      summary,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetAllTransactions error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  createTransaction,
  getMyTransactions,
  getPropertyTransactions,
  updateTransactionStatus,
  getAllTransactions,
};