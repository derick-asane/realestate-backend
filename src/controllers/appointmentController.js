// src/controllers/appointmentController.js

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// ─── Book Appointment (USER) ──────────────────────────────────────────────────

const bookAppointment = async (req, res) => {
  try {
    const { propertyId, date, time, notes } = req.body;

    if (!propertyId || !date || !time) {
      return res.status(400).json({
        status: false,
        message: "propertyId, date and time are required",
      });
    }

    // Validate date is not in the past
    const appointmentDate = new Date(date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (appointmentDate < today) {
      return res.status(400).json({
        status: false,
        message: "Appointment date cannot be in the past",
      });
    }

    // Check property exists and is available
    const property = await prisma.property.findUnique({
      where: { id: parseInt(propertyId) },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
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

    if (property.status !== "AVAILABLE") {
      return res.status(400).json({
        status: false,
        message: "This property is not available for appointments",
      });
    }

    // Prevent owner from booking their own property
    if (property.ownerId === req.user.id) {
      return res.status(400).json({
        status: false,
        message: "You cannot book an appointment for your own property",
      });
    }

    // Prevent duplicate appointment on same date + time
    const duplicate = await prisma.appointment.findFirst({
      where: {
        propertyId: parseInt(propertyId),
        date: appointmentDate,
        time,
        status: { in: ["PENDING", "CONFIRMED"] },
      },
    });

    if (duplicate) {
      return res.status(409).json({
        status: false,
        message: "This time slot is already booked. Please choose another",
      });
    }

    const appointment = await prisma.appointment.create({
      data: {
        date: appointmentDate,
        time,
        notes: notes?.trim() || null,
        userId: req.user.id,
        propertyId: parseInt(propertyId),
        status: "PENDING",
      },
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
                phone: true,
              },
            },
          },
        },
        client: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    return res.status(201).json({
      status: true,
      message: "Appointment booked successfully",
      data: appointment,
    });
  } catch (error) {
    console.error("BookAppointment error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get My Appointments (USER — their bookings) ──────────────────────────────

const getMyAppointments = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = { userId: req.user.id };
    if (status) where.status = status;

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { date: "asc" },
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
                  profilePicture: true,
                },
              },
            },
          },
        },
      }),
      prisma.appointment.count({ where }),
    ]);

    return res.status(200).json({
      status: true,
      message: "Appointments fetched successfully",
      data: appointments,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetMyAppointments error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Property Appointments (OWNER) ───────────────────────────────────────

const getPropertyAppointments = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Verify ownership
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
        message: "You do not have permission to view these appointments",
      });
    }

    const where = { propertyId: parseInt(id) };
    if (status) where.status = status;

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { date: "asc" },
        include: {
          client: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              profilePicture: true,
            },
          },
        },
      }),
      prisma.appointment.count({ where }),
    ]);

    return res.status(200).json({
      status: true,
      message: "Property appointments fetched successfully",
      data: appointments,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetPropertyAppointments error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Update Appointment Status (OWNER confirms/cancels) ───────────────────────

const updateAppointmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = ["CONFIRMED", "CANCELLED", "COMPLETED"];

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        status: false,
        message: `Invalid status. Must be one of: ${allowedStatuses.join(", ")}`,
      });
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id: parseInt(id) },
      include: {
        property: { select: { ownerId: true } },
      },
    });

    if (!appointment) {
      return res.status(404).json({
        status: false,
        message: "Appointment not found",
      });
    }

    // Owner updates status — user can only cancel their own
    const isOwner = appointment.property.ownerId === req.user.id;
    const isClient = appointment.userId === req.user.id;
    const isAdmin = req.user.role === "ADMIN";

    if (!isOwner && !isAdmin) {
      // Client can only cancel their own pending appointment
      if (isClient && status === "CANCELLED") {
        // allowed — fall through
      } else {
        return res.status(403).json({
          status: false,
          message: "You do not have permission to update this appointment",
        });
      }
    }

    const updated = await prisma.appointment.update({
      where: { id: parseInt(id) },
      data: { status },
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
    });

    return res.status(200).json({
      status: true,
      message: `Appointment ${status.toLowerCase()} successfully`,
      data: updated,
    });
  } catch (error) {
    console.error("UpdateAppointmentStatus error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Cancel Appointment (USER cancels their own) ──────────────────────────────

const cancelAppointment = async (req, res) => {
  try {
    const { id } = req.params;

    const appointment = await prisma.appointment.findUnique({
      where: { id: parseInt(id) },
    });

    if (!appointment) {
      return res.status(404).json({
        status: false,
        message: "Appointment not found",
      });
    }

    if (appointment.userId !== req.user.id) {
      return res.status(403).json({
        status: false,
        message: "You can only cancel your own appointments",
      });
    }

    if (appointment.status === "COMPLETED") {
      return res.status(400).json({
        status: false,
        message: "Cannot cancel a completed appointment",
      });
    }

    if (appointment.status === "CANCELLED") {
      return res.status(400).json({
        status: false,
        message: "Appointment is already cancelled",
      });
    }

    const updated = await prisma.appointment.update({
      where: { id: parseInt(id) },
      data: { status: "CANCELLED" },
    });

    return res.status(200).json({
      status: true,
      message: "Appointment cancelled successfully",
      data: updated,
    });
  } catch (error) {
    console.error("CancelAppointment error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get All Appointments (ADMIN) ─────────────────────────────────────────────

const getAllAppointments = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (status) where.status = status;

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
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
        },
      }),
      prisma.appointment.count({ where }),
    ]);

    return res.status(200).json({
      status: true,
      message: "All appointments fetched successfully",
      data: appointments,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetAllAppointments error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  bookAppointment,
  getMyAppointments,
  getPropertyAppointments,
  updateAppointmentStatus,
  cancelAppointment,
  getAllAppointments,
};