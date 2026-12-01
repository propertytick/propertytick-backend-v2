const express = require('express');
const router = express.Router();
const upload = require('../middlewares/upload');
const cloudinary = require('cloudinary').v2;
const { protect } = require('../middlewares/auth');
const { adminOnly } = require('../middlewares/roleCheck');
const Advertisement = require('../models/Advertisement');
const User = require('../models/User');
const Project = require('../models/Project');
const Colonizer = require('../models/Colonizer');
const crypto = require('crypto');
const Superviser = require('../models/Superviser');
const { sendEmail } = require('../services/emailService');
const validate = require('../middlewares/validate');
const audit = require('../middlewares/auditLogger');




router.use(protect, adminOnly);
router.get('/colonizers/search', async (req, res) => {
 
  try {
    const { search } = req.query;
    
    let filter = { role: 'colonizer' };
    
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { 'location.city': { $regex: search, $options: 'i' } },
        { 'location.pincode': { $regex: search, $options: 'i' } },
      ];
    }

    const colonizers = await User.find(filter).select('fullName email phone location companyName shopName');
    res.json({ success: true, data: colonizers });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});



// 2. Kisi Colonizer ke saare Projects (Search ke saath)
router.get('/colonizers/:userId/projects', async (req, res) => {
  try {
    const { userId } = req.params;
    const { search } = req.query;

    const colonizer = await Colonizer.findOne({ user: userId });
    if (!colonizer) {
      return res.status(404).json({ success: false, message: 'Colonizer not found' });
    }

    let filter = { colonizer: colonizer._id };

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { 'location.city': { $regex: search, $options: 'i' } },
        { 'location.pincode': { $regex: search, $options: 'i' } },
      ];
    }

    const projects = await Project.find(filter).select('title location city pincode');
    res.json({ success: true, data: projects });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});


const {
  getDashboard,
  listUsers,
  getUserById,
  blockUser,
  updateKyc,
  togglePromotion,
  getFees,
  updateFees,
  listColonizers,
  toggleColonizerPromotion,
  listAuditLogs,
  recalculateAllRanks,
  deleteUser,
  listSupervisers,
  updateSuperviserStatus,
  deleteSuperviser,
  getAllAdvertisements,
} = require('../controllers/adminController');

const {
  listUsersQuerySchema,
  updateFeesSchema,
  kycActionSchema,
  blockUserSchema,
  promoteUserSchema,
} = require('../validators/adminValidator');


// ---- Supervisers (Partners) ----
router.get('/supervisers', audit('admin_list_supervisers', 'Superviser'), listSupervisers);
router.patch('/supervisers/:id/status', audit('admin_update_superviser_status', 'Superviser'), updateSuperviserStatus);
router.delete('/supervisers/:id', audit('admin_delete_superviser', 'Superviser'), deleteSuperviser);

// Secure KYC Link Route (Ab ye protected hai)
router.post('/superviser/send-kyc-link/:id', audit('admin_send_kyc_link', 'Superviser'), async (req, res) => {
  try {
    const superviser = await Superviser.findById(req.params.id);
    if (!superviser) return res.status(404).json({ message: "Superviser not found" });
    
    const token = crypto.randomBytes(32).toString('hex');
    superviser.kycToken = token;
    superviser.kycTokenExpiry = Date.now() + 5 * 24 * 60 * 60 * 1000; // 5 Days
    superviser.status = 'KYC_Sent';
    await superviser.save();
    
    const kycLink = `https://www.propertytick.com/superviser-kyc?token=${token}`;
    await sendEmail(
      superviser.email,
      "Complete your Superviser KYC - PropertyTick",
      `<h1>Hello ${superviser.name}</h1>
       <p>Aapko Superviser appoint kiya gaya hai. Kripya apna KYC complete karein.</p>
       <p><a href="${kycLink}" style="padding:10px 20px; background:#2563eb; color:white; text-decoration:none; border-radius:5px;">Complete KYC</a></p>
       <p>Yeh link 5 din tak valid hai.</p>`
    );
    
    res.status(200).json({ message: "KYC link sent successfully to " + superviser.email });
  } catch (error) {
    res.status(500).json({ message: "Error sending link", error: error.message });
  }
});




router.get('/advertisements', protect, adminOnly, async (req, res) => {
  const ads = await Advertisement.find()
    .populate('project colonizer property')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: ads });
});



