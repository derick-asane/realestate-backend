const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

// create an appointment

exports.createAppoitment = async (req, res) => {
  const { userId } = req.params;
  const { date, time, notes, status, propertyId } = req.body;

  try {
    const newAppointment = await prisma.appointment.create({
      data: {
        date,
        time,
        notes,
        status,
        propertyId,
        userId,
      },
    });

    if (!newAppointment) {
      return res.status(500).json({
        message: "Error: creating appointment ...",
      });
    }

    res.status(201).json({
      data: newAppointment,
      message: "Appointment created sucessfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error ${err.message}`,
    });
  }
};

//getAll appointments
exports.getAllAppointments = async (req, res) => {
  const { userId } = req.params;

  try {
    const appointments = await prisma.appointment.findMany({
      where: { userId: parseInt(userId) },
      include: { property: true }, // Include property details
    });

    if (!appointments || appointments.length === 0) {
      return res.status(404).json({
        message: "No appointments found for this user",
      });
    }

    res.status(200).json({
      data: appointments,
      message: "Appointments retrieved successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

//
//get appointment by id
exports.getAppointmentById = async (req, res) => {
  const { id } = req.params;
  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: parseInt(id) },
      include: { property: true }, // Include property details
    });

    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found",
      });
    }

    res.status(200).json({
      data: appointment,
      message: "Appointment fetched successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error ${err.message}`,
    });
  }
};

//get appointments for a particular property owner
exports.getPropertyOwnerAppointments = async (req, res) => {
  const { propertyId } = req.params;

  try {
    const appointments = await prisma.appointment.findMany({
      where: { propertyId: parseInt(propertyId) },
      include: { user: true }, // Include user details
    });

    if (!appointments || appointments.length === 0) {
      return res.status(404).json({
        message: "No appointments found for this property",
      });
    }

    res.status(200).json({
      data: appointments,
      message: "Appointments retrieved successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};
