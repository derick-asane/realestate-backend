// src/controllers/reportController.js

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// ─── Create Report (USER) ─────────────────────────────────────────────────────

const createReport = async (req, res) => {
  try {
    const { propertyId, reason, description } = req.body;

    if (!propertyId || !reason) {
      return res.status(400).json({
        status: false,
        message: "propertyId and reason are required",
      });
    }

    if (reason.trim().length < 10) {
      return res.status(400).json({
        status: false,
        message: "Reason must be at least 10 characters",
      });
    }

    // Check property exists
    const property = await prisma.property.findUnique({
      where: { id: parseInt(propertyId) },
    });

    if (!property) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    // Prevent owner from reporting their own property
    if (property.ownerId === req.user.id) {
      return res.status(400).json({
        status: false,
        message: "You cannot report your own property",
      });
    }

    // Prevent duplicate pending reports from same user on same property
    const existing = await prisma.report.findFirst({
      where: {
        userId: req.user.id,
        propertyId: parseInt(propertyId),
        status: { in: ["PENDING", "UNDER_REVIEW"] },
      },
    });

    if (existing) {
      return res.status(409).json({
        status: false,
        message: "You already have a pending report for this property",
      });
    }

    const report = await prisma.report.create({
      data: {
        reason: reason.trim(),
        description: description?.trim() || null,
        status: "PENDING",
        userId: req.user.id,
        propertyId: parseInt(propertyId),
      },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            location: true,
          },
        },
        reporter: {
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
      message: "Report submitted successfully. Our team will review it shortly",
      data: report,
    });
  } catch (error) {
    console.error("CreateReport error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get My Reports (USER) ────────────────────────────────────────────────────

const getMyReports = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = { userId: req.user.id };
    if (status) where.status = status;

    const [reports, total] = await Promise.all([
      prisma.report.findMany({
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
              images: { take: 1 },
            },
          },
        },
      }),
      prisma.report.count({ where }),
    ]);

    return res.status(200).json({
      status: true,
      message: "Your reports fetched successfully",
      data: reports,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetMyReports error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get All Reports (ADMIN) ──────────────────────────────────────────────────

const getAllReports = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (status) where.status = status;

    const [reports, total] = await Promise.all([
      prisma.report.findMany({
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
              owner: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
          reporter: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      prisma.report.count({ where }),
    ]);

    // Summary counts by status
    const summary = await prisma.report.groupBy({
      by: ["status"],
      _count: { id: true },
    });

    return res.status(200).json({
      status: true,
      message: "All reports fetched successfully",
      data: reports,
      summary,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetAllReports error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Single Report (ADMIN) ────────────────────────────────────────────────

const getReportById = async (req, res) => {
  try {
    const { id } = req.params;

    const report = await prisma.report.findUnique({
      where: { id: parseInt(id) },
      include: {
        property: {
          include: {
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
        reporter: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    if (!report) {
      return res.status(404).json({
        status: false,
        message: "Report not found",
      });
    }

    return res.status(200).json({
      status: true,
      message: "Report fetched successfully",
      data: report,
    });
  } catch (error) {
    console.error("GetReportById error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Update Report Status (ADMIN) ─────────────────────────────────────────────

const updateReportStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;

    const allowedStatuses = ["UNDER_REVIEW", "RESOLVED", "REJECTED"];

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        status: false,
        message: `Invalid status. Must be one of: ${allowedStatuses.join(", ")}`,
      });
    }

    const report = await prisma.report.findUnique({
      where: { id: parseInt(id) },
    });

    if (!report) {
      return res.status(404).json({
        status: false,
        message: "Report not found",
      });
    }

    if (report.status === "RESOLVED" || report.status === "REJECTED") {
      return res.status(400).json({
        status: false,
        message: `Cannot update a ${report.status.toLowerCase()} report`,
      });
    }

    const updated = await prisma.report.update({
      where: { id: parseInt(id) },
      data: {
        status,
        adminNotes: adminNotes?.trim() || null,
        resolvedAt:
          status === "RESOLVED" || status === "REJECTED"
            ? new Date()
            : null,
      },
      include: {
        property: {
          select: {
            id: true,
            title: true,
          },
        },
        reporter: {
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
      message: `Report ${status.toLowerCase()} successfully`,
      data: updated,
    });
  } catch (error) {
    console.error("UpdateReportStatus error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Delete Report (ADMIN) ────────────────────────────────────────────────────

const deleteReport = async (req, res) => {
  try {
    const { id } = req.params;

    const report = await prisma.report.findUnique({
      where: { id: parseInt(id) },
    });

    if (!report) {
      return res.status(404).json({
        status: false,
        message: "Report not found",
      });
    }

    await prisma.report.delete({ where: { id: parseInt(id) } });

    return res.status(200).json({
      status: true,
      message: "Report deleted successfully",
    });
  } catch (error) {
    console.error("DeleteReport error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  createReport,
  getMyReports,
  getAllReports,
  getReportById,
  updateReportStatus,
  deleteReport,
};