router.patch('/advertisements/:id/publish', protect, adminOnly, async (req, res) => {
  try {
    const { ratePerDay, startDate, endDate, discountPercent } = req.body;
    
    const discount = Number(discountPercent) || 0;
    const days = Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) || 1;
    
    const discountAmountPerDay = (ratePerDay * discount) / 100;
    const finalRatePerDay = ratePerDay - discountAmountPerDay;
    const totalAmount = finalRatePerDay * days;

    const ad = await Advertisement.findByIdAndUpdate(
      req.params.id,
      { 
        ratePerDay, 
        startDate, 
        endDate, 
        totalAmount, 
        totalDays: days,
        discountText: discount > 0 ? `${discount}% OFF` : '',
        status: 'active', 
        isActive: true 
      },
      { new: true }
    );
    res.json({ success: true, data: ad });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ... (baaki code same rahega)

// Admin: Ad delete karna
router.delete('/advertisements/:id', protect, adminOnly, async (req, res) => {
  try {
    const ad = await Advertisement.findByIdAndDelete(req.params.id);
    if (!ad) {
      return res.status(404).json({ success: false, message: 'Ad not found' });
    }
    res.json({ success: true, message: 'Ad deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Admin: Ad edit karna (photo, dates, rate)
// Admin: Ad edit karna (photo, dates, rate, discount)
router.put('/advertisements/:id', protect, adminOnly, upload.single('image'), async (req, res) => {
  try {
    const { ratePerDay, startDate, endDate, discountPercent, adType } = req.body;
    
    const ad = await Advertisement.findById(req.params.id);
    if (!ad) return res.status(404).json({ success: false, message: 'Ad not found' });

    // Photo update
    if (req.file) {
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          { folder: 'ads' },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        ).end(req.file.buffer);
      });
      ad.image = result.secure_url;
    }

    // ✅ Naya Logic: Rate, Dates, Discount aur Total Calculate karo
    const rate = Number(ratePerDay) || ad.ratePerDay || 0;
    const discount = Number(discountPercent) || 0;
    const start = startDate ? new Date(startDate) : ad.startDate;
    const end = endDate ? new Date(endDate) : ad.endDate;
    
    const totalDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) || 1;
    const discountAmountPerDay = (rate * discount) / 100;
    const finalRatePerDay = rate - discountAmountPerDay;
    const totalAmount = finalRatePerDay * totalDays;

    // Update karo
    if (adType) ad.adType = adType;
    ad.ratePerDay = rate;
    ad.startDate = start;
    ad.endDate = end;
    ad.discountPercent = discount;
    ad.discountText = discount > 0 ? `${discount}% OFF` : '';
    ad.totalDays = totalDays;
    ad.totalAmount = totalAmount;

    await ad.save();
    res.json({ success: true, message: 'Ad updated!', data: ad });
  } catch (err) {
    console.error("Admin Edit Error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
});


router.post('/advertisements/generate-link', protect, adminOnly, async (req, res) => {
  const { projectId, colonizerId } = req.body;

  const token = crypto.randomBytes(32).toString('hex');

  const link = `https://propertytick.com/ad/submit?token=${token}&project=${projectId}&colonizer=${colonizerId}`;

  res.json({ success: true, link });
});

// ---- Dashboard ----
router.get('/dashboard', audit('admin_dashboard', 'Admin'), getDashboard);

// ---- Users ----
router.get('/users', validate(listUsersQuerySchema, 'query'), audit('admin_list_users', 'User'), listUsers);
router.get('/users/:id', audit('admin_get_user', 'User'), getUserById);
router.patch('/users/:id/block', validate(blockUserSchema), audit('admin_block_user', 'User'), blockUser);
router.patch('/users/:id/kyc', validate(kycActionSchema), audit('admin_kyc_update', 'User'), updateKyc);
router.patch('/users/:id/promote', validate(promoteUserSchema), audit('admin_promote_user', 'User'), togglePromotion);
router.delete('/users/:id', audit('admin_delete_user', 'User'), deleteUser);

// ---- Fees ----
router.get('/fees', audit('admin_get_fees', 'AdminSettings'), getFees);
router.patch('/fees', validate(updateFeesSchema), audit('admin_update_fees', 'AdminSettings'), updateFees);

// ---- Colonizers ----
router.get('/colonizers', audit('admin_list_colonizers', 'Colonizer'), listColonizers);
router.patch('/colonizers/:id/promote', validate(promoteUserSchema), audit('admin_promote_colonizer', 'Colonizer'), toggleColonizerPromotion);

// ---- Audit Logs ----
router.get('/audit-logs', audit('admin_audit_logs', 'AuditLog'), listAuditLogs);

// ---- Maintenance ----
router.post('/recalculate-ranks', audit('admin_recalc_ranks', 'Admin'), recalculateAllRanks);

module.exports = router;