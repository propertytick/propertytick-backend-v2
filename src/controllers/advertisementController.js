const Project = require('../models/Project');
const Property = require('../models/Property');
const Advertisement = require('../models/Advertisement');


exports.getHomeAds = async (req, res) => {
  try {
    const { pincode } = req.query; // User ka pincode (Mobile App se aayega)
    const currentDate = new Date();

    // Filter: Sirf active ads, jinka trial khatam nahi hua, aur pincode match kare
    const filter = {
      status: 'active',
      $or: [
        { adType: 'upcoming_project', trialEndDate: { $gt: currentDate } }, // Trial active
        { adType: { $in: ['premium_banner', 'paid_project'] }, isPaymentDone: true } // Paid
      ]
    };

    if (pincode) {
      filter.pincodes = pincode; // Pincode match
    }

    const premiumAdsRaw = await Project.find({ ...filter, adType: 'premium_banner' }).limit(3);
    const paidProjectsRaw = await Project.find({ ...filter, adType: 'paid_project' }).limit(10);
    const upcomingProjectsRaw = await Project.find({ ...filter, adType: 'upcoming_project' }).limit(10);

    // Format data for frontend
    const formatData = (arr) => arr.map(item => ({
      _id: item._id,
      image: item.photos?.[0] || 'https://via.placeholder.com/400',
      title: item.title,
      project: item, 
    }));

    res.status(200).json({
      success: true,
      data: {
        premiumAds: formatData(premiumAdsRaw),
        paidProjects: formatData(paidProjectsRaw),
        upcomingProjects: formatData(upcomingProjectsRaw),
        }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.markProjectAsPending = async (req, res) => {
  try {
    const { projectId } = req.body;

    
    const project = await Project.findByIdAndUpdate(
      projectId,
      { status: 'pending' }, 
      { new: true }
    );

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

   
   const ad = await Advertisement.create({
  adType: 'upcoming_project',
  colonizer: req.user._id, 
  project: projectId,      
  location: project.location || {}, 
  pinCodes: project.pincodes || [], 
  image: project.photos?.[0] || 'https://via.placeholder.com/400', 
  link: `/project/${projectId}`, 
  status: 'pending',       
  isActive: false,
});

    res.status(200).json({ success: true, data: ad });
  } catch (err) {
    console.error("Mark Pending Error:", err); 
    res.status(500).json({ success: false, message: err.message });
  }
};



exports.createUpcomingProjectAd = async (req, res) => {
  try {
    const { projectId, pincodes, location } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    
    const ad = await Advertisement.create({
      adType: 'upcoming_project',
      colonizer: req.user._id,
      project: projectId,
      location: location,
      pinCodes: pincodes,
      image: project.photos?.[0] || '',
      status: 'pending', 
      isActive: false,
    });

   
    await Project.findByIdAndUpdate(projectId, {
      status: 'pending', 
    });

    res.status(200).json({ success: true, data: ad });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